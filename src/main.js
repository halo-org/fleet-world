import './main.css';
import {
  createElement,
  Map as Atlas,
  Maximize,
  Minimize,
  BookOpen,
  Ellipsis,
  Footprints,
  UsersRound,
  Sparkles,
  Moon,
  Sun,
  Compass,
  X,
} from 'lucide';
import { world } from './world.js';
import { Fleet, request, colors, labels, title, state } from './fleet.js';
import { memories, recall } from './echoes.js';
import { crewView } from './assignments.js';
import { chat } from './chat.js';
import { manage } from './actions.js';
import { summon } from './summon.js';
import { node, button, iconButton } from './ui.js';

const $ = (id) => document.getElementById(id);
const dialog = document.querySelector('dialog'),
  section = document.querySelector('section');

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
  arrival,
  demo = false;
function visible() {
  return [...fleet.agents.values()].filter((a) => a.state !== 'ended' && a.inbox !== 'settled');
}
let memoryScan, memoryLead, memoryGuest;
function updateMemories(reset = false) {
  const visible = memories(fleet.agents, memoryLead, memoryGuest);
  game?.showMemories(visible, reset);
  $('turn').hidden = visible.length <= 4 || !memoryScan;
}
function leaveGrove() {
  memoryScan?.abort();
  memoryScan = null;
  memoryLead = null;
  memoryGuest = null;
  $('turn').hidden = true;
  updateMemories(true);
}
async function remember(lead, guest) {
  memoryScan?.abort();
  memoryScan = new AbortController();
  memoryLead = lead;
  memoryGuest = guest;
  const { signal } = memoryScan;
  updateMemories(true);
  if (!demo)
    try {
      await recall(fleet, lead, signal);
    } catch (e) {
      if (!signal.aborted) warn(e);
    }
}
function meet(lead, guest) {
  if (dialog.open) dialog.close();
  game?.meet();
  remember(lead, guest);
}
function update() {
  const list = visible();
  updateMemories();
  game?.sync(list, fleet.agents, arrival ?? fleet.selected);
  if (arrival && fleet.agents.has(arrival)) {
    game?.summon(arrival);
    game?.locate(arrival);
    arrival = null;
  }
  refresh?.();
}
fleet.changed = update;
function card(a, select = inspect) {
  const b = button(null, () => select(a.id), 'item'),
    name = node('span', (a.parent ? '↳ ' : '') + (a.pinned != null ? '★ ' : '') + title(a)),
    s = state(a),
    badge = node('span', labels[s], 'dot');
  badge.style.setProperty('--tone', colors[s]);
  name.append(
    node(
      'small',
      a.role +
        (a.state === 'ended'
          ? ' · ' +
            new Date(a.since).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
          : a.parent
            ? ' · ' + (fleet.agents.get(a.parent.agent)?.title || 'Subagent')
            : ''),
    ),
  );
  b.append(name, badge);
  return b;
}
function roster(key = '', archive = false) {
  const signal = open(archive ? 'Past assignments' : 'Find a traveler'),
    search = node('input'),
    list = node('div', null, 'list'),
    filter = node('select');
  search.type = 'search';
  search.placeholder = 'Find by title or role';
  filter.ariaLabel = 'Agent state';
  filter.add(new Option('All travelers', ''));
  for (const k of ['busy', 'pending', 'stalled', 'snoozed', 'idle', 'settled'])
    filter.add(new Option(labels[k], k));
  filter.value = key;
  if (archive) section.append(node('small', 'Choose the agent that assigned the work.'));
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
    list.replaceChildren(...agents.map((a) => card(a, archive ? showCrew : inspect)));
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
function guide() {
  open('Field guide');
  for (const [name, text] of [
    [
      'Explore',
      'Tap to walk. Drag to orbit, pinch or scroll to zoom. Tap the compass to return to your traveler. On a keyboard use WASD and E.',
    ],
    [
      'Command',
      'Tap a traveler to talk or follow them. Use Map to find anyone. Watch couriers ferry parcels back to the agent they report to. The journeys illustrate work, not its progress.',
    ],
    [
      'Call a partner',
      'Tap your own traveler or press C to invite a nearby agent to perform with you. Walk away to stop. When a nearby agent changes from working to ready, look for a visit with a letter. Tap the visitor to talk.',
    ],
    [
      'Make something',
      'Tap the flower, fish or star in Hearthbay to lend a spark. Tap the finished piece when the gold diamond appears to start a parade. These creations are local, not a measure of task progress.',
    ],
    [
      'Lantern parade',
      'A maker who blends all three colors can lead a parade of paper lanterns. Tap any lantern to take the lead. Walk to draw a trail of flowers and gather a troupe. Tap again to let the lanterns drift into the sky.',
    ],
    [
      'Echo Grove',
      'Meet the glowing echoes of past crews beneath the lantern tree. Tap one to read its messages, or the trunk to find a specific lead. Use Crew in a conversation to bring that lead’s own past couriers here.',
    ],
    [
      'Wild companions',
      'Open Map → World and explore the four corners. Echo the notes at Chimes. Catch three gusts in Skyloom’s hoop. Wait for ripples and reel in at Tideglass. In Emberfall each hearth flips its neighbors too. Befriend a guardian to take it traveling. Return to its home to call it again.',
    ],
    [
      'Tracking',
      'Tap your companion or press P to pick up a trail. Tap again to cycle, then choose Track to follow. Foxes seek stalled agents first, hares seek couriers, otters seek ready agents and cubs seek working agents.',
    ],
    [
      'Wind bells',
      'Follow the flocks out of the valley. Ring a highland bell to call down messenger birds. Tap a bird to talk to its agent. Ring again for the next flock.',
    ],
    [
      'Flight',
      'Tap the blue sky ray in Hearthbay or the highlands for a circuit of the world. Drag to look around. Tap the landscape to land.',
    ],
    [
      'Travel',
      'Choose a destination on the map to glide there, or walk across a bridge. Each landmark opens its crew. The gate in Hearthbay summons a new agent.',
    ],
  ])
    section.append(node('h3', name), node('p', text));
  section.append(
    button('Find past assignments', () => roster('', true)),
    button('Find an agent', () => roster()),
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
  leaveGrove();
  $('connection').textContent = 'Sign in';
  $('connection').hidden = false;
  $('connection').onclick = signIn;
  if (dialog.open && dialog.querySelector('input[type=password]')) return;
  fleet.agents.clear();
  refresh = null;
  update();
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
    button('Explore demo valley', () => location.assign('/?demo')),
  );
}
function showCrew(id) {
  const lead = fleet.agents.get(id);
  if (!lead) return;
  const signal = open('Crew');
  fleet.selected = id;
  refresh = crewView({
    fleet,
    lead,
    signal,
    section,
    demo,
    inspect,
    card: (a) => card(a),
    warn,
    meet: game ? meet : null,
  });
}
function inspect(id) {
  const a = fleet.agents.get(id);
  if (!a) return;
  const signal = open(title(a));
  fleet.selected = id;
  game?.sync(visible(), fleet.agents, id);
  game?.locate(id);
  const status = node('p');
  const crewButton = iconButton(UsersRound, 'Crew and past assignments', () => showCrew(id));
  const follow = iconButton(Footprints, game?.isFollowing(id) ? 'Unfollow' : 'Follow', () => {
    game?.follow(id);
    dialog.close();
  });
  follow.ariaPressed = String(!!game?.isFollowing(id));
  const commands = node('div', null, 'commands');
  if (a.state === 'ended')
    commands.append(iconButton(BookOpen, 'Back to assignments', () => showCrew(a.parent.agent)));
  commands.append(follow, crewButton);
  if (!a.parent)
    commands.append(
      iconButton(Ellipsis, 'Actions', () => {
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
  const heading = dialog.querySelector('h2'),
    caption = node('div', null, 'caption');
  heading.before(caption);
  caption.append(heading, status);
  $('close').before(commands);
  signal.addEventListener(
    'abort',
    () => {
      caption.replaceWith(heading);
      commands.remove();
    },
    { once: true },
  );
  refresh = () => {
    const current = fleet.agents.get(id);
    follow.hidden = !game || !current || current.inbox === 'settled' || current.state === 'ended';
    status.textContent = current
      ? `${current.role} · ${labels[state(current)]}`
      : 'No longer available';
    if (current?.until)
      status.textContent +=
        ' · Wakes ' +
        new Date(current.until).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    if (current) dialog.querySelector('h2').textContent = title(current);
    const count = [...fleet.agents.values()].filter(
      (b) => b.parent?.agent === id && b.state !== 'ended',
    ).length;
    crewButton.title = crewButton.ariaLabel = count
      ? `Crew and past assignments · ${count} direct reports`
      : 'Crew and past assignments';
    crewButton.classList.toggle('delegated', count > 0);
    const lead = fleet.agents.get(a.parent?.agent);
    if (lead) status.textContent += ' · Reports to ' + title(lead);
    status.title = status.textContent;
    if (fleet.removed.has(id)) {
      dialog.close();
      sessionStorage.removeItem(`draft/${demo ? 'demo' : 'live'}/${id}`);
    }
  };
  refresh();
  const thread = chat({ a, section, signal, warn, demo, game, fleet });
}
const actions = {
  summon: () =>
    summon({
      signal: open('Summoning gate'),
      game,
      section,
      dialog,
      demoRoles: demo ? sampleRoles : null,
      fleet,
      warn,
      arrive(id) {
        arrival = id;
        update();
      },
    }),
  roster,
  fullscreen: async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.fullscreenEnabled)
        await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      else document.body.classList.toggle('immersive');
      syncFull();
    } catch {
      warn('Fullscreen is unavailable here. Try opening in your browser.');
    }
  },
  archive: () => roster('', true),
  meet,
  join: (id) => meet(fleet.agents.get(id)?.parent?.agent, id),
  recall: () => {
    if (!memoryScan) remember();
  },
  leaveGrove,
  turn: () => game?.nextMemories(),
  guide,
  find: () => roster(),
  center: () => game?.home(),
  map: () => game?.map(),
  night: () => {
    $('night').replaceChildren(createElement(game?.night() ? Sun : Moon));
  },
};
for (const [key, icon] of Object.entries({
  summon: Sparkles,
  guide: BookOpen,
  fullscreen: Maximize,
  center: Compass,
  map: Atlas,
  night: Moon,
  close: X,
}))
  $(key).prepend(createElement(icon));
function syncFull() {
  const on = !!document.fullscreenElement || document.body.classList.contains('immersive');
  const b = $('fullscreen');
  b.replaceChildren(createElement(on ? Minimize : Maximize));
  b.ariaPressed = String(on);
  b.ariaLabel = document.fullscreenEnabled
    ? on
      ? 'Exit fullscreen'
      : 'Enter fullscreen'
    : on
      ? 'Show HUD'
      : 'Hide HUD';
  b.title = b.ariaLabel;
}
document.addEventListener('fullscreenchange', syncFull);
syncFull();
window.addEventListener('keydown', (e) => {
  if (!dialog.open && !e.altKey && !e.metaKey && !e.ctrlKey && !e.repeat && e.code === 'KeyF')
    actions.fullscreen();
});
for (const [key, fn] of Object.entries(actions)) if ($(key)) $(key).onclick = () => fn();
const sampleRoles = ['Mage', 'Scout', 'Botanist', 'Courier', 'Artificer', 'Scribe', 'Tinker'];
function sample() {
  demo = true;
  $('connection').textContent = 'Demo';
  $('connection').hidden = false;
  $('connection').onclick = guide;
  fleet.agents.clear();
  fleet.apply({
    agents: ['Taro', 'Juniper', 'Clover', 'Pippin', 'Aster', 'Ember', 'Mint', 'Kite', 'Pip'].map(
      (name, i) => ({
        id: String(i + 1),
        ...(i === 3 ? { until: Date.now() + 3600000 } : {}),
        role: sampleRoles[i % 7],
        title: name,
        version: '1',
        since: Date.now() - i * 62000,
        ...(i > 6
          ? { state: i === 7 ? 'working' : 'idle', parent: { agent: '1' } }
          : { inbox: ['busy', 'pending', 'busy', 'snoozed', 'pending', 'busy', 'pending'][i] }),
      }),
    ),
  });
  fleet.apply({
    agents: ['Lark', 'Elio', 'Briar'].map((name, i) => ({
      id: String(i + 10),
      title: name,
      role: sampleRoles[i + 2],
      state: 'ended',
      parent: { agent: i === 2 ? '10' : '1' },
      version: '1',
      since: Date.now() - 86400000 * (i + 1),
    })),
  });
  fleet.apply({
    agents: ['Fern', 'River', 'Maple', 'Rue'].map((name, i) => ({
      id: String(i + 15),
      role: sampleRoles[i],
      title: name,
      inbox: 'settled',
      version: '1',
      since: Date.now() - (i + 4) * 86400000,
    })),
  });
  setInterval(() => {
    for (const a of fleet.agents.values())
      if (a.inbox === 'snoozed' && a.until <= Date.now())
        fleet.apply({
          agents: [
            { ...a, inbox: 'pending', until: null, version: String(BigInt(a.version) + 1n) },
          ],
        });
  }, 1000);
}
window.addEventListener('signin', signIn);
try {
  game = world($('scene'), $('radar'), inspect, (name, filter) => actions[name](filter));
} catch (e) {
  console.error(e);
  $('find').style.display = 'block';
  $('map').hidden = true;
  $('radar').hidden = true;
  warn('3D unavailable. Use Find a traveler to open conversations.');
}
const lifetime = new AbortController();
if (new URLSearchParams(location.search).has('demo')) sample();
else {
  async function connect(delay = 1000) {
    if (lifetime.signal.aborted) return;
    try {
      await fleet.follow(lifetime.signal, (online) => {
        if (!lifetime.signal.aborted) {
          $('connection').hidden = online;
          $('connection').textContent = online ? '' : 'Reconnecting…';
          if (online && dialog.querySelector('h2').textContent === 'Fleet offline') dialog.close();
        }
      });
    } catch (e) {
      if (lifetime.signal.aborted) return;
      $('connection').hidden = false;
      $('connection').textContent = 'Offline';
      if (delay === 1000 && !fleet.agents.size) {
        open('Fleet offline');
        section.append(
          node('p', e.message),
          node(
            'p',
            'Reconnecting automatically. The demo is separate and never sends real requests.',
          ),
          button('Explore demo valley', () => location.assign('/?demo'), 'gold'),
        );
      }
      setTimeout(() => connect(Math.min(delay * 2, 15000)), delay);
    }
  }
  connect();
  fleet.scoutError = () => {
    if (lifetime.signal.aborted) return;
    $('connection').hidden = false;
    $('connection').textContent = 'Crew offline';
  };
  if (!demo)
    setTimeout(() => {
      if (!demo) fleet.scout(lifetime.signal);
    }, 1200);
}
