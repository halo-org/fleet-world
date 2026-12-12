import * as T from 'three';
import { Sculpt, glow, random } from './sculpt.js';
import { realms } from './navigation.js';

const tau = Math.PI * 2,
  gold = '#ffc65a',
  steel = '#393957',
  stone = '#787699',
  wood = '#9c4433',
  white = '#fff1d0',
  fire = '#ff823f';
const sin = Math.sin,
  cos = Math.cos;

// The forge's twin pistons drive its flywheel.
function forge(s, l, group) {
  for (const x of [-2, 2]) {
    s.drum(steel, x, 2, 0, 1.65, 4, 1.37);
    s.drum(wood, x, 4.9, 0, 1.06, 3, 0.84);
    for (const y of [3.9, 5, 6.3]) s.drum(gold, x, y, 0, 1.22, 0.17);
    l.drum(fire, x, 6.52, 0, 0.92, 0.37);
    for (let k = -1; k <= 1; k++) l.box(fire, x + k * 0.58, 1.45, 1.47, 0.29, 1.28, 0.22);
  }
  const gear = new Sculpt();
  gear.ring(gold, 0, 0, 0, 1.5, 0.29, 0);
  gear.drum(steel, 0, 0, 0, 0.61, 0.75, 0.58, 10, Math.PI / 2);
  for (let j = 0; j < 12; j++) {
    const a = (j * tau) / 12;
    gear.box(wood, 1.83 * cos(a), 1.83 * sin(a), 0, 0.54, 0.42, 0.4, 0, 0, a);
    if (!(j % 2)) gear.box(gold, 0.82 * cos(a), 0.82 * sin(a), 0, 1.32, 0.16, 0.24, 0, 0, a);
  }
  const rotor = gear.mesh(group, 0, 3, 1.92);
  const bellows = new Sculpt();
  for (const x of [-2, 2]) bellows.drum(steel, x, 0, 0, 0.78, 1.75);
  const pistons = bellows.mesh(group);
  return (t) => {
    rotor.rotation.z = t;
    pistons.position.y = 6.76 + 0.5 * cos(t * 5);
  };
}
function lighthouse(s, l, group) {
  for (let j = 0; j < 7; j++)
    s.drum(
      j % 2 ? '#ec5839' : white,
      0,
      j * 1.06 + 0.55,
      0,
      2.1 - j * 0.16,
      1.06,
      1.94 - j * 0.16,
      16,
    );
  for (const y of [7.4, 9]) s.drum(steel, 0, y, 0, 1.7, 0.28, 1.65, 16);
  for (let j = 0; j < 8; j++)
    s.drum(gold, 1.22 * cos((j * tau) / 8), 8.25, 1.22 * sin((j * tau) / 8), 0.09, 1.62);
  s.drum('#d14646', 0, 9.84, 0, 1.94, 1.5, 0);
  s.gem(gold, 0, 10.76, 0, 0.21, 0.5);
  s.box(wood, 0, 1.11, 2, 1.45, 2.22, 0.26);
  s.orb(wood, 0, 2.12, 2, 0.76, 0.7, 0.22);
  l.orb('#fffaa3', 0, 8.21, 0, 0.78, 0.84, 0.78, 0, 1);
  const beam = new Sculpt();
  for (let i = 0; i < 9; i++) beam.gem('#fff896', 0, 0, 1.52 + i * 0.53, 0.186 - i * 0.015);
  const light = beam.mesh(group, 0, 8.21, 0, glow);
  return (t) => (light.rotation.y = t * 1.65);
}
function orrery(s, l, group) {
  for (let i = 0; i < 4; i++)
    s.drum(i % 2 ? gold : steel, 0, 0.38 + i * 0.63, 0, 3.14 - i * 0.41, 0.66, 3.11 - i * 0.42, 8);
  l.gem('#eab1ff', 0, 5.36, 0, 1.3, 2.22);
  for (const x of [-4, 4]) {
    s.drum(steel, x, 2, 0, 0.81, 4, 0.55, 6);
    s.drum(gold, x, 4, 0, 0.58, 0.41, 0.88, 6);
    l.gem('#74ffff', x, 5.19, 0, 0.57, 1.22);
  }
  const orbits = [];
  for (let i = 0; i < 3; i++) {
    const ring = new Sculpt(),
      r = 2.2 + i * 0.56;
    ring.ring(i === 1 ? '#99fcff' : gold, 0, 0, 0, r, 0.093, 0);
    ring.orb(white, 0, r, 0, 0.28);
    ring.orb('#79c3ff', 0, -r, 0, 0.42);
    orbits.push(ring.mesh(group, 0, 5.36, 0, glow));
  }
  return (t) =>
    orbits.forEach((o, i) => {
      o.rotation.x = t * 0.51 + i * 1.25;
      o.rotation.y = t * 0.4 + i;
      o.rotation.z = t * 0.8;
    });
}
function shrine(s, l, group) {
  for (let j = 0; j < 3; j++) {
    const w = 7.5 - j * 1.7,
      y = j * 2;
    s.box('#bb4551', 0, y + 0.9, 0, w - 1, 1.9, w - 1);
    for (let i = -1; i <= 1; i++)
      l.box('#ffc079', (i * (w - 2)) / 2, y + 1, (w - 0.96) / 2, 0.74, 1, 0.18);
    for (let i = 0; i < 4; i++)
      s.drum(
        i % 2 ? '#247985' : '#255571',
        0,
        y + 1.87 + i * 0.25,
        0,
        w * 0.81 - i * 0.71,
        0.31,
        w * 0.81 - i * 0.71 - 0.56,
        4,
        0,
        Math.PI / 4,
      );
  }
  s.gem(gold, 0, 7.11, 0, 0.46, 0.96);
  const moon = new Sculpt();
  moon.ring('#ffea9b', 0, 0, 0, 1.06, 0.23, 0);
  moon.gem('#fff7c3', 0, 0, 0, 0.34, 0.75);
  const orb = moon.mesh(group, 0, 9, 0, glow);
  return (t) => {
    orb.position.y = 9 + 0.31 * sin(t);
    orb.rotation.y = 0.52 * sin(t);
  };
}
const landmarks = [forge, lighthouse, orrery, shrine];
function shore(scene, paths, realm, index, small) {
  const { x, z, color } = realm,
    r = random(518 + index),
    s = new Sculpt(),
    l = new Sculpt(),
    group = new T.Group();
  group.position.set(x, 0, z);
  scene.add(group);
  s.drum(steel, 0, -1, 0, 14.37, 1.35, 13.84, 48);
  s.drum(color, 0, -0.21, 0, 13.94, 0.4, 13.74, 48);
  s.ring(white, 0, 0, 0, 6, 0.14);
  s.ring(gold, 0, 0.02, 0, 5.56, 0.056);
  const hx = x ? 0 : 6,
    hz = x || z < 0 ? -6 : 5;
  const building = new T.Group();
  building.position.set(hx, 0, hz);
  group.add(building);
  const structure = new Sculpt(),
    light = new Sculpt(),
    animate = landmarks[index](structure, light, building);
  structure.mesh(building);
  light.mesh(building, 0, 0, 0, glow);
  paths.block(x + hx, z + hz, index === 3 ? 4.95 : 3.75);
  realm.landmark = { x: x + hx, z: z + hz, title: realm.name, filter: realm.filter };
  const ground = ['#cc6247', '#e8ab52', '#7166bf', '#4a979d'][index];
  for (let i = 0; i < 65; i++) {
    const k = 12.5 * Math.sqrt(r()),
      a = tau * r(),
      w = 0.15 + r() * 0.47;
    s.orb(i % 4 ? ground : white, k * sin(a), 0.004, k * cos(a), w, 0.014, w * 0.51, a);
  }
  for (let j = 0; j < 46; j++) {
    const a = (j * tau) / 46,
      u = 12.84 * sin(a),
      v = 12.84 * cos(a),
      h = 0.9 + r() * 3.6;
    if (Math.min(Math.abs(u), Math.abs(v)) < 2.65 || j % 3) continue;
    paths.block(x + u, z + v, 0.88);
    if (index === 0 || index === 2) {
      s.orb(steel, u, 0.12, v, 1.4, h * 0.55, 1.5, a);
      s.gem(index === 0 ? '#e65238' : '#684ecd', u, h * 0.53, v, 0.78, h);
      l.gem(index === 0 ? '#ffb93e' : '#91ffff', u, h * 1.38, v, 0.32, h * 0.46);
    } else {
      s.drum(wood, u, h * 0.44, v, 0.26, h, 0.17, 6, 0, 0, 0.05);
      for (let k = 0; k < 6; k++) {
        const b = a + (k * tau) / 6;
        if (index === 1)
          s.box(
            k % 2 ? '#42b35e' : '#75cd62',
            u + cos(b),
            h,
            v + sin(b),
            2.23,
            0.21,
            0.65,
            0,
            -b,
            0.22,
          );
        else
          s.orb(
            k % 2 ? '#ff9fae' : '#fcd8da',
            u + cos(b),
            h + r() * 0.7,
            v + sin(b),
            1.4,
            1.2,
            1.4,
            b,
            small ? 0 : 1,
          );
      }
    }
  }
  for (const side of [-1, 1]) {
    const u = index === 3 || index === 2 ? -5 : side * 6,
      v = index === 3 || index === 2 ? side * 6 : 4;
    s.drum(steel, u, 0.5, v, 0.84, 1, 0.72, 8);
    s.drum(gold, u, 1, v, 0.97, 0.28, 0.93, 8);
    l.gem(white, u, 1.85, v, 0.52, 0.81);
    paths.block(x + u, z + v, 1.21);
  }
  s.mesh(group);
  l.mesh(group, 0, 0, 0, glow);
  const bridge = new T.Group();
  bridge.rotation.y = Math.atan2(x, z);
  scene.add(bridge);
  const planks = new Sculpt();
  for (let i = 0; i <= 25; i++) {
    const v = 14.3 + i * 0.51;
    planks.box(i % 3 === 0 ? '#d7834c' : '#bb6842', 0, -0.09, v, 3.84, 0.22, 0.49);
    if (i % 4 === 0)
      for (const side of [-1, 1]) {
        planks.drum(wood, 1.85 * side, -0.23, v, 0.17, 2.56, 0.17, 7);
        planks.drum(gold, 1.85 * side, 1.03, v, 0.224, 0.21, 0.14, 7);
        if (i < 24) planks.box(wood, 1.85 * side, 0.75, v + 1.02, 0.13, 0.13, 2.06);
      }
  }
  planks.mesh(bridge);
  return (t, p, map) => {
    group.visible = map || Math.hypot(x - p.x, z - p.z) < (small ? 37 : 56);
    if (group.visible) animate(t);
  };
}
function airship(scene) {
  const s = new Sculpt();
  for (let j = -6; j <= 6; j++) {
    const w = 2.17 * Math.sqrt(1 - (j / 6.75) ** 2);
    s.drum(j % 3 ? '#e76049' : white, 0, 5, j * 0.61, w, 0.64, w, 14, Math.PI / 2);
  }
  s.orb(wood, 0, 1.34, 0, 1.24, 0.82, 2.36, 0, 1);
  s.box(gold, 0, 1.66, 0, 2.16, 0.29, 3.82);
  for (const side of [-1, 1])
    for (const z of [-1.44, 1.44]) s.box(steel, side * 1.08, 2.75, z, 0.071, 2.3, 0.071);
  s.box('#277a96', 0, 5, -4.1, 0.2, 3.57, 1.19);
  s.box('#277a96', 0, 5, -4.1, 3.79, 0.2, 1.19);
  return s.mesh(scene);
}
export function districts(scene, paths, small) {
  const shores = realms.slice(1).map((realm, i) => shore(scene, paths, realm, i, small)),
    ship = airship(scene);
  return (t, p, map) => {
    for (const update of shores) update(t, p, map);
    ship.visible = !map;
    ship.position.set(26 * sin(t * 0.067), 6 + 1.33 * sin(t * 0.7), 26 * cos(t * 0.067));
    ship.rotation.y = Math.PI / 2 + t * 0.067;
    ship.rotation.z = 0.07 * sin(t);
  };
}
