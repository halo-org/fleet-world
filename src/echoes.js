import * as T from 'three';
import { title, request } from './fleet.js';
import { pastAssignments } from './assignments.js';
import { traveler } from './traveler.js';
import { portrait, dispose, Sculpt, glow } from './sculpt.js';
import { grove } from './grove.js';

const pastAgent = (a) => a?.state === 'ended' || a?.inbox === 'settled';
export function memories(agents, lead, guest) {
  const past = [...agents.values()].filter(pastAgent);
  return past
    .filter((a) => !lead || a.parent?.agent === lead)
    .sort((a, b) => Number(b.id === guest) - Number(a.id === guest) || b.since - a.since);
}

// Each visit starts with the most recent crews, not a sweep over every root.
export async function recall(fleet, lead, signal) {
  if (lead) {
    const { data } = await request(pastAssignments(lead), { signal });
    if (!signal.aborted) fleet.apply(data);
    return;
  }
  const { data } = await request('/agents?inbox=settled&direction=backward&limit=12', { signal });
  if (signal.aborted) return;
  fleet.apply(data);
  const leads = [...fleet.agents.values()]
    .filter((a) => !a.parent)
    .sort((a, b) => b.since - a.since)
    .slice(0, 3);
  for (const a of leads) {
    if (signal.aborted) break;
    await recall(fleet, a.id, signal);
  }
}

export function echoes(scene, choose, reduced, team) {
  const departing = new Map();
  const actors = new Map(),
    tags = document.getElementById('tags');
  const spirit = portrait.clone();
  spirit.transparent = true;
  spirit.opacity = 0.84;
  spirit.emissive.set('#392758');
  spirit.color.set('#b7ddff');
  spirit.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
    float edge=1.-max(0.,dot(normal,normalize(vViewPosition)));
    outgoingLight+=vec3(.46,1.,1.)*pow(edge,2.);
    #include <opaque_fragment>`,
    );
  };
  const size = 4;
  let past = [],
    start = 0,
    near = false;
  function bind() {
    const cast = near
      ? past.slice(start, start + size)
      : Array.from(departing.values(), (v) => v.agent);
    for (const [id, m] of actors) {
      if (!cast.some((a) => a.id === id)) {
        dispose(m.root);
        m.tag.remove();
        actors.delete(id);
      }
    }
    cast.forEach((a, i) => {
      let m = actors.get(a.id);
      if (!m) {
        m = traveler(a.id, a.role, !!a.parent);
        m.root.traverse((o) => {
          if (o.material === portrait) o.material = spirit;
        });
        const halo = new Sculpt();
        halo.ring('#a5fafa', 0, 2.71, 0, 0.39, 0.035);
        halo.gem('#fff7ad', 0, 2.76, 0, 0.09, 0.17);
        halo.mesh(m.root, 0, 0, 0, glow);
        scene.add(m.root);
        m.tag = document.createElement('button');
        m.tag.className = 'tag';
        m.tag.style.setProperty('--tone', '#d1b6ff');
        m.tag.dataset.state = 'echo';
        m.tag.onclick = () => choose(a.id);
        tags.append(m.tag);
        actors.set(a.id, m);
      }
      m.index = i;
      m.agent = a;
      m.tag.textContent = title(a);
      m.tag.ariaLabel = `${title(a)} · ${a.parent ? 'Past assignment' : 'Settled agent'}`;
      m.tag.title = m.tag.ariaLabel;
    });
  }
  function depart(records) {
    if (near || reduced) return;
    for (const [id, v] of departing) {
      v.agent = records.get(id);
      if (!pastAgent(v.agent)) departing.delete(id);
    }
    for (const [id, m] of team.actors) {
      if (departing.size >= size) break;
      const agent = records.get(id);
      if (!pastAgent(agent) || departing.has(id)) continue;
      const from = m.root.position.clone(),
        lead = team.actors.get(agent.parent?.agent);
      departing.set(id, { agent, from, lead, elapsed: 0 });
    }
    bind();
  }
  const tree = new T.Vector3(grove.x, 4.1, grove.z);
  function returnHome(m, v, t, dt) {
    v.elapsed += dt;
    const p = m.root.position;
    if (v.lead) {
      const lead = v.lead.root.position;
      const u = Math.min(1, v.elapsed / 1.85);
      p.lerpVectors(v.from, lead, u * 0.91);
      p.y += 0.5 * u + 2 * Math.sin(u * Math.PI);
      m.root.rotation.y = Math.atan2(lead.x - p.x, lead.z - p.z);
      m.pose(t, 1, 'busy', 'run');
      if (u === 1) {
        team.spell(v.lead.agent.id, p, '#ffe577');
        v.from.copy(p);
        v.elapsed = 0;
        v.lead = null;
      }
      return;
    }
    const u = Math.min(1, v.elapsed / 8);
    p.lerpVectors(v.from, tree, u * u * (3 - 2 * u));
    p.y += Math.sin(u * Math.PI) * 4.8;
    m.root.rotation.y = Math.atan2(tree.x - p.x, tree.z - p.z);
    m.root.scale.setScalar((m.agent.parent ? 0.64 : 1) * Math.min(1, 6 * (1 - u)));
    m.pose(t, 0.2, 'idle', 'ride');
    if (u === 1) {
      departing.delete(m.agent.id);
      bind();
    }
  }
  function update(time, dt, p) {
    const close = Math.hypot(p.x - grove.x, p.z - grove.z) < 22;
    if (close !== near) {
      near = close;
      departing.clear();
      bind();
    }
    const t = reduced ? 0 : time;
    for (const m of actors.values()) {
      if (!near) {
        returnHome(m, departing.get(m.agent.id), t, dt);
        continue;
      }
      m.root.scale.setScalar(m.agent.parent ? 0.64 : 1);
      const i = m.index,
        phase = i * 1.29 + t * 0.28;
      const a = (i - (actors.size - 1) / 2) * 0.58 + Math.sin(phase) * 0.15;
      const r = 4.35 + 0.51 * Math.cos(phase * 1.6);
      m.root.position.set(
        grove.x + r * Math.sin(a),
        0.23 + 0.13 * Math.sin(t * 2 + i),
        grove.z + r * Math.cos(a),
      );
      m.root.rotation.y = a * 0.48 + 0.35 * Math.cos(phase);
      m.pose(t + i, 0.21, 'idle');
    }
  }
  return {
    actors,
    update,
    depart,
    sync(list, reset) {
      past = list;
      if (reset || start >= past.length) start = 0;
      if (near) bind();
    },
    next() {
      start = start + size >= past.length ? 0 : start + size;
      bind();
    },
    get near() {
      return near;
    },
  };
}
