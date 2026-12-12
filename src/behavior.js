import { hash, random } from './sculpt.js';
import { stops, beds } from './work.js';

const hobbies = ['juggle', 'dance', 'float', 'tumble'];
const crafts = ['forge', 'loom', 'crystal'];
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function personality(m, season) {
  const seed = hash(`${m.agent.id}:${m.agent.role}`);
  const roll = random(seed);
  const pick = (list) => list[Math.floor(roll() * list.length)];
  return {
    roll: random(seed ^ season),
    pick,
    pace: 0.84 + roll() * 0.36,
    sociable: roll(),
    range: roll(),
    craft: pick(crafts),
    hobby: pick(hobbies),
    recent: [],
    socialAt: 0,
  };
}

function send(m, paths, job, goal) {
  m.action = null;
  m.job = job;
  m.route = paths.route(m.root.position, goal);
  m.until = 0;
  m.beat = 0;
}

// A duet is one appointment, not two agents chasing moving destinations.
function appointment(initiator, kind, expires, duration) {
  return { initiator, kind, expires, duration };
}

export function visitPlayer(world, t, reason) {
  const { player, actors, paths, season, yaw = 0 } = world;
  const p = player.root.position;
  let visitor,
    best = reason === 'call' ? 24 : 52;
  for (const m of actors.values()) {
    if (
      m.enter > 0 ||
      m.state === 'snoozed' ||
      m.state === 'stalled' ||
      m.job?.parade ||
      (reason === 'news' && !m.bringNews)
    )
      continue;
    const gap = distance(p, m.root.position);
    if (gap > best) continue;
    best = gap;
    visitor = m;
  }
  if (!visitor) return;
  const m = visitor;
  m.mind ??= personality(m, season);
  const kinds = ['dance', 'weave', 'catch', 'float', 'juggle', 'tumble'].filter(
    (k) => k !== m.mind.lastTrick,
  );
  const kind = m.bringNews ? 'news' : m.mind.pick(kinds);
  m.bringNews = false;
  m.mind.lastTrick = kind;
  const date = appointment(m, kind, t + 5 + best * 0.35, kind === 'news' ? 6 : 5.2);
  const q = m.root.position;
  const side = (q.x - p.x) * Math.cos(yaw) - (q.z - p.z) * Math.sin(yaw) > 0 ? 1 : -1;
  const gap = kind === 'news' ? 2.22 : 2.76;
  const angles = [side * 1.94, -side * 1.94, side * 1.25, -side * 1.25, Math.PI];
  const options = angles.map((a) => ({
    x: p.x + gap * Math.sin(a + yaw),
    z: p.z + gap * Math.cos(a + yaw),
  }));
  const goal = options.find((point) => paths.clear(p, point)) || options[0];
  send(m, paths, { kind, duet: date, peer: player }, goal);
  player.job = { duet: date, peer: m };
  player.until = Infinity;
  return m;
}

function invite(m, { actors, paths, season, plots }, t) {
  const mind = m.mind;
  if (t < mind.socialAt) return false;
  const p = m.root.position;
  let partner,
    score = 0;
  for (const other of actors.values()) {
    if (
      other === m ||
      other.enter > 0 ||
      other.job?.duet ||
      other.job?.parade ||
      other.state === 'stalled' ||
      other.state === 'snoozed' ||
      other.mind?.socialAt > t
    )
      continue;
    const gap = distance(p, other.root.position);
    const reporting = m.agent.parent?.agent === other.agent.id;
    if (reporting) {
      partner = other;
      break;
    }
    if (gap > 8 || other.job?.site || (other.job && (!other.until || other.until > t + 1.1)))
      continue;
    const lead = other.agent.parent?.agent === m.agent.id;
    const value = (lead ? 10 : 1) + mind.roll() * 2 - gap * 0.16;
    if (value > score) {
      partner = other;
      score = value;
    }
  }
  if (!partner) return false;
  const reports =
    m.agent.parent?.agent === partner.agent.id || partner.agent.parent?.agent === m.agent.id;
  if (
    !reports &&
    ((m.cargo && plots.some((site) => site.needsParts)) || mind.roll() > 0.24 + 0.5 * mind.sociable)
  )
    return false;
  const q = partner.root.position;
  const kind = reports ? 'relay' : mind.pick(['dance', 'catch', 'weave']);
  const duet = appointment(
    m,
    kind,
    t + 6 + distance(p, q) * 0.34,
    reports ? 2.6 : 3.6 + mind.roll() * 2,
  );
  const a = Math.atan2(q.x - p.x, q.z - p.z),
    w = reports ? 1.12 : 1.79;
  const x = (p.x + q.x) / 2,
    z = (p.z + q.z) / 2;
  for (const [actor, peer, side] of [
    [m, partner, -1],
    [partner, m, 1],
  ]) {
    actor.mind ??= personality(actor, season);
    actor.mind.socialAt = t + 10 + actor.mind.roll() * 9;
    send(
      actor,
      paths,
      { kind, duet, peer },
      { x: x + side * w * Math.sin(a), z: z + side * w * Math.cos(a) },
    );
  }
  return true;
}

function choose(m, world, t) {
  const { paths, actors, plots, dark } = world;
  const mind = m.mind,
    { roll, recent } = mind;
  if (m.state === 'snoozed')
    return send(m, paths, { kind: 'sleep', duration: Infinity }, beds[m.bed]);
  if (m.state === 'stalled')
    return send(
      m,
      paths,
      { kind: 'alert', duration: Infinity },
      { x: -2 + Math.cos(m.seed) * 5, z: -39 + Math.sin(m.seed) * 4 },
    );
  const p = m.root.position;
  const event = world.parade;
  if (
    event &&
    event.leader !== m &&
    event.until > t + 2 &&
    mind.lastParade !== event.start &&
    !m.cargo &&
    distance(p, event.leader.root.position) < 14
  ) {
    const occupied = new Set(),
      roles = new Set();
    for (const actor of actors.values())
      if (actor.job?.parade === event) {
        occupied.add(actor.job.slot);
        roles.add(actor.job.kind);
      }
    const slot = [0, 1, 2, 3, 4].find((i) => !occupied.has(i));
    if (slot != null) {
      mind.lastParade = event.start;
      m.job = {
        parade: event,
        slot,
        kind: mind.pick(
          ['dance', 'drum', 'juggle', 'flag', 'tumble'].filter((role) => !roles.has(role)),
        ),
        next: 0,
        leave: t + 10 + roll() * 9,
      };
      m.until = 0;
      return;
    }
  }
  if (invite(m, world, t)) return;
  const busy = m.state === 'busy';
  let best = -Infinity,
    choice;
  const offer = (weight, job, goal) => {
    const novelty = recent.includes(job.kind) ? 0.26 : 1;
    const value = weight * novelty * (0.38 + roll());
    if (value > best) {
      best = value;
      choice = { job, goal };
    }
  };
  const occupied = new Map();
  for (const other of actors.values()) {
    const site = other.job?.site;
    if (site) occupied.set(site, (occupied.get(site) || 0) + 1);
  }
  const at = (site, kind, duration, weight) => {
    const n = occupied.get(site) || 0,
      angle = n * 2.4 + roll() * 0.73 - 0.365;
    const d = distance(p, site),
      reach = d < 17 || kind === 'deliver' ? 1 : 0.12 + mind.range * 0.59;
    offer(
      (weight * reach) / (1 + n * 1.3),
      { kind, site, duration },
      { x: site.x + 1.38 * Math.sin(angle), z: site.z + 1.38 * Math.cos(angle) },
    );
  };
  const space = (site) => site.parts.length + (occupied.get(site) || 0) < 3;
  if (m.cargo && plots.some(space)) {
    for (const site of plots)
      if (space(site))
        at(
          site,
          'deliver',
          1.53,
          20 + (site.parts.includes(m.cargo) ? 0 : 9) + (t < site.called ? 80 : 0),
        );
  } else {
    m.cargo = null;
    for (const site of stops) {
      const preference =
        (site.kind === mind.craft ? 1.51 : 1) * (dark && site.kind === 'crystal' ? 1.38 : 1);
      at(site, site.kind, 1.48 + roll() * 2.2, (busy ? 4.9 : 0.91) * preference);
    }
  }
  for (const kind of hobbies) {
    const a = roll() * Math.PI * 2,
      r = 1.4 + roll() * 4.2;
    const home = distance(p, m.home) > 13 ? m.home : p;
    const weight = (mind.hobby === kind ? 1.6 : 1) * (kind === 'float' && dark ? 1.5 : 1);
    offer(
      weight,
      { kind, duration: kind === 'tumble' ? 2.45 : 2.9 + roll() * 2.9 },
      { x: home.x + r * Math.sin(a), z: home.z + r * Math.cos(a) },
    );
  }
  const { job, goal } = choice;
  recent.unshift(job.kind);
  recent.length = Math.min(recent.length, 3);
  send(m, paths, job, goal);
}

function perform(m, world, t) {
  const { duet, peer } = m.job;
  const q = peer.root.position,
    p = m.root.position;
  m.root.rotation.y = Math.atan2(q.x - p.x, q.z - p.z);
  m.until = Infinity;
  if (!peer.until) return 'wave';
  duet.start ??= t;
  m.beat = t - duet.start;
  if (duet.kind === 'relay' && !duet.sent && m.beat > 1.1) {
    duet.sent = true;
    const child = m.agent.parent?.agent === peer.agent.id ? m : peer;
    world.spell(child.agent.parent.agent, child.root.position, '#83fff5');
  }
  return duet.kind;
}

function march(m, world, t, dt, walk) {
  const { parade, slot, kind } = m.job;
  const p = m.root.position,
    lead = parade.leader.root.position;
  m.beat = t - parade.start;
  if (t >= m.job.next) {
    const bar = Math.floor(m.beat / 4);
    const step = parade.parts[bar % 3];
    const a = slot * 2.4 + bar * 0.86;
    let offsetX = 3.25 * Math.sin(a),
      offsetZ = 3.25 * Math.cos(a);
    if (step === 'forge') {
      offsetX = (slot % 2 === 0 ? -1 : 1) * (1.9 + 0.72 * Math.floor(slot / 2));
      offsetZ = 1.35 * (slot - 2);
    } else if (step === 'loom') {
      offsetX = 2.4 * (slot - 2);
      offsetZ = -2.55 + 0.66 * Math.abs(slot - 2);
    }
    const goal = { x: lead.x + offsetX, z: lead.z + offsetZ };
    m.route = distance(p, goal) > 1.1 ? world.paths.route(p, goal) : [];
    m.job.next = t + 0.74;
  }
  const moving = walk(m, m.route[0], dt * 7.15);
  if (!moving && m.route.length) m.route.shift();
  if (moving || m.route.length) return 'run';
  m.root.rotation.y = Math.atan2(lead.x - p.x, lead.z - p.z);
  return kind;
}

export function activity(m, world, t, dt, walk) {
  m.mind ??= personality(m, world.season);
  const job = m.job;
  if (job?.parade) {
    if (
      job.parade !== world.parade ||
      t >= Math.min(job.leave, job.parade.until) ||
      distance(m.root.position, job.parade.leader.root.position) > 21
    )
      m.job = null;
  } else if (job?.kind === 'deliver' && !job.site.needsParts) m.job = null;
  else if (job?.duet) {
    const { duet, peer } = job;
    if (
      peer.job?.duet !== duet ||
      (peer !== world.player && world.actors.get(peer.agent.id) !== peer) ||
      t > (duet.start == null ? duet.expires : duet.start + duet.duration)
    )
      m.job = null;
  } else if (job && m.until && t >= m.until) {
    if (crafts.includes(job.kind)) m.cargo = job.kind;
    if (job.kind === 'deliver' && job.site.add(m.cargo, t, m.agent.id)) m.cargo = null;
    m.job = null;
  }
  if (!m.job) choose(m, world, t);
  if (m.job.parade) return march(m, world, t, dt, walk);
  const p = m.root.position,
    goal = m.route[0],
    running =
      m.state === 'busy' ||
      (m.job.peer && m.job.peer === world.player) ||
      m.job.kind === 'relay' ||
      !!m.cargo ||
      (goal && distance(p, goal) > 9);
  const moving = walk(m, goal, dt * m.mind.pace * (running ? 4.8 : 2.15));
  if (!moving && goal) m.route.shift();
  if (moving || m.route.length) return running ? 'run' : 'walk';
  if (m.job.duet) return perform(m, world, t);
  const { kind, site, duration } = m.job;
  if (!m.until) {
    m.until = t + duration;
    m.started = t;
  }
  m.beat = t - m.started;
  if (site) m.root.rotation.y = Math.atan2(site.x - p.x, site.z - p.z);
  else m.root.rotation.y = kind === 'sleep' ? 0 : 0.43 * Math.sin(m.beat + m.seed);
  return kind;
}
