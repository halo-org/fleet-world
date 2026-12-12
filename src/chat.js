import './chat.css';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { createElement, ArrowUp, Clock3, Square, RotateCw, LoaderCircle, X } from 'lucide';
import { node, button, iconButton } from './ui.js';
import { Thread, observe, history, message } from './thread.js';
import { id, write, state, title } from './fleet.js';

function markdown(text) {
  const article = node('article');
  article.innerHTML = DOMPurify.sanitize(marked.parse(text), {
    ALLOWED_TAGS: [
      'h1',
      'h2',
      'h3',
      'h4',
      'p',
      'blockquote',
      'hr',
      'ol',
      'ul',
      'li',
      'strong',
      'em',
      'del',
      'br',
      'table',
      'thead',
      'tbody',
      'tr',
      'td',
      'th',
      'pre',
      'code',
      'a',
    ],
    ALLOWED_ATTR: ['href'],
  });
  for (const a of article.querySelectorAll('a')) {
    if (!/^https?:\/\//i.test(a.getAttribute('href'))) a.removeAttribute('href');
    else {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
  }
  return article;
}
function blocks(list, role) {
  const content = node('div');
  for (const b of list) {
    if (b.type === 'text' && b.text) content.append(markdown(b.text));
    else if (b.type === 'image' && /^\d+$/.test(b.blob_id)) {
      const img = node('img');
      img.alt = 'Message attachment';
      img.loading = 'lazy';
      img.src = '/api/blobs/' + b.blob_id;
      content.append(img);
    }
  }
  if (content.childNodes.length) content.prepend(node('small', role));
  return content;
}
const demos = new Map();
function sandbox(a) {
  if (!demos.has(a.id)) {
    const log = new Thread();
    log.add = (p) => {
      const cursor = String(log.events.size + 1);
      log.events.set(cursor, { payload: p, cursor });
    };
    if (a.message) log.add({ type: 'input', ...a.message });
    log.add({
      type: 'model_response',
      output: [
        {
          type: 'text',
          text: `I’m **${title(a)}**, the ${a.role}. This is a local demo. ${a.parent ? 'I carry parcels back to the agent I report to.' : 'Try sending me a message or changing my status.'}`,
        },
      ],
    });
    demos.set(a.id, log);
  }
  return demos.get(a.id);
}
export function chat({ a, section, signal, warn, demo, game, fleet }) {
  const base = '/agents/' + a.id,
    key = `draft/${demo ? 'demo' : 'live'}/${a.id}`;
  const older = button('Earlier messages', load),
    events = node('div', null, 'history'),
    pane = node('div', null, 'conversation'),
    preview = node('article', null, 'streaming'),
    pending = node('div'),
    connection = node('small'),
    composer = node('form'),
    text = node('textarea'),
    send = node('button', null, 'send icon'),
    queue = iconButton(Clock3, 'Queue for the next turn', () => submit('queue')),
    status = node('small');
  const cached = new Map();
  let log,
    frame,
    dirty = false,
    first = true,
    saving = false;
  function loadDraft() {
    try {
      return JSON.parse(sessionStorage.getItem(key)) || {};
    } catch {
      return {};
    }
  }
  const draft = loadDraft();
  let op = draft.op;
  text.value = draft.text || '';
  function save() {
    try {
      sessionStorage.setItem(key, JSON.stringify({ text: text.value, op }));
    } catch {}
  }
  let stopping = false,
    interrupt;
  text.oninput = () => {
    save();
    controls();
  };
  text.placeholder = 'Send a message…';
  text.ariaLabel = 'Message';
  text.rows = 1;
  queue.ariaKeyShortcuts = 'Alt+Enter';
  text.onkeydown = (e) => {
    if (
      e.key === 'Enter' &&
      !e.shiftKey &&
      !e.isComposing &&
      (!matchMedia('(pointer:coarse)').matches || e.ctrlKey)
    ) {
      e.preventDefault();
      submit(e.altKey ? 'queue' : 'steer');
    }
  };
  function active() {
    if (demo) return state(fleet.agents.get(a.id) || a) === 'busy';
    return (
      log?.activity.turn === 'active' ||
      [...(log?.tool_calls.values() || [])].some((tool) => !tool.is_async)
    );
  }
  function controls() {
    const working = active(),
      hasMessage = !!text.value.trim(),
      stop = working && !hasMessage;
    text.readOnly = !!op;
    queue.hidden = !!op || !working || !hasMessage;
    queue.disabled = saving;
    const label = saving
      ? 'Sending'
      : op
        ? 'Retry ' + op.body.mode
        : stop
          ? stopping
            ? 'Interrupting'
            : 'Interrupt turn'
          : working
            ? 'Steer current turn'
            : 'Send message';
    if (send.ariaLabel !== label) {
      send.ariaLabel = send.title = label;
      send.replaceChildren(
        createElement(saving || stopping ? LoaderCircle : op ? RotateCw : stop ? Square : ArrowUp),
      );
    }
    send.classList.toggle('stop', stop);
    send.disabled =
      saving ||
      stopping ||
      (!hasMessage && !working) ||
      (stop && !!log?.activity.interrupt_pending);
  }
  async function stop() {
    if (!active() || stopping || saving || log?.activity.interrupt_pending) return;
    stopping = true;
    controls();
    try {
      if (demo) {
        const agent = fleet.agents.get(a.id);
        fleet.apply({
          agents: [{ ...agent, version: String(BigInt(agent.version) + 1n), inbox: 'pending' }],
        });
      } else {
        interrupt ??= { path: base + '/interrupts', body: { include_async_tool_calls: false } };
        await write(interrupt);
      }
      interrupt = null;
    } catch (e) {
      if (e.status < 500) interrupt = null;
      if (!signal.aborted) warn(e);
    } finally {
      stopping = false;
      controls();
    }
  }
  async function submit(mode) {
    if (saving || !text.value.trim()) return;
    saving = true;
    op ??= {
      key: crypto.randomUUID(),
      path: base + '/messages',
      body: { id: id(), mode, content: [{ type: 'text', text: text.value }] },
    };
    save();
    controls();
    try {
      if (demo) {
        log.add({ type: 'input', ...op.body });
        log.add({
          type: 'model_response',
          output: [
            {
              type: 'text',
              text: '✦ Message received in the demo. Connect to Fleet to run a real task.',
            },
          ],
        });
        render(log);
      } else await write(op);
      if (loadDraft().op?.key === op.key) sessionStorage.removeItem(key);
      op = null;
      text.value = '';
      game?.spell(a.id);
      pane.scrollTop = pane.scrollHeight;
    } catch (err) {
      if (err.status < 500) op = null;
      if (!signal.aborted) {
        save();
        warn(err);
      }
    } finally {
      saving = false;
      controls();
    }
  }
  composer.onsubmit = (e) => {
    e.preventDefault();
    if (!text.value.trim()) stop();
    else submit('steer');
  };
  for (const b of [send, queue])
    b.onpointerdown = (e) => {
      if (document.activeElement === text) e.preventDefault();
    };
  composer.append(text, queue, send);
  pane.append(older, events, preview, pending);
  older.hidden = true;
  section.classList.add('chat');
  section.append(connection, pane, status);
  if (!a.parent) section.append(composer);
  controls();
  async function load() {
    older.disabled = true;
    try {
      const current = log,
        page = await history(a.id, signal, current.older);
      if (current !== log || signal.aborted) return;
      const before = pane.scrollHeight;
      log.page(page);
      draw();
      pane.scrollTop += pane.scrollHeight - before;
    } catch (err) {
      if (!signal.aborted) warn(err);
    } finally {
      older.disabled = false;
    }
  }
  function draw(partial = false) {
    const bottom = first || pane.scrollTop + pane.clientHeight >= pane.scrollHeight - 55;
    if (!partial) {
      older.hidden = !log.older;
      let next = events.firstChild;
      for (const event of log.ordered()) {
        const entry = message(event.payload);
        if (!entry) continue;
        let el = cached.get(event.cursor);
        if (!el || el.data !== event) {
          el = blocks(entry.content, entry.author || a.role);
          if (entry.author) el.className = 'outgoing';
          el.data = event;
          cached.set(event.cursor, el);
        }
        if (next !== el) events.insertBefore(el, next);
        else next = next.nextSibling;
      }
      while (next) {
        const old = next;
        next = next.nextSibling;
        old.remove();
      }
      for (const cursor of cached.keys()) if (!log.events.has(cursor)) cached.delete(cursor);
      pending.replaceChildren(
        ...log.queue().map((msg) => {
          const line = node('div', null, 'queued'),
            value = msg.content
              .filter((b) => b.type === 'text')
              .map((b) => b.text)
              .join('\n');
          line.append(node('small', `${msg.mode === 'queue' ? 'Queued' : 'Steering'} · ${value}`));
          if (!a.parent && msg.mode === 'queue')
            line.append(
              iconButton(X, 'Remove queued message', async () => {
                try {
                  await write({ path: `${base}/messages/${msg.id}`, method: 'DELETE' });
                } catch (e) {
                  warn(e);
                }
              }),
            );
          return line;
        }),
      );
      if (!active()) interrupt = null;
      controls();
    }
    const live =
      log.preview?.output
        ?.filter((block) => block.type === 'text')
        .map((block) => block.text)
        .join('\n\n') || '';
    if (preview.textContent !== live) preview.textContent = live;
    status.textContent = log.activity.interrupt_pending
      ? 'Interrupting…'
      : log.activity.stalled
        ? 'Stalled'
        : active() && !live
          ? 'Working…'
          : '';
    if (bottom) pane.scrollTop = pane.scrollHeight;
    first = false;
  }
  function render(next, partial = false) {
    if (signal.aborted) return;
    log = next;
    dirty ||= !partial;
    frame ??= requestAnimationFrame(() => {
      frame = null;
      if (!signal.aborted) draw(!dirty);
      dirty = false;
    });
  }
  if (demo) render(sandbox(a));
  else if (a.state === 'ended') {
    connection.textContent = 'Loading messages…';
    history(a.id, signal)
      .then((page) => {
        if (signal.aborted) return;
        const archive = new Thread();
        archive.page(page, true);
        connection.textContent = '';
        render(archive);
      })
      .catch((e) => {
        if (!signal.aborted) connection.textContent = e.message;
      });
  } else {
    connection.textContent = 'Loading conversation…';
    observe(
      a.id,
      signal,
      render,
      (ok) => (connection.textContent = ok ? '' : 'Reconnecting…'),
    ).catch((e) => {
      if (!signal.aborted) {
        connection.textContent = e.message;
        warn(e);
      }
    });
  }
  return () => log;
}
