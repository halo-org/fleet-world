import { compare, request, stream } from './fleet.js';

// Snapshots can race each other. Replay from their minimum revision but reject
// anything older than the read that covered that resource, including absences.
export class Thread {
  events = new Map();
  messages = new Map();
  tool_calls = new Map();
  floors = {};
  revisions = new Map();
  preview = null;
  activity = {};
  older = null;
  page({ data, revision }, initial = false) {
    this.older = data.length === 80 ? data.at(-1).cursor : null;
    if (initial) this.floors.events = revision;
    this.merge({ events: data }, revision);
  }
  merge(batch, revision) {
    for (const kind of ['messages', 'events', 'tool_calls', 'activity']) {
      if (!batch[kind] || compare(revision, this.floors[kind] || 0) < 0) continue;
      if (kind === 'activity') {
        this.activity = batch.activity;
        this.floors.activity = revision;
        continue;
      }
      for (const row of batch[kind]) {
        const id = row.cursor ?? row.id,
          key = kind + id;
        if (compare(revision, this.revisions.get(key) || 0) < 0) continue;
        this.revisions.set(key, revision);
        if (kind === 'events' && row.status !== 'deleted') {
          const type = row.payload.type;
          if (type === 'input') this.events.set(id, row);
          else if (['model_response', 'compaction', 'turn_end'].includes(type))
            this.events.set(id, {
              cursor: id,
              payload: { type, output: message(row.payload)?.content ?? [] },
            });
          else this.events.delete(id);
        } else if (row.status === 'pending') this[kind].set(id, row);
        else this[kind].delete(id);
      }
    }
    this.reconcile();
  }
  reconcile() {
    if (!this.preview) return;
    for (const event of this.events.values())
      if (
        compare(event.cursor, this.preview.input_cursor) > 0 &&
        ['model_response', 'compaction', 'turn_end'].includes(event.payload.type)
      ) {
        this.preview = null;
        break;
      }
  }
  receive(type, text) {
    if (type === 'preview') {
      const data = JSON.parse(text);
      this.preview = ['streaming', 'compacting'].includes(data.status) ? data : null;
      this.block = null;
      this.reconcile();
    } else if (this.preview?.status === 'streaming') {
      if (type === 'preview_block') {
        const b = JSON.parse(text);
        this.block = b.index;
        if (b.type === 'text') {
          this.preview.output = this.preview.output.filter((v) => v.index !== b.index);
          this.preview.output.push({ ...b, text: '', input: '', content: '' });
        }
      } else if (type === 'preview_text') {
        const b = this.preview.output.find((v) => v.index === this.block);
        if (b?.type === 'text') b.text += text;
      }
    }
  }
  ordered() {
    return [...this.events.values()].sort((a, b) => compare(a.cursor, b.cursor));
  }
  queue() {
    return [...this.messages.values()].sort((a, b) => compare(a.position, b.position));
  }
}
export function message(payload) {
  if (payload?.type === 'input')
    return {
      author: payload.origin?.type === 'tool_call' ? 'Background task' : 'You',
      content: payload.content,
    };
  if (payload?.type === 'model_response') {
    const content = payload.output.filter((b) => b.type === 'text' && b.text?.trim());
    if (content.length) return { content };
  }
  return null;
}

export function history(id, signal, cursor) {
  return request(
    `/agents/${id}/events?direction=backward&limit=80${cursor ? '&from=' + cursor : ''}`,
    { signal },
  );
}
export async function observe(id, signal, render, status) {
  const base = '/agents/' + id;
  while (!signal.aborted) {
    const log = new Thread();
    const [page, ...reads] = await Promise.all([
      history(id, signal),
      ...['messages', 'activity', 'tool-calls'].map((k) => request(base + '/' + k, { signal })),
    ]);
    if (signal.aborted) return;
    log.page(page, true);
    for (const [i, key] of ['messages', 'activity', 'tool_calls'].entries()) {
      const { data, revision } = reads[i];
      log.floors[key] = revision;
      log.merge({ [key]: data }, revision);
    }
    const cursor = Object.values(log.floors).sort(compare)[0],
      preview = new AbortController();
    render(log);
    stream(
      base + '/preview/subscription',
      null,
      AbortSignal.any([preview.signal, signal]),
      (type, data) => {
        log.receive(type, data);
        render(log, true);
      },
      (online) => {
        if (!online) {
          log.preview = null;
          render(log, true);
        }
      },
    );
    const reset = await stream(
      base + '/subscription',
      cursor,
      signal,
      (type, data, rev) => {
        if (type === 'update') {
          log.merge(JSON.parse(data), rev);
          render(log);
        }
      },
      status,
    );
    preview.abort();
    if (reset === 404) throw Error('This agent is no longer available.');
  }
}
