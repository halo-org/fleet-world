import * as T from 'three';
import { Sculpt, glow, portrait } from './sculpt.js';
import { height } from './valley.js';
import { frontiers } from './ranges.js';
import { state } from './fleet.js';

// Search the live roster, including agents outside the local crowd budget.
export function nextTrail(list, i, after) {
  const preferred = [
    (a) => state(a) === 'stalled',
    (a) => !!a.parent,
    (a) => state(a) === 'pending',
    (a) => state(a) === 'busy',
  ][i];
  if (!preferred) return;
  const matches = [],
    others = [];
  for (const agent of list) {
    if (agent.state === 'ended' || agent.inbox === 'settled') continue;
    (preferred(agent) ? matches : others).push(agent);
  }
  const order = matches.concat(others);
  const next = order.findIndex((a) => a.id === after) + 1;
  return order[next] ?? order[0];
}

const key = 'frontier-friends-v1';
export function bonds() {
  let mask = 0,
    active = -1;
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Number.isInteger(saved?.mask)) mask = saved.mask & 15;
    if (Number.isInteger(saved?.active) && frontiers[saved.active] && mask & (1 << saved.active))
      active = saved.active;
  } catch {}
  return {
    has(i) {
      return !!(mask & (1 << i));
    },
    get active() {
      return active;
    },
    toggle(i) {
      mask |= 1 << i;
      active = i === active ? -1 : i;
      try {
        localStorage.setItem(key, JSON.stringify({ active, mask }));
      } catch {}
    },
  };
}

// A different silhouette, gait and tail for each corner of the wilds.
export function familiar(i, scene) {
  const root = new T.Group(),
    s = new Sculpt(),
    tail = new Sculpt(),
    fans = new Sculpt();
  const site = frontiers[i],
    ink = '#26223e',
    cream = '#fff6df',
    tone = ['#73b0f9', '#ed9cbf', '#279fa6', '#d95a47'][i];
  scene.add(root);
  s.orb(tone, 0, 0.48, -0.19, 0.42, 0.39, 0.58, 0, 1);
  s.orb(cream, 0, 0.42, 0.04, 0.36, 0.33, 0.42, 0, 1);
  s.orb(tone, 0, 0.93, 0.24, 0.58, 0.51, 0.49, 0, 1);
  s.orb(cream, 0, 0.81, 0.625, 0.34, 0.21, 0.16, 0, 1);
  s.orb(ink, 0, 0.886, 0.792, 0.075, 0.058, 0.051);
  for (const side of [-1, 1]) {
    s.orb(ink, side * 0.23, 1, 0.693, 0.068, 0.093, 0.066, 0, 1);
    s.orb('#ffffff', side * 0.235, 1.04, 0.737, 0.032);
    s.orb('#ff9692', side * 0.341, 0.886, 0.624, 0.088, 0.052, 0.05);
    s.orb(cream, side * 0.246, 0.144, 0.186, 0.16, 0.14, 0.22);
    s.orb(tone, side * 0.275, 0.17, -0.457, 0.15, 0.17, 0.22);
    if (i === 0) {
      s.drum(tone, side * 0.36, 1.424, 0.17, 0.238, 0.68, 0.013, 9, 0, 0, -side * 0.35);
      s.gem(cream, side * 0.39, 1.425, 0.313, 0.117, 0.247);
    } else if (i === 1) {
      s.orb(cream, side * 0.23, 1.73, 0.15, 0.165, 0.648, 0.184, 0, 1);
      s.orb(tone, side * 0.23, 1.73, 0.236, 0.113, 0.55, 0.114);
    } else if (i === 2) {
      s.orb(tone, side * 0.477, 1.267, 0.19, 0.164, 0.156, 0.12, 0, 1);
      s.orb(cream, side * 0.477, 1.267, 0.279, 0.096, 0.095, 0.062);
      s.orb(cream, side * 0.133, 0.818, 0.716, 0.184, 0.139, 0.08);
      for (let j = -1; j <= 1; j++)
        s.drum(
          ink,
          side * 0.373,
          0.799 + j * 0.057,
          0.755,
          0.011,
          0.38,
          0.011,
          4,
          0,
          0,
          Math.PI / 2 + side * j * 0.17,
        );
    } else {
      s.orb(ink, side * 0.41, 1.295, 0.132, 0.21, 0.21, 0.16, 0, 1);
      s.orb('#fd9b61', side * 0.41, 1.295, 0.246, 0.151, 0.151, 0.065);
      for (let j = 0; j < 3; j++)
        s.orb(ink, side * 0.471, 1.1 - j * 0.12, 0.412, 0.088, 0.049, 0.059);
    }
  }
  s.gem(site.color, 0, 1.268, 0.637, 0.083, 0.141);
  s.mesh(root, 0, 0, 0, portrait);
  for (let j = 0; j < (i === 0 ? 3 : 1); j++) {
    const a = i === 0 ? (j - 1) * 0.86 : 0;
    if (i === 1) tail.orb(cream, 0, 0, -0.21, 0.271);
    else {
      tail.orb(tone, -0.31 * Math.sin(a), 0.08, -0.31 * Math.cos(a), 0.218, 0.235, 0.51, a, 1);
      tail.orb(
        i === 3 ? '#ffd76b' : cream,
        -0.69 * Math.sin(a),
        0.11,
        -0.69 * Math.cos(a),
        0.18,
        0.19,
        0.34,
        a,
      );
    }
  }
  const plume = tail.mesh(root, 0, 0.58, -0.55, portrait);
  for (let j = 0; j < 4; j++)
    fans.orb(
      j % 2 ? cream : site.color,
      0.38 + j * 0.039,
      0.06 * j,
      -j * 0.118,
      0.48 - j * 0.065,
      0.087,
      0.153,
      0.49,
    );
  const wings = [-1, 1].map((side) => {
    const wing = fans.mesh(root, side * 0.34, 0.63, -0.11, glow);
    wing.scale.x = side;
    return wing;
  });
  root.visible = false;
  return {
    root,
    pose(t, soar) {
      plume.rotation.set(0.46 + 0.3 * Math.cos(t * 2.74), 0.46 * Math.sin(t * 3), 0);
      for (const wing of wings) {
        wing.visible = soar;
        wing.rotation.z = wing.scale.x * (0.48 + 0.67 * Math.sin(t * 7));
      }
      root.children[0].rotation.z = 0.066 * Math.sin(t * 3);
    },
  };
}

export function followPet(animal, i, t, dt, leader, flying, reduced, guide) {
  const root = animal.root,
    p = root.position;
  const bearing = guide ? Math.atan2(guide.x - leader.x, guide.z - leader.z) : 0;
  const x = leader.x + (guide ? Math.sin(bearing) * 2.9 : -0.97),
    z = leader.z + (guide ? Math.cos(bearing) * 2.9 : 1.63);
  const d = Math.hypot(p.x - x, p.z - z);
  const airborne = flying || d > 4;
  const speed = reduced || d > 25 ? 1 : 1 - Math.exp(-dt * 4.26);
  p.x += (x - p.x) * speed;
  p.z += (z - p.z) * speed;
  const y = Math.max(height(p.x, p.z), leader.y - 0.41);
  p.y =
    y +
    (airborne
      ? 1.6 + 0.24 * Math.sin(t * 3)
      : d > 0.3
        ? (i === 1 ? 0.67 : 0.21) * Math.abs(Math.sin(7 * t))
        : 0);
  root.rotation.y = guide
    ? bearing
    : d > 0.5
      ? Math.atan2(x - p.x, z - p.z)
      : 0.29 * Math.sin(t * 1.1);
  root.scale.setScalar(0.72);
  root.visible = true;
  animal.pose(t, airborne);
}
