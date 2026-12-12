import './main.css';
import {
  createElement,
  Map as Atlas,
  Users,
  ScrollText,
  Sparkles,
  Moon,
  Sun,
  Compass,
  BookOpen,
  X,
} from 'lucide';
import { world } from './world.js';
import { Fleet, request, write, colors, labels, title, state, id } from './fleet.js';

const $ = (id) => document.getElementById(id);
const dialog = document.querySelector('dialog'),
  section = document.querySelector('section');
import { chat } from './chat.js';
import { manage, roleFields } from './actions.js';
import { node, button, row } from './ui.js';
let controller, refresh;
function open(name) {
  controller?.abort();
  controller = new AbortController();
  refresh = null;
  dialog.querySelector('h2').textContent = name;
  section.replaceChildren();
  section.className = 'stack';
  document.body.classList.add('open');
  dialog.showModal();
  $('close').focus({ preventScroll: true });
  section.scrollTop = 0;
  return controller.signal;
}
dialog.onclose = () => {
  controller?.abort();
  document.body.classList.remove('open');
  refresh = null;
  fleet.selected = null;
};
dialog.onclick = (e) => {
  if (e.target === dialog) {
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  }
};
$('close').onclick = () => dialog.close();
let timer;
function warn(err) {
  const notice = $('notice');
  (dialog.open ? dialog : document.body).append(notice);
  notice.textContent = err.message || String(err);
  notice.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => (notice.hidden = true), 5500);
  notice.onclick = () => (notice.hidden = true);
}
const fleet = new Fleet();
let game,
  demo = false;
function visible() {
  return [...fleet.agents.values()].filter((a) => a.state !== 'ended' && a.inbox !== 'settled');
}
function update() {
  const list = visible();
  game?.sync(list, fleet.selected);
  const stats = [];
  for (const key of ['busy', 'pending', 'stalled', 'snoozed']) {
    const count = list.filter((a) => state(a) === key).length;
    if (!count && ['stalled', 'snoozed'].includes(key)) continue;
    const b = button(labels[key], () => roster(key), 'dot');
    b.style.setProperty('--tone', colors[key]);
    b.append(node('b', count));
    stats.push(b);
  }
  $('stats').replaceChildren(...stats);
  refresh?.();
}
fleet.changed = update;
function card(a) {
  const b = button(null, () => inspect(a.id), 'item'),
    name = node('span', (a.parent ? '↳ ' : '') + (a.pinned != null ? '★ ' : '') + title(a)),
    s = state(a),
    badge = node('span', labels[s], 'dot');
  badge.style.setProperty('--tone', colors[s]);
  name.append(
    node(
      'small',
      a.role + (a.parent ? ' · ' + (fleet.agents.get(a.parent.agent)?.title || 'Subagent') : ''),
    ),
  );
  b.append(name, badge);
  return b;
}
function roster(key = '') {
  const signal = open('Agents'),
    search = node('input'),
    list = node('div', null, 'list'),
    filter = node('select');
  search.type = 'search';
  search.placeholder = 'Find by title or role';
  filter.ariaLabel = 'Agent state';
  filter.add(new Option('On the island', ''));
  for (const k of ['busy', 'pending', 'stalled', 'snoozed', 'idle', 'settled'])
    filter.add(new Option(labels[k], k));
  filter.value = key;
  section.append(search, filter, list);
  refresh = () => {
    const candidates =
      key === 'settled'
        ? [...fleet.agents.values()].filter((a) => a.inbox === 'settled')
        : visible();
    const agents = candidates
      .filter(
        (a) =>
          (!key || state(a) === key || a.inbox === key) &&
          `${title(a)} ${a.role}`.toLowerCase().includes(search.value.toLowerCase()),
      )
      .sort((a, b) => Number(b.pinned != null) - Number(a.pinned != null) || b.since - a.since);
    list.replaceChildren(...agents.map(card));
    if (!agents.length) list.append(node('p', 'No agents here yet.', 'muted'));
  };
  search.oninput = refresh;
  filter.onchange = () => {
    key = filter.value;
    refresh();
    if (key === 'settled' && !demo)
      fleet.scan('inbox=settled', signal).catch((e) => {
        if (!signal.aborted) warn(e);
      });
  };
  filter.onchange();
}
function log() {
  open('Activity');
  refresh = () => {
    const recent = fleet.journal.length
      ? fleet.journal
      : visible()
          .sort((a, b) => b.since - a.since)
          .map((a) => ({ id: a.id, time: a.since, title: title(a), text: labels[state(a)] }));
    section.replaceChildren(
      ...recent.map((entry) => {
        const b = button(null, () => inspect(entry.id), 'item');
        b.disabled = !fleet.agents.has(entry.id);
        b.append(
          node('span', entry.title),
          node('small', `${entry.text} · ${new Date(entry.time).toLocaleTimeString()}`),
        );
        return b;
      }),
    );
    if (!recent.length) section.append(node('p', 'Summon an agent to start the chronicle.'));
  };
  refresh();
}
function guide() {
  open('Field guide');
  for (const [name, text] of [
    [
      'Explore',
      'Tap to walk. Drag to orbit, pinch or scroll to zoom. Tap the compass to return to your traveler. On a keyboard use WASD and E.',
    ],
    [
      'Command',
      'Tap a character to inspect it. Working agents practice spells, resting ones wait. Small companions relay sparks back to their parents. The dots on the minimap match the state filters above.',
    ],
    [
      'Travel',
      'Tap the minimap to cross the island. The windmill holds activity, the guild hall lists your agents and the stone gate summons a new one.',
    ],
  ])
    section.append(node('h3', name), node('p', text));
  section.append(
    button(demo ? 'Connect to Fleet' : 'Sign out', async () => {
      try {
        if (!demo) await request('/session', { method: 'DELETE' });
        location.replace('/');
      } catch (e) {
        warn(e);
      }
    }),
  );
}
function signIn() {
  lifetime.abort();
  $('connection').textContent = 'Sign in';
  $('brand').onclick = signIn;
  if (dialog.open && dialog.querySelector('input[type=password]')) return;
  open('Connect to Fleet');
  const form = node('form'),
    token = node('input'),
    submit = node('button', 'Sign in', 'gold');
  token.type = 'password';
  token.placeholder = 'Fleet admin token';
  token.autocomplete = 'current-password';
  token.required = true;
  form.append(token, submit);
  form.onsubmit = async (e) => {
    e.preventDefault();
    try {
      await request('/session', { method: 'POST', body: { token: token.value } });
      location.reload();
    } catch (err) {
      warn(err);
    }
  };
  section.append(
    form,
    button('Explore demo island', () => location.assign('/?demo')),
  );
}
function summon() {
  const signal = open('Summon agent');
  const role = node('select'),
    text = node('textarea'),
    name = node('input'),
    form = node('form'),
    submit = node('button', 'Summon', 'gold');
  role.ariaLabel = 'Role';
  text.placeholder = 'Your first message…';
  name.placeholder = 'Name (optional)';
  name.maxLength = 100;
  text.required = true;
  submit.disabled = true;
  const fields = node('div', null, 'stack');
  let parameters = () => ({});
  form.append(role, fields, name, text, submit);
  section.append(form);
  const options = demo
    ? Promise.resolve({ data: sampleRoles.map((name) => ({ name })) })
    : request('/roles', { signal });
  options
    .then(({ data }) => {
      for (const r of data)
        if (!r.hidden && !r.error) role.add(new Option(r.title || r.name, r.name));
      role.onchange = () => {
        parameters = roleFields(
          data.find((r) => r.name === role.value),
          fields,
        );
      };
      role.onchange();
      submit.disabled = !role.value;
      if (!role.value) form.prepend(node('p', 'No available roles.'));
    })
    .catch((e) => {
      if (!signal.aborted) warn(e);
    });
  let op;
  form.onsubmit = async (e) => {
    e.preventDefault();
    let values;
    try {
      values = parameters();
    } catch (e) {
      warn(e);
      return;
    }
    submit.disabled = true;
    op ??= {
      path: '/agents',
      body: {
        id: id(),
        role: role.value,
        title:
          Array.from(
            (name.value.trim() || text.value)
              .toWellFormed()
              .replace(/[\s\p{Cc}]+/gu, ' ')
              .trim(),
          )
            .slice(0, 100)
            .join('')
            .trimEnd() || role.value,
        parameters: values,
        message: { id: id(), content: [{ type: 'text', text: text.value }], mode: 'steer' },
      },
    };
    for (const el of form.elements) el.disabled = true;
    try {
      if (demo)
        fleet.apply({ agents: [{ ...op.body, version: '1', inbox: 'busy', since: Date.now() }] });
      else await write(op);
      if (!signal.aborted) {
        dialog.close();
        setTimeout(() => {
          game?.summon(op.body.id);
          game?.locate(op.body.id);
        }, 500);
      }
    } catch (err) {
      if (err.status < 500) {
        op = null;
        for (const el of form.elements) el.disabled = false;
      } else submit.textContent = 'Retry unconfirmed summon';
      if (!signal.aborted) warn(err);
    } finally {
      submit.disabled = false;
    }
  };
}
function inspect(id) {
  const a = fleet.agents.get(id);
  if (!a) return;
  const signal = open(title(a));
  fleet.selected = id;
  game?.sync(visible(), id);
  game?.locate(id);
  const status = node('p'),
    family = node('div', null, 'list');
  const familyBtn = button('Family', () => {
    const groupSignal = open('Family');
    section.append(
      button('Back to ' + title(a), () => inspect(id)),
      family,
    );
    refresh = () =>
      family.replaceChildren(
        ...[...fleet.agents.values()]
          .filter((b) => b.id === a.parent?.agent || b.parent?.agent === id)
          .map(card),
      );
    refresh();
    if (!demo)
      fleet
        .scan('parent=' + id, groupSignal)
        .then(() => {
          if (!groupSignal.aborted) refresh();
        })
        .catch((e) => {
          if (!groupSignal.aborted) warn(e);
        });
  });
  const commands = row(
    button('Visit', () => {
      game?.travel(id);
      dialog.close();
    }),
    familyBtn,
  );
  if (!a.parent)
    commands.append(
      button('Actions', () => {
        const current = fleet.agents.get(id);
        if (current)
          manage({
            a: current,
            thread: thread(),
            fleet,
            open,
            section,
            dialog,
            inspect,
            demo,
            game,
            warn,
          });
      }),
    );
  section.append(status, commands);
  refresh = () => {
    const current = fleet.agents.get(id);
    status.textContent = current
      ? `${current.role} · ${labels[state(current)]}`
      : 'No longer on the island';
    if (current) dialog.querySelector('h2').textContent = title(current);
    const count = [...fleet.agents.values()].filter((b) => b.parent?.agent === id).length;
    familyBtn.textContent = count ? 'Family · ' + count : 'Family';
  };
  refresh();
  const thread = chat({ a, section, signal, warn, demo, game, fleet });
}
const actions = {
  summon,
  roster,
  log,
  help: guide,
  brand: guide,
  center: () => game?.home(),
  map: () => game?.map(),
  night: () => {
    $('night').replaceChildren(createElement(game?.night() ? Sun : Moon));
  },
};
for (const [key, icon] of Object.entries({
  summon: Sparkles,
  roster: Users,
  log: ScrollText,
  help: BookOpen,
  center: Compass,
  map: Atlas,
  night: Moon,
  close: X,
}))
  $(key).prepend(createElement(icon));
for (const [key, fn] of Object.entries(actions)) $(key).onclick = () => fn();
const sampleRoles = ['Mage', 'Scout', 'Botanist', 'Courier', 'Artificer', 'Scribe', 'Tinker'];
function sample() {
  demo = true;
  $('connection').textContent = 'Demo island';
  fleet.agents.clear();
  fleet.apply(
    {
      agents: ['Taro', 'Juniper', 'Clover', 'Pippin', 'Aster', 'Ember', 'Mint', 'Kite', 'Pip'].map(
        (name, i) => ({
          id: String(i + 1),
          role: sampleRoles[i % 7],
          title: name,
          version: '1',
          since: Date.now() - i * 62000,
          ...(i > 6
            ? { state: i === 7 ? 'working' : 'idle', parent: { agent: '1' } }
            : { inbox: ['busy', 'pending', 'busy', 'snoozed', 'pending', 'busy', 'pending'][i] }),
        }),
      ),
    },
    false,
  );
}
window.addEventListener('signin', signIn);
try {
  game = world($('scene'), $('radar'), inspect, (name) => actions[name]());
} catch (e) {
  console.error(e);
  warn('3D unavailable. Use Agents to access your fleet.');
}
const lifetime = new AbortController();
if (new URLSearchParams(location.search).has('demo')) sample();
else {
  async function connect(delay = 1000) {
    if (lifetime.signal.aborted) return;
    try {
      await fleet.follow(lifetime.signal, (online) => {
        if (!lifetime.signal.aborted)
          $('connection').textContent = online ? 'Live' : 'Reconnecting';
      });
    } catch (e) {
      if (lifetime.signal.aborted) return;
      $('connection').textContent = 'Offline';
      if (delay === 1000 && !fleet.agents.size) {
        open('Fleet offline');
        section.append(
          node('p', e.message),
          node(
            'p',
            'Reconnecting automatically. The demo is separate and never sends real requests.',
          ),
          button('Explore demo island', () => location.assign('/?demo'), 'gold'),
        );
      }
      setTimeout(() => connect(Math.min(delay * 2, 15000)), delay);
    }
  }
  connect();
  fleet.scoutError = () => {
    if (lifetime.signal.aborted) return;
    $('connection').textContent = 'Crew offline';
  };
  if (!demo)
    setTimeout(() => {
      if (!demo) fleet.scout(lifetime.signal);
    }, 1200);
}
