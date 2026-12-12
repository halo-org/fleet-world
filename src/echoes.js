import * as T from 'three';
import { title, request } from './fleet.js';
import { pastAssignments } from './assignments.js';
import { traveler } from './traveler.js';
import { portrait, dispose, Sculpt, glow } from './sculpt.js';
import { grove } from './grove.js';

export function memories(agents, lead) {
  const past = [...agents.values()].filter((a) => a.state === 'ended' || a.inbox === 'settled');
  return past.filter((a) => !lead || a.parent?.agent === lead).sort((a, b) => b.since - a.since);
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

export function echoes(scene, choose, reduced) {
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
    const cast = near ? past.slice(start, start + size) : [];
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
  function update(time, p) {
    const close = Math.hypot(p.x - grove.x, p.z - grove.z) < 22;
    if (close !== near) {
      near = close;
      bind();
    }
    const t = reduced ? 0 : time;
    for (const m of actors.values()) {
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
    sync(list, reset) {
      past = list;
      if (reset || start >= past.length) start = 0;
      bind();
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
