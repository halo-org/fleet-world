import * as T from 'three';
import { Sculpt, glow, random } from './sculpt.js';
import { ranges } from './ranges.js';

const tau = Math.PI * 2,
  cream = '#fff2cf',
  gold = '#f7b850',
  ink = '#38304e',
  copper = '#a04032',
  wood = '#874733';
const { sin, cos } = Math;

function spire(s, l, group, block) {
  const roofs = ['#3565a8', '#33458c', '#377cbb'];
  for (const [i, [x, z, h, r]] of [
    [0, -7, 18, 3.8],
    [5, -4, 11, 2.5],
    [-5, -4, 12, 2.5],
    [8, -8, 15, 1.8],
    [-8, -8, 16, 1.8],
    [0, -12, 23, 2.7],
  ].entries()) {
    block(x, z, r + 0.4);
    s.drum('#c7d9f2', x, h * 0.5, z, r, h, r * 0.83, 18);
    for (const level of [0.08, 0.49, 0.95, 1])
      s.drum(
        level === 0.95 ? gold : '#6880ae',
        x,
        h * level,
        z,
        r * (1.08 - 0.13 * level),
        0.5,
        r * (1.09 - 0.13 * level),
        18,
      );
    for (let j = 0; j < 10; j++) {
      const a = (tau * j) / 10,
        u = x + r * 0.91 * sin(a),
        v = z + r * 0.91 * cos(a);
      s.drum('#eaf3ff', u, h * 0.5, v, 0.21, h, 0.19, 7);
      for (const level of [0.26, 0.75]) {
        const angle = a + tau / 20,
          rad = r * (1.02 - 0.16 * level),
          b = x + rad * sin(angle),
          d = z + rad * cos(angle);
        s.box(ink, b, h * level, d, r * 0.28, 2.45, 0.13, 0, angle);
        l.box(
          level > 0.5 ? '#ffe6a8' : '#87eafd',
          b + 0.07 * sin(angle),
          h * level,
          d + 0.07 * cos(angle),
          r * 0.19,
          2.16,
          0.13,
          0,
          angle,
        );
      }
    }
    s.drum(roofs[i % 3], x, h + 1.15 * r, z, 1.25 * r, 2.4 * r, 0.07, 18);
    s.drum('#fff8f0', x, h + 1.92 * r, z, 0.47 * r, 1.01 * r, 0.05, 18);
    l.gem('#7df6ff', x, h + 2.55 * r, z, 0.48, 1.12);
  }
  for (const side of [-1, 1]) {
    s.drum('#586691', side * 2.08, 2.73, -1.2, 0.65, 5.46, 0.57, 12);
    block(side * 2.08, -1.2, 0.91);
    l.gem('#adcaff', side * 2.08, 6.1, -1.2, 0.63, 1.46);
  }
  s.ring(gold, 0, 4.23, -1.2, 2.04, 0.16, 0);
  const star = new Sculpt();
  star.gem('#b3fdff', 0, 0, 0, 0.59, 1.45);
  star.ring(cream, 0, 0, 0, 1.12, 0.085, 0.8);
  const jewel = star.mesh(group, 0, 4.1, -1.2, glow);
  return (t) => {
    jewel.rotation.y = t;
    jewel.position.y = 4.35 + 0.33 * sin(t * 2);
  };
}
function aqueduct(s, l, group, block) {
  const turning = [];
  for (let i = -3; i <= 3; i++) {
    const x = i * 8;
    s.drum('#b9623e', x, 4.35, -7, 1.51, 9, 1, 10);
    block(x, -7, 1.76);
    for (const h of [0.5, 6.5, 9.2])
      s.drum(h === 9.2 ? gold : '#ea9452', x, h, -7, 1.65, 0.72, 1.68, 10);
    if (i === 3) continue;
    s.box('#a54e30', x + 4, 8.54, -7, 8, 1.82, 2.36);
    s.box('#eeb670', x + 4, 9.7, -7, 8, 0.33, 2.78);
    for (let k = 0; k < 17; k++) {
      const a = ((k + 0.5) * Math.PI) / 17;
      s.box(
        k % 2 ? '#df8148' : '#ffd399',
        x + 4 + 3.26 * cos(a),
        4.7 + 3.26 * sin(a),
        -7,
        1,
        0.65,
        2.68,
        0,
        0,
        a,
      );
    }
    if (i % 2 === 0) continue;
    const gear = new Sculpt();
    for (const z of [-0.48, 0.48]) gear.ring(wood, 0, 0, z, 3.16, 0.26, 0);
    for (let j = 0; j < 16; j++) {
      const a = (tau * j) / 16;
      if (j % 2 === 0) gear.box(gold, 1.6 * cos(a), 1.6 * sin(a), 0, 3.22, 0.14, 0.17, 0, 0, a);
      gear.box(copper, 3.23 * cos(a), 3.23 * sin(a), 0, 0.92, 0.32, 1.55, 0, 0, a);
    }
    gear.drum(ink, 0, 0, 0, 0.66, 1.8, 0.66, 14, Math.PI / 2);
    turning.push(gear.mesh(group, x + 4, 3.83, -4.65));
    block(x + 4, -4.65, 2.31);
  }
  for (let j = 0; j < 23; j++) {
    const x = j - 11,
      y = 6 + 0.033 * x * x;
    s.box(wood, x, y, 0, 1.17, 0.072, 0.064, 0, 0, 0.066 * x);
    l.drum(j % 2 ? '#ff9348' : '#ffe581', x, y - 0.51, 0, 0.022, 0.94, 0.386, 5);
  }
  for (const side of [-1, 1]) {
    s.drum(wood, side * 11, 4.6, 0, 0.19, 11.2, 0.13);
    block(side * 11, 0, 0.62);
  }
  return (t) => {
    for (const wheel of turning) wheel.rotation.z = t * 0.42;
  };
}
function canopy(s, l, group, block) {
  const r = random(841),
    sprites = new Sculpt();
  for (let i = 0; i < 19; i++) {
    const a = i * 2.4,
      d = 7 + 6 * r(),
      h = i === 0 ? 15 : 5 + 9 * r(),
      x = d * sin(a),
      z = -d * cos(a),
      w = h * 0.37;
    if (z > 3 && Math.abs(x) < 5) continue;
    block(x, z, w * 0.28 + 0.4);
    s.drum('#f4d5c9', x, h * 0.5, z, w * 0.31, h, w * 0.21);
    s.orb(i % 2 ? '#8546b8' : '#4867b6', x, h, z, w, w * 0.53, w, 0, 1);
    l.orb('#69ffe9', x, h - w * 0.19, z, w * 0.97, w * 0.18, w * 0.97, 0, 1);
    for (let j = 0; j < 13; j++) {
      const b = (tau * j) / 13,
        u = x + w * 0.88 * sin(b),
        v = z + w * 0.88 * cos(b),
        k = r() * h * 0.37;
      l.orb('#ffe4f7', u, h + w * 0.25, v, 0.17, 0.13, 0.17);
      if (j % 3 === 0) {
        l.drum('#5acabc', u, h - 0.26 * w - k / 2, v, 0.028, k, 0.028, 4);
        l.gem('#93ffff', u, h - 0.26 * w - k, v, 0.16, 0.41);
      }
    }
  }
  for (let i = 0; i < 92; i++)
    sprites.gem(i % 2 ? '#9dffff' : '#fff28a', r() * 18 - 9, r() * 7, r() * 18 - 9, 0.055, 0.11);
  const fireflies = sprites.mesh(group, 0, 0, 0, glow);
  return (t) => {
    fireflies.rotation.y = t * 0.23;
    fireflies.position.y = 0.25 * sin(t * 1.68);
  };
}
function terrace(s, l, group, block) {
  for (let j = 0; j < 5; j++) {
    const y = 3.52 * j,
      w = 9 - j * 1.28;
    s.box('#843e45', 0, y + 1.4, -9, w * 1.62, 2.96, w * 1.62);
    for (let k = -3; k <= 3; k++) {
      l.box('#ffd475', k * w * 0.22, y + 1.49, -9 + w * 0.82, w * 0.175, 1.85, 0.16);
      s.box(wood, k * w * 0.22, y + 1.46, -8.85 + w * 0.82, 0.085, 1.86, 0.16);
    }
    for (let i = 0; i < 5; i++) {
      const size = w * 1.66 + 3 - i * 0.98;
      s.box(
        i === 0 ? gold : i % 2 ? '#267374' : '#1b545b',
        0,
        y + 2.82 + i * 0.24,
        -9,
        size,
        0.28,
        size,
      );
    }
    for (const side of [-1, 1]) {
      s.drum('#c24135', side * w * 0.81, y + 1.4, -9 + w * 0.86, 0.22, 2.91);
      l.orb('#ff8b4d', side * w * 0.87, y + 2, -9 + w * 0.88, 0.42, 0.61, 0.42, 0, 1);
    }
  }
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) block(i * 3.15, j * 3.15 - 9, 2.33);
  s.drum(gold, 0, 19, -9, 0.25, 4, 0.12);
  const chime = new Sculpt();
  chime.ring('#ffc965', 0, 0, 0, 1.58, 0.13, 0);
  chime.gem('#fff6bf', 0, 0, 0, 0.61, 1.25);
  const halo = chime.mesh(group, 0, 22, -9, glow);
  return (t) => (halo.rotation.y = t * 0.54);
}

export function monuments(scene, paths) {
  const places = ranges.map((r, i) => {
    const group = new T.Group(),
      s = new Sculpt(),
      l = new Sculpt();
    group.position.set(r.x, r.elevation, r.z);
    scene.add(group);
    const block = (x, z, radius) => paths.block(x + r.x, z + r.z, radius);
    const animate = [spire, aqueduct, canopy, terrace][i](s, l, group, block);
    const decor = random(830 + i);
    for (let j = 0; j < 220; j++) {
      const x = decor() * 32 - 16,
        z = decor() * 25 - 9;
      if (Math.abs(x) < 2.4 || Math.hypot(x, z) > 17) continue;
      const k = decor() * 0.42 + 0.08;
      if (i === 0 || i === 1)
        s.orb(i === 0 ? '#ecfcff' : '#c57443', x, 0.01, z, k, k * 0.39, k * 0.67, j);
      else {
        s.drum(i === 2 ? '#3d8972' : '#70ae54', x, k * 0.47, z, k * 0.22, k, 0, 4, 0, 0, 0.37);
        if (j % 3 === 0) l.orb(i === 2 ? '#facfff' : '#ffc484', x - 0.071, k, z, k * 0.32);
      }
    }
    s.mesh(group);
    l.mesh(group, 0, 0, 0, glow);
    return { r, group, animate };
  });
  return (t, p, map) => {
    for (const { r, group, animate } of places) {
      group.visible = map || Math.hypot(p.x - r.x, p.z - r.z) < 94;
      if (group.visible) animate(t);
    }
  };
}
