import * as T from 'three';
import { Sculpt, glow } from './sculpt.js';
import { height } from './valley.js';
import { colors } from './fleet.js';
import { showAct, showProject } from './flourishes.js';

const gold = '#ffc257',
  coal = '#393858',
  wood = '#85432c',
  white = '#ffefbc';
// Routes illustrate activity, never the names or arguments of real calls.
export const stops = [
  { x: -4.2, z: -1.3, kind: 'crystal' },
  { x: 4.2, z: -1.3, kind: 'loom' },
  { x: -6.4, z: 3.2, kind: 'forge' },
  { x: 6.4, z: 3.2, kind: 'crystal' },
  { x: -36, z: 3.2, kind: 'forge' },
  { x: -44, z: -0.7, kind: 'forge' },
  { x: 36, z: 3.2, kind: 'loom' },
  { x: 44, z: -0.7, kind: 'loom' },
  { x: -3, z: -42, kind: 'crystal' },
  { x: 2, z: 44, kind: 'loom' },
];
export const beds = Array.from({ length: 12 }, (_, i) => ({
  x: -8.5 + (i % 4) * 2.4,
  z: 37 + Math.floor(i / 4) * 3.4,
  kind: 'sleep',
}));
export function workshops(scene, paths) {
  const s = new Sculpt(),
    l = new Sculpt(),
    crystals = [];
  for (const { x, z } of beds) {
    s.box(wood, x, 0.15, z, 1.66, 0.33, 2.66);
    s.box('#f2e1cd', x, 0.37, z, 1.55, 0.21, 2.5);
    s.box('#fff3e0', x, 0.56, z - 0.85, 1.34, 0.25, 0.66);
    s.box('#745ca8', x, 0.49, z + 0.46, 1.6, 0.16, 1.64);
    for (const side of [-1, 1]) {
      s.drum(wood, x + 0.77 * side, 0.48, z - 1.22, 0.077, 0.99);
      l.gem('#ffe398', x + 0.77 * side, 1.07, z - 1.22, 0.12, 0.21);
    }
  }
  for (const stop of stops) {
    const { x, z, kind } = stop;
    paths.block(x, z, 0.91);
    s.drum(coal, x, 0.125, z, 0.88, 0.24, 0.76, 8);
    s.drum(gold, x, 0.26, z, 0.69, 0.069, 0.61, 8);
    if (kind === 'forge') {
      s.box(wood, x, 0.49, z, 1.17, 0.48, 0.99);
      s.box(coal, x, 0.8, z, 1.53, 0.23, 0.91);
      s.box('#677289', x, 1, z, 1.2, 0.2, 0.76);
      l.box('#ff9350', x, 1.17, z, 0.72, 0.16, 0.35);
    } else if (kind === 'loom') {
      s.box(wood, x, 0.62, z, 1.21, 0.77, 0.86);
      s.box(gold, x, 0.99, z, 1.44, 0.12, 1.03);
      s.box(white, x, 1.12, z, 0.89, 0.07, 0.76);
      for (const side of [-1, 1])
        s.drum(white, x + side * 0.46, 1.18, z, 0.11, 0.83, 0.11, 8, Math.PI / 2);
    } else {
      s.drum(coal, x, 0.57, z, 0.46, 0.74, 0.32, 8);
      s.drum(gold, x, 0.95, z, 0.64, 0.17, 0.53, 8);
      const c = new Sculpt();
      c.gem('#58f9e8', 0, 0, 0, 0.33, 0.66);
      c.ring('#ffffa3', 0, 0, 0, 0.49, 0.027, 0.52);
      crystals.push(c.mesh(scene, x, 1.76, z, glow));
    }
  }
  s.mesh(scene);
  l.mesh(scene, 0, 0, 0, glow);
  return (t) => {
    for (const o of crystals) {
      o.rotation.y = t * 2;
      o.position.y = 1.84 + 0.14 * Math.sin(t * 3 + o.position.x);
    }
  };
}

// One instanced draw for the whole crew's cargo, embers, handoffs and wake trails.
export function magic(scene) {
  const gems = new T.InstancedMesh(new T.OctahedronGeometry(), new T.MeshBasicMaterial(), 1600);
  gems.frustumCulled = false;
  scene.add(gems);
  const matrix = new T.Matrix4(),
    color = new T.Color();
  function spark(x, y, z, r, c, h = r) {
    if (gems.count >= gems.instanceMatrix.count) return;
    const i = gems.count++;
    matrix.makeScale(r, h, r);
    matrix.setPosition(x, y, z);
    gems.setMatrixAt(i, matrix);
    gems.setColorAt(i, color.set(c));
  }
  return (actors, t, route, from, plots, scout) => {
    gems.count = 0;
    if (scout) {
      const p = scout.root.position;
      const dx = p.x - from.x,
        dz = p.z - from.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.6)
        for (let i = 0; i < 18; i++) {
          const f = (t * 0.45 + i / 18) % 1;
          const u = f * Math.min(1, 11 / d),
            x = from.x + dx * u,
            z = from.z + dz * u;
          spark(
            x,
            height(x, z) + 0.29 + Math.sin(f * Math.PI) * 0.43,
            z,
            i % 3 === 0 ? 0.14 : 0.078,
            colors[scout.state],
          );
        }
    }
    for (const site of plots) showProject(site, t, spark);
    for (const m of actors.values()) {
      const { x, z } = m.root.position,
        s = m.state,
        k = m.action,
        site = m.job?.site;
      if (m.job) showAct(m, t, spark);
      if (s === 'stalled') {
        spark(x, 2.94, z, 0.145, colors[s], 0.38);
        spark(x, 2.42, z, 0.1, colors[s]);
        continue;
      }
      if (k === 'sleep')
        for (let j = 0; j < 3; j++) {
          const f = (j / 3 + t * 0.48) % 1;
          spark(x + 0.46 * Math.sin(f * 4), 1.98 + f, z, 0.117 * (1 - f), colors[s]);
        }
      if (!m.job) continue;
      if (k === 'forge' || k === 'loom' || k === 'crystal') {
        for (let j = 0; j < 12; j++) {
          const f = (t * 1.5 + j * 0.26) % 1,
            a = j * 2.4 + t * 3,
            r = k === 'crystal' ? 0.71 : f * 0.85;
          spark(
            site.x + Math.sin(a) * r,
            1.18 + f * 1.77,
            site.z + Math.cos(a) * r,
            0.085 * (1 - f) + 0.018,
            k === 'forge' ? '#ffba32' : k === 'loom' ? white : '#72fbff',
          );
        }
      } else if (k === 'run') {
        for (let j = 0; j < 7; j++) {
          const a = m.root.rotation.y,
            f = (j / 7 + t * 2) % 1;
          spark(
            x - 1.51 * f * Math.sin(a) + 0.25 * Math.cos(j * 3),
            0.12 + f * 0.41,
            z - 1.51 * f * Math.cos(a),
            0.114 * (1 - f),
            colors[s],
          );
        }
      }
    }
    let prev = from;
    for (const next of route) {
      const steps = Math.ceil(Math.hypot(next.x - prev.x, next.z - prev.z) / 0.58);
      for (let j = 1; j <= steps; j++) {
        const x = prev.x + ((next.x - prev.x) * j) / steps,
          z = prev.z + ((next.z - prev.z) * j) / steps;
        spark(x, height(x, z) + 0.094, z, 0.078, white);
      }
      prev = next;
    }
    gems.instanceMatrix.needsUpdate = true;
    if (gems.instanceColor) gems.instanceColor.needsUpdate = true;
  };
}
