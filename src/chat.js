import './chat.css';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { node, button, detail, row } from './ui.js';
import { Thread, observe, history } from './thread.js';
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
    else if (b.type !== 'text') content.append(detail(b.tool || b.type, b));
  }
  if (content.childNodes.length) content.prepend(node('small', role));
  return content;
}
function eventView({ payload: p }, role) {
  if (p.type === 'input')
    return blocks(p.content, p.origin?.type === 'tool_call' ? 'Background task' : 'You');
  if (p.type === 'model_response') return blocks(p.output, role);
  if (p.type === 'turn_end')
    return p.reason === 'completed' ? node('div') : node('small', p.reason);
  return detail(p.type.replaceAll('_', ' ') + (p.output?.is_error ? ' · error' : ''), p);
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
          text: `I’m **${title(a)}**, the ${a.role}. This is a local demo. ${a.parent ? 'My glowing trail leads to my parent.' : 'Try sending me a message or changing my status.'}`,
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
  const older = button('Earlier events', load),
    events = node('div', null, 'history'),
    pane = node('div', null, 'conversation'),
    preview = node('div'),
    activity = node('div'),
    pending = node('div'),
    connection = node('small'),
    composer = node('form'),
    text = node('textarea'),
    send = node('button', 'Send', 'gold'),
    queue = button('Queue', () => submit('queue')),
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
  text.oninput = save;
  text.placeholder = 'Send a message…';
  text.ariaLabel = 'Message';
  text.rows = 2;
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
  function controls() {
    text.readOnly = !!op;
    queue.hidden =
      !!op || !(log?.activity.turn === 'active' || state(fleet.agents.get(a.id) || a) === 'busy');
    send.textContent = op
      ? saving
        ? 'Sending…'
        : 'Retry ' + op.body.mode
      : queue.hidden
        ? 'Send'
        : 'Steer';
    send.disabled = queue.disabled = saving;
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
    submit('steer');
  };
  composer.append(text, row(queue, send));
  pane.append(older, events, preview, activity, pending);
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
        let el = cached.get(event.cursor);
        if (!el || el.data !== event) {
          el = eventView(event, a.role);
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
      activity.replaceChildren(
        ...[...log.tool_calls.values()].map((tool) =>
          detail(`${tool.is_async ? 'Background' : 'Running'} · ${tool.tool || tool.id}`, tool),
        ),
      );
      pending.replaceChildren(
        ...log.queue().map((msg) => {
          const line = node('div', null, 'queued'),
            value = msg.content
              .filter((b) => b.type === 'text')
              .map((b) => b.text)
              .join('\n');
          line.append(node('small', `${msg.mode === 'queue' ? 'Queued' : 'Steering'} · ${value}`));
          if (!a.parent)
            line.append(
              button('Remove', async () => {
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
      controls();
    }
    preview.replaceChildren();
    if (log.preview?.status === 'streaming') preview.append(blocks(log.preview.output, a.role));
    status.textContent = log.activity.interrupt_pending
      ? 'Interrupting…'
      : log.preview?.status === 'compacting'
        ? 'Compacting…'
        : log.activity.turn === 'active'
          ? 'Working…'
          : log.tool_calls.size
            ? 'Tools running'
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
  else {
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
