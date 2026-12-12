import { id, write, request } from './fleet.js';
import { node, button } from './ui.js';

export function dispatch(role, text, agentId = id()) {
  const title = Array.from(
    text
      .toWellFormed()
      .replace(/[\s\p{Cc}]+/gu, ' ')
      .trim(),
  )
    .slice(0, 100)
    .join('')
    .trimEnd();
  if (!title) throw Error('Enter a first message.');
  return {
    key: crypto.randomUUID(),
    path: '/agents',
    body: {
      id: agentId,
      role,
      title,
      message: { id: id(), content: [{ type: 'text', text }], mode: 'steer' },
    },
  };
}
export async function summon({ signal, section, dialog, demoRoles, fleet, arrive, warn, game }) {
  const gate = game?.gate();
  dialog.classList.add('ritual');
  document.body.classList.add('casting');
  signal.addEventListener(
    'abort',
    () => {
      gate?.end();
      dialog.classList.remove('ritual');
      document.body.classList.remove('casting');
    },
    { once: true },
  );
  const role = node('select'),
    text = node('textarea'),
    form = node('form'),
    submit = node('button', 'Summon', 'gold'),
    description = node('small');
  const key = demoRoles ? 'demo-summon' : 'live-summon';
  let op;
  try {
    op = JSON.parse(sessionStorage.getItem(key));
  } catch {}
  const agentId = op?.body.id ?? id();
  role.ariaLabel = 'Role';
  text.placeholder = 'What should this agent do?';
  text.ariaLabel = 'First message';
  text.rows = 2;
  text.required = true;
  text.value = op?.body.message.content[0].text ?? sessionStorage.getItem(key + '-draft') ?? '';
  text.oninput = () => sessionStorage.setItem(key + '-draft', text.value);
  const cycle = (n) => {
    role.selectedIndex = (role.selectedIndex + n + role.length) % role.length;
    role.onchange();
  };
  const wheel = node('div', null, 'wheel'),
    prev = button('‹', () => cycle(-1)),
    next = button('›', () => cycle(1));
  prev.ariaLabel = 'Previous role';
  next.ariaLabel = 'Next role';
  wheel.append(prev, role, next);
  form.append(wheel, description, text, submit);
  section.append(form);
  function lock(sending) {
    text.readOnly = role.disabled = !!op || sending;
    submit.disabled = sending;
    prev.disabled = next.disabled = role.disabled || role.length < 2;
    submit.textContent = sending
      ? 'Charging…'
      : op
        ? 'Retry unconfirmed summon'
        : '✦  Open the gate';
  }
  lock(true);
  if (op) {
    role.add(new Option(op.body.role, op.body.role));
    gate?.show(agentId, role.value);
    description.textContent = 'Not confirmed. Retry sends the same request.';
  } else
    try {
      const roles =
        demoRoles?.map((name) => ({ name })) ?? (await request('/roles', { signal })).data;
      for (const r of roles)
        if (!r.hidden && !r.error) role.add(new Option(r.title || r.name, r.name));
      if (!role.value) {
        description.textContent = 'No available roles.';
        return;
      }
      role.onchange = () => {
        if (signal.aborted) return;
        gate?.show(agentId, role.value);
        description.textContent = roles.find((r) => r.name === role.value)?.description || '';
      };
      role.onchange();
    } catch (e) {
      if (!signal.aborted) warn(e);
      return;
    }
  lock(false);
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (submit.disabled) return;
    try {
      op ??= dispatch(role.value, text.value, agentId);
      sessionStorage.setItem(key, JSON.stringify(op));
      lock(true);
      if (demoRoles)
        fleet.apply({ agents: [{ ...op.body, version: '1', inbox: 'busy', since: Date.now() }] });
      else await write(op);
      sessionStorage.removeItem(key);
      sessionStorage.removeItem(key + '-draft');
      if (!signal.aborted) {
        dialog.close();
        arrive(op.body.id);
      }
    } catch (err) {
      if (err.status < 500) {
        sessionStorage.removeItem(key);
        op = null;
      }
      if (!signal.aborted) {
        lock(false);
        warn(err);
      }
    }
  };
}
