import { node, button, detail, row } from './ui.js';
import { id, state, title, write } from './fleet.js';

export function manage({ fleet, a, thread, open, inspect, section, dialog, demo, game, warn }) {
  const signal = open(title(a)),
    path = '/agents/' + a.id;
  section.append(button('‹ Conversation', () => inspect(a.id)));
  let pending = false;
  async function act(op, change, effect) {
    if (pending) return;
    const run = button('Retry unconfirmed action', () => act(op, change, effect));
    pending = true;
    for (const el of section.querySelectorAll('button,input,select')) el.disabled = true;
    try {
      if (demo) {
        if (op.method === 'DELETE') fleet.apply({ removed: [a.id] });
        else
          fleet.apply({
            agents: [
              { ...a, ...change, version: String(BigInt(a.version) + 1n), since: Date.now() },
            ],
          });
      } else await write(op);
      game?.spell(a.id, undefined, effect);
      if (!signal.aborted) {
        if (['snoozed', 'settled'].includes(change?.inbox) || op.method === 'DELETE')
          dialog.close();
        else inspect(a.id);
      }
    } catch (e) {
      if (signal.aborted) return;
      if (!e.status || e.status >= 500) section.replaceChildren(node('p', e.message), run);
      else {
        for (const el of section.querySelectorAll('button,input,select')) el.disabled = false;
        warn(e.status === 412 ? 'Agent changed. Reopen Actions to review its new state.' : e);
      }
    } finally {
      pending = false;
    }
  }
  const put = (key, body, change, color) =>
    act(
      {
        path: path + '/' + key,
        body,
        method: 'PUT',
        version: key === 'inbox' ? a.version : a.metadata_version,
      },
      change,
      color,
    );
  const inbox = (state, until) =>
    put(
      'inbox',
      { state, until },
      { inbox: state, until },
      state === 'snoozed' ? '#c094ff' : '#ffd570',
    );
  if (a.stalled || a.stalled_descendants) {
    if (a.stalled)
      section.append(detail('Stalled · ' + a.stalled.kind.replaceAll('_', ' '), a.stalled));
    if (a.stalled_until)
      section.append(node('p', 'Waiting until ' + new Date(a.stalled_until).toLocaleString()));
    if (a.stalled_descendants)
      section.append(node('p', `${a.stalled_descendants} stalled below this agent`));
    section.append(
      button(
        'Resume branch',
        () =>
          act(
            { path: path + '/resumes', body: {} },
            { stalled: null, stalled_descendants: 0 },
            '#72ffd7',
          ),
        'gold',
      ),
    );
  }
  const stop = (all) =>
    act(
      { path: path + '/interrupts', body: { include_async_tool_calls: all } },
      { inbox: 'pending' },
      '#ff7558',
    );
  if (a.inbox === 'busy' || thread?.activity.turn === 'active' || thread?.tool_calls.size) {
    section.append(
      button('Interrupt turn', () => stop(false)),
      button(
        'Stop turn and background work',
        () => {
          if (confirm('Also interrupt all background tools?')) stop(true);
        },
        'danger',
      ),
    );
  }
  if (a.inbox !== 'busy') {
    if (a.inbox !== 'pending')
      section.append(
        button(a.inbox === 'snoozed' ? 'Wake now' : 'Restore', () => inbox('pending'), 'gold'),
      );
    if (a.inbox !== 'settled') {
      const duration = node('select');
      duration.ariaLabel = 'Snooze duration';
      for (const [label, m] of [
        ['15 minutes', 15],
        ['1 hour', 60],
        ['4 hours', 240],
        ['1 day', 1440],
      ])
        duration.add(new Option(label, m));
      section.append(
        duration,
        row(
          button('Snooze', () => inbox('snoozed', Date.now() + 60000 * duration.value)),
          button('Settle', () => inbox('settled')),
        ),
      );
    }
  }
  if (a.inbox !== 'settled')
    section.append(
      button(a.pinned != null ? 'Unpin' : 'Pin', () =>
        put(
          'pinned',
          { pinned: a.pinned == null },
          { pinned: a.pinned == null ? Date.now() : null },
          '#ffe369',
        ),
      ),
    );
  const name = node('input');
  name.value = a.title || '';
  name.placeholder = 'Agent title';
  name.maxLength = 100;
  section.append(
    name,
    button('Rename', () => {
      const title = name.value.replace(/\s+/g, ' ').trim() || null;
      put('title', { title }, { title });
    }),
    button(
      'Delete agent…',
      () => {
        if (
          confirm(
            `Permanently delete ${title(a)}, its history and every subagent? Running work will stop.`,
          )
        )
          act({ path, method: 'DELETE' });
      },
      'danger',
    ),
  );
}

export function roleFields(role, container) {
  const fields = [];
  container.replaceChildren();
  if (role?.description) container.append(node('small', role.description));
  for (const [name, p] of Object.entries(role?.parameters || {})) {
    const s = p.schema || {},
      kind = s.type,
      choices = s.enum || (kind === 'boolean' ? [true, false] : null);
    const label = node('label', p.title || s.title || name),
      json = !['string', 'number', 'integer'].includes(kind),
      field = node(choices ? 'select' : json ? 'textarea' : 'input');
    if (choices) {
      field.add(new Option('Default', ''));
      for (const value of choices) field.add(new Option(String(value), JSON.stringify(value)));
    } else if (kind === 'number' || kind === 'integer') {
      field.type = 'number';
      field.step = s.multipleOf ?? (kind === 'integer' ? 1 : 'any');
      if (s.minimum != null) field.min = s.minimum;
      if (s.maximum != null) field.max = s.maximum;
    } else if (s.writeOnly) field.type = 'password';
    field.placeholder =
      JSON.stringify(p.default ?? s.default) ?? (json ? 'JSON · optional' : 'Default');
    label.append(field);
    if (p.description || s.description) label.append(node('small', p.description || s.description));
    container.append(label);
    fields.push([
      name,
      () => {
        try {
          return choices || json
            ? JSON.parse(field.value)
            : kind === 'string'
              ? field.value
              : Number(field.value);
        } catch {
          throw Error('Check JSON for ' + name);
        }
      },
      field,
    ]);
  }
  return () =>
    Object.fromEntries(
      fields.filter(([, read, field]) => field.value !== '').map(([name, read]) => [name, read()]),
    );
}
