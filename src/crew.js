import * as T from 'three';
import { traveler } from './traveler.js';
import { dispose, hash } from './sculpt.js';
import { state, labels, title, colors } from './fleet.js';
import { height } from './valley.js';
import { magic, beds } from './work.js';
import { activity } from './behavior.js';
import { festivals } from './festival.js';

const pads = [
  [-5, 1],
  [4.8, 1.6],
  [-2.85, -2.6],
  [3, -2.6],
  [2.6, 6],
  [-7.7, 4.6],
  [7.8, 4.3],
  [-3.55, 5.4],
  [4.85, 5.48],
  [0.45, -1.35],
  [-11.4, -2],
  [11.4, -2],
];
export function walk(actor, goal, step) {
  const p = actor.root.position;
  if (!goal || Math.hypot(p.x - goal.x, p.z - goal.z) < 0.045) return false;
  const angle = Math.atan2(goal.x - p.x, goal.z - p.z),
    move = Math.min(step, Math.hypot(p.x - goal.x, p.z - goal.z));
  actor.root.rotation.y = angle;
  p.x += Math.sin(angle) * move;
  p.z += Math.cos(angle) * move;
  p.y = height(p.x, p.z);
  return true;
}
export function crew(scene, paths, small, choose, player, plots) {
  const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const actors = new Map(),
    particles = magic(scene),
    effects = [],
    tags = document.getElementById('tags');
  function spell(id, from = player.root.position, color = '#ffda66') {
    const a = actors.get(id);
    if (!a || reduced || effects.length > 18) return;
    const wave = new T.Mesh(
        new T.RingGeometry(0.8, 0.87, 36),
        new T.MeshBasicMaterial({ color, transparent: true, depthWrite: false }),
      ),
      ball = new T.Mesh(new T.OctahedronGeometry(0.25), new T.MeshBasicMaterial({ color }));
    wave.rotation.x = -Math.PI / 2;
    scene.add(wave, ball);
    effects.push({ from: from.clone(), a, wave, ball, u: 0 });
  }
  function sync(list, priority) {
    const sorted = [...list].sort((a, b) => rank(b) - rank(a) || b.since - a.since);
    function rank(a) {
      return a.id === priority
        ? 20
        : a.stalled
          ? 10
          : a.pinned != null
            ? 8
            : a.parent
              ? 5
              : a.inbox === 'busy'
                ? 4
                : 1;
    }
    // Reserve places for leads before their couriers, even on a crowded island.
    const roster = new Map(list.map((a) => [a.id, a])),
      cast = new Map();
    function add(a) {
      if (!a || cast.has(a.id)) return;
      add(roster.get(a.parent?.agent));
      cast.set(a.id, a);
    }
    for (const a of sorted) {
      if (cast.size >= (small ? 22 : 42)) break;
      add(a);
    }
    for (const [id, m] of actors)
      if (!cast.has(id)) {
        m.tag.remove();
        dispose(m.root);
        actors.delete(id);
      }
    const free = pads.filter((p) => ![...actors.values()].some((a) => a.pad === p));
    for (const a of cast.values()) {
      const s = state(a),
        lead = actors.get(a.parent?.agent);
      let m = actors.get(a.id);
      if (!m) {
        m = traveler(a.id, a.role, !!a.parent);
        scene.add(m.root);
        m.seed = hash(a.id);
        m.pad = lead ? null : free.shift();
        const [x, z] = m.pad || [9 * Math.cos(m.seed), 9 * Math.sin(m.seed)];
        m.home = { x, z };
        if (lead) {
          const index = [...actors.values()].filter(
            (b) => b.agent.parent?.agent === a.parent.agent,
          ).length;
          const angle = index * 2.4 + (lead.home.x < 0 ? -1 : 1) * 1.25;
          m.home = {
            x: lead.home.x + Math.sin(angle) * 2.55,
            z: lead.home.z + Math.cos(angle) * 2.55,
          };
        }
        const p = paths.walkable(m.home.x, m.home.z)
          ? m.home
          : paths.route({ x: 0, z: 0 }, m.home).at(-1) || { x: 0, z: 0 };
        m.home = p;
        m.root.position.set(p.x, 0, p.z);
        if (lead) m.root.position.copy(lead.root.position);
        m.tag = document.createElement('button');
        m.tag.className = 'tag';
        m.tag.onclick = () => choose(a.id);
        tags.append(m.tag);
        actors.set(a.id, m);
        if (lead) spell(a.id, lead.root.position, '#70ffed');
      }
      if (s !== m.state) {
        if (s === 'snoozed') {
          const occupied = new Set([...actors.values()].map((v) => v.bed));
          const index = beds.findIndex((_, i) => !occupied.has(i));
          m.bed = index < 0 ? m.seed % beds.length : index;
          if (!m.state || reduced) {
            const bed = beds[m.bed];
            m.root.position.set(bed.x, 0, bed.z);
          }
        } else {
          m.bed = null;
          if (reduced) m.root.position.set(m.home.x, 0, m.home.z);
        }
        if (m.state) spell(a.id, m.root.position, colors[s]);
        m.job = null;
        m.cargo = null;
        m.until = 0;
      }
      m.agent = a;
      m.state = s;
      m.tag.style.setProperty('--tone', colors[s]);
      m.tag.dataset.state = s;
      m.tag.textContent = (a.pinned != null ? '★ ' : '') + (a.parent ? '↳ ' : '') + title(a);
      m.tag.title =
        `${title(a)} · ${labels[s]} · ${a.role}` +
        (lead ? ' · Reports to ' + title(lead.agent) : '');
      m.tag.ariaLabel = m.tag.title;
    }
  }
  const parade = festivals(player, actors);
  const world = { actors, paths, plots, spell, season: Math.floor(Math.random() * 2 ** 32) };
  function update(t, dt, route, dark) {
    world.dark = dark;
    for (const plot of plots) {
      const prior = plot.launched;
      plot.tick(t);
      if (prior == null && plot.launched != null) parade.release(plot, t, false);
    }
    parade.update(t);
    world.parade = parade.current;
    for (const m of actors.values()) {
      if (m.enter > 0) {
        m.enter -= dt;
        m.root.position.y = Math.max(0, m.enter * 0.7);
        m.root.position.z = -3.26 - Math.max(0, m.enter) * 1.28;
        m.pose(t, 1, m.state);
        continue;
      }
      m.action = reduced
        ? m.state === 'snoozed'
          ? 'sleep'
          : 'rest'
        : activity(m, world, t, dt, walk);
      const moving = m.action === 'run' || m.action === 'walk';
      m.pose(
        reduced ? 0 : t,
        moving ? 1 : 0,
        m.state,
        m.action,
        m.beat,
        m.cargo,
        m.job?.parade ? m.job.kind : null,
      );
    }
    particles(actors, reduced ? 0 : t, route, player.root.position, plots);
    for (let i = effects.length - 1; i >= 0; i--) {
      const e = effects[i],
        { ball, wave, a, from } = e,
        u = (e.u += dt * 1.35);
      if (u > 1.5) {
        for (const o of [ball, wave]) {
          dispose(o);
          o.material.dispose();
        }
        effects.splice(i, 1);
        continue;
      }
      ball.visible = u < 1;
      ball.position.lerpVectors(from, a.root.position, u);
      ball.position.y = 1 + Math.sin(Math.PI * u) * 2;
      wave.visible = u > 0.68;
      wave.position.copy(a.root.position);
      wave.position.y = 0.12;
      wave.scale.setScalar(u * 1.5);
      wave.material.opacity = 1.5 - u;
    }
  }
  return {
    parade,
    actors,
    sync,
    spell,
    update,
    emerge(id) {
      const m = actors.get(id);
      if (!m || reduced) return;
      m.root.position.set(0, 0.69, -4.52);
      m.root.rotation.y = 0;
      m.enter = 1;
      m.job = null;
      m.cargo = null;
      spell(id, new T.Vector3(0, 1, -6), '#ffed86');
    },
  };
}
