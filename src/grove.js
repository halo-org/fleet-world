import * as T from 'three';
import { glow, Sculpt, random } from './sculpt.js';

export const grove = {
  x: -26,
  z: 26,
  name: 'Echo Grove',
  title: 'Past assignments',
  color: '#f6b2d9',
  action: 'archive',
};

// A tree of hanging lanterns marks the crew archive.
export function memoryTree(scene, paths) {
  const group = new T.Group(),
    s = new Sculpt(),
    lamps = new Sculpt(),
    r = random(47);
  group.position.set(grove.x, 0, grove.z);
  scene.add(group);
  paths.block(grove.x, grove.z, 1.28);
  s.drum('#643751', 0, 2.57, 0, 1.21, 5.33, 0.54, 16);
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4,
      k = 3 + r() * 2.36,
      x = k * Math.cos(a),
      z = k * Math.sin(a),
      y = 6.6 + r() * 2;
    s.orb(['#c95c94', '#fd99b3', '#ffc5c2'][i % 3], x, y, z, 3.5, 1.97, 3.11, a, 1);
    s.drum('#774251', x * 0.47, 4.9, z * 0.47, 0.43, k * 1.28, 0.17, 10, 0, -a, -0.92);
    const off = r() * 2.9;
    s.drum('#c6a187', x, 5.14 - off * 0.5, z, 0.035, 2.78 + off, 0.035, 4);
    lamps.orb('#fff488', x, 3.77 - off, z, 0.34, 0.57, 0.34, a, 1);
    for (const dy of [-0.5, 0.5]) s.drum('#b87035', x, 3.77 - off + dy, z, 0.275, 0.15, 0.29, 8);
  }
  for (let i = 0; i < 19; i++) {
    const a = (i * Math.PI * 2) / 19;
    s.box('#916389', Math.cos(a) * 6, 0.054, Math.sin(a) * 6, 0.92, 0.156, 1.88, 0, -a);
    lamps.gem('#ffc8e4', Math.cos(a) * 6, 0.16, Math.sin(a) * 6, 0.092, 0.12);
  }
  s.mesh(group);
  lamps.mesh(group, 0, 0, 0, glow);
  const petals = new Sculpt();
  for (let j = 0; j < 76; j++)
    petals.orb(
      j % 2 ? '#ffe0ec' : '#ffafbf',
      r() * 12 - 6,
      r() * 6,
      r() * 12 - 6,
      0.08,
      0.03,
      0.11,
      j,
    );
  const motes = petals.mesh(group, 0, 0, 0, glow);
  return (t, p) => {
    group.visible = Math.hypot(p.x - grove.x, p.z - grove.z) < 52;
    motes.rotation.y = t * 0.19;
    motes.position.y = 0.25 * Math.sin(t);
  };
}
