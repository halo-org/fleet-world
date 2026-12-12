export const title = (a) => a.title || `${a.role} · ${a.id.slice(-5)}`;
export const state = (a) =>
  a.stalled || a.stalled_descendants
    ? 'stalled'
    : a.state === 'working'
      ? 'busy'
      : a.state || a.inbox;
export const colors = {
  busy: '#57edc6',
  pending: '#ffcc63',
  stalled: '#ff8077',
  snoozed: '#c5b1ff',
  idle: '#93d9ff',
  ended: '#a2adba',
  settled: '#a2adba',
};
export const labels = {
  busy: 'Working',
  pending: 'Ready',
  stalled: 'Stalled',
  snoozed: 'Snoozed',
  idle: 'Idle',
  ended: 'Ended',
  settled: 'Settled',
};
export const id = () => BigInt('0x' + crypto.randomUUID().replaceAll('-', '')).toString();
export const compare = (a, b) => (BigInt(a) < BigInt(b) ? -1 : BigInt(a) > BigInt(b) ? 1 : 0);
export async function request(
  path,
  { method = 'GET', body, key, version, signal, headers = {} } = {},
) {
  if (key) headers['Idempotency-Key'] = key;
  if (version != null) headers['If-Match'] = `"${version}"`;
  if (body !== undefined && !(body instanceof Blob)) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }
  const timeout = AbortSignal.timeout(25000);
  const res = await fetch('/api' + path, {
    method,
    headers,
    body,
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  const text = await res.text();
  if (!res.ok) {
    let reason;
    try {
      reason = JSON.parse(text).error.message;
    } catch {}
    if (res.status === 401 && path != '/session') window.dispatchEvent(new Event('signin'));
    throw Object.assign(Error(reason || `Fleet returned ${res.status}`), { status: res.status });
  }
  return {
    data: text ? JSON.parse(text) : null,
    revision: res.headers.get('Read-Revision'),
    headers: res.headers,
  };
}
export async function write(op) {
  op.key ??= crypto.randomUUID();
  for (let i = 0; ; i++)
    try {
      return await request(op.path, { method: 'POST', ...op });
    } catch (e) {
      if (i === 2 || e.status < 500) throw e;
      await new Promise((done) => setTimeout(done, 500 * 2 ** i));
    }
}
// A stream owns its cursor. Replaying a disconnected stream never advances past a partial frame.
export async function stream(path, after, signal, receive, status = () => {}) {
  let delay = 500;
  while (!signal.aborted) {
    const conn = new AbortController(),
      headers = { Accept: 'text/event-stream' };
    if (after != null) headers['Last-Event-ID'] = after;
    let timer;
    const renew = () => {
      clearTimeout(timer);
      timer = setTimeout(() => conn.abort(), 45000);
    };
    try {
      renew();
      const res = await fetch('/api' + path, {
        headers,
        signal: AbortSignal.any([signal, conn.signal]),
      });
      if (res.status === 401) {
        window.dispatchEvent(new Event('signin'));
        return;
      }
      if ([400, 404, 410].includes(res.status)) return res.status;
      if (!res.ok) throw Error('Offline');
      status(true);
      delay = 500;
      let buffer = '';
      for await (const text of res.body.pipeThrough(new TextDecoderStream())) {
        renew();
        buffer += text;
        const frames = buffer.split(/\r?\n\r?\n/);
        buffer = frames.pop();
        for (const frame of frames) {
          let type = 'message',
            cursor;
          const data = [];
          for (const line of frame.split(/\r?\n/)) {
            const part = line.match(/^(event|data|id): ?(.*)$/);
            if (!part) continue;
            if (part[1] === 'data') data.push(part[2]);
            else if (part[1] === 'id') cursor = part[2];
            else type = part[2];
          }
          if (data.length) {
            receive(type, data.join('\n'), cursor);
            after = cursor ?? after;
          }
        }
      }
    } catch (e) {
      if (signal.aborted) return;
      if (e instanceof SyntaxError) return 400;
    } finally {
      clearTimeout(timer);
      conn.abort();
    }
    if (signal.aborted) return;
    status(false);
    await new Promise((done) => setTimeout(done, delay));
    delay = Math.min(12000, delay * 2);
  }
}
export class Fleet {
  agents = new Map();
  removed = new Set();
  journal = [];
  apply({ agents = [], removed = [] }, record = true) {
    let changed = false;
    for (const a of agents) {
      const prev = this.agents.get(a.id);
      if (
        this.removed.has(a.id) ||
        this.removed.has(a.parent?.agent) ||
        (prev && compare(prev.version, a.version) >= 0)
      )
        continue;
      this.agents.set(a.id, a);
      changed = true;
      if (record && (!prev || state(prev) !== state(a))) this.note(a, labels[state(a)]);
    }
    const deleted = [...removed];
    for (const id of deleted) {
      this.removed.add(id);
      this.agents.delete(id);
      changed = true;
      for (const a of this.agents.values()) if (a.parent?.agent === id) deleted.push(a.id);
    }
    if (changed) this.changed?.();
  }
  note(a, text) {
    this.journal.unshift({ id: a.id, title: title(a), text, time: Date.now() });
    this.journal.length = Math.min(this.journal.length, 80);
  }
  async scan(query, signal, record = false) {
    let next, revision;
    const found = [];
    do {
      const page = await request(
        '/agents?' +
          query +
          '&direction=backward&limit=100' +
          (next ? '&from=' + encodeURIComponent(next) : ''),
        { signal },
      );
      revision ??= page.revision;
      next = page.data.next;
      found.push(...page.data.agents);
    } while (next);
    this.apply({ agents: found }, record);
    return { revision, found };
  }
  async follow(signal, status) {
    while (!signal.aborted) {
      const { revision, found } = await this.scan('inbox=unsettled', signal);
      const ids = new Set(found.map((a) => a.id));
      for (const [id, a] of this.agents) if (!a.parent && !ids.has(id)) this.agents.delete(id);
      this.changed();
      await stream(
        '/agents/subscription',
        revision,
        signal,
        (type, data) => {
          if (type === 'update') this.apply(JSON.parse(data));
        },
        status,
      );
    }
  }
  // Bound simultaneous requests regardless of tree size. Don't hold an SSE socket per character.
  async scout(signal) {
    while (!signal.aborted) {
      const parents = [...this.agents.values()].filter(
        (a) =>
          a.inbox === 'busy' ||
          a.state === 'working' ||
          a.stalled_descendants ||
          this.selected === a.id ||
          [...this.agents.values()].some((b) => b.parent?.agent === a.id && b.state !== 'ended'),
      );
      for (const a of parents) {
        if (signal.aborted) break;
        try {
          const { found } = await this.scan(`parent=${a.id}&state=live`, signal, true);
          const live = new Set(found.map((b) => b.id));
          for (const b of this.agents.values())
            if (b.parent?.agent === a.id && !live.has(b.id) && b.state !== 'ended') {
              this.agents.delete(b.id);
              this.note(b, 'Ended');
              this.changed();
            }
        } catch (e) {
          if (!signal.aborted) this.scoutError?.(e);
        }
        await new Promise((done) => setTimeout(done, 150));
      }
      await new Promise((done) => setTimeout(done, document.hidden ? 15000 : 3500));
    }
  }
}
