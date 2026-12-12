import { pigment } from './projects.js';

const { sin, cos, PI } = Math;
const tau = PI * 2;
const gold = '#ffdf65',
  mint = '#79fff0',
  rose = '#ff9cde';
const shades = [mint, rose, gold];

export function showProject(site, t, spark) {
  const { x, z, parts, launched } = site;
  if (launched == null) {
    for (let i = 0; i < 3; i++) {
      const a = t * 1.43 + (i * tau) / 3;
      spark(
        x + 0.84 * sin(a),
        0.61 + 0.13 * cos(a * 2),
        z + 0.84 * cos(a),
        parts[i] ? 0.12 : 0.049,
        pigment[parts[i]] || '#ffd88d',
      );
    }
    if (!site.needsParts) {
      const y = 3.26 + 0.17 * cos(t * 3);
      spark(x, y, z, 0.19, gold, 0.29);
      for (const s of [-1, 1]) spark(x + s * 0.24, y, z, 0.09, gold);
    }
    return;
  }
  const u = t === 0 ? 0.18 : (t - launched) / 9;
  const colors = parts.map((k) => pigment[k]);
  for (let i = 0; i < 72; i++) {
    const a = i * 2.4;
    if (parts[0] === 'crystal') {
      const f = u * 4.35 - 0.96 - Math.floor(i / 18) * 0.74;
      if (f < 0 || f >= 1) continue;
      const d = f * (2.71 + (i % 3) * 0.95),
        phi = (tau * i) / 18;
      spark(
        x + d * cos(phi),
        6.5 + d * sin(phi) - f * f * 3,
        z + d * sin(a) * 0.61,
        0.18 * (1 - f),
        colors[i % 3],
        0.24 * (1 - f),
      );
    } else if (parts[0] === 'loom') {
      const f = (u * 2 + (i % 12) / 12) % 1,
        r = sin(u * PI) * (1 + f * 5);
      spark(
        x + cos(a + u * 7) * r,
        1 + f * 5,
        z + sin(a + u * 7) * r,
        0.09 * sin(f * PI),
        colors[i % 3],
        0.19 * sin(f * PI),
      );
    } else {
      const v = u - i * 0.0016;
      if (v < 0) continue;
      const rad = sin(v * PI) * 4.6,
        k = v * PI * 4;
      spark(
        x + rad * sin(k) + 0.15 * sin(a),
        1.63 + 2.6 * sin(v * PI) + 0.33 * cos(a),
        z + rad * cos(k),
        0.1 * (1 - i / 72),
        colors[i % 3],
      );
    }
  }
}

export function showAct(m, t, spark) {
  const { x, y, z } = m.root.position;
  const h = m.agent.parent ? 0.64 : 1;
  const { duet, peer, site } = m.job;
  const k = m.action,
    u = m.beat;
  if (m.cargo && k === 'run')
    spark(
      x + 0.69 * sin(m.root.rotation.y) * h,
      y + 1.33 * h,
      z + 0.69 * cos(m.root.rotation.y) * h,
      0.17 * h,
      pigment[m.cargo],
    );
  if (m.job.parade) {
    for (let i = 0; i < 10; i++) {
      const f = (u * 0.68 + i / 10) % 1,
        a = i * 2.4;
      spark(
        x + cos(a) * 0.95,
        y + 2.54 * f,
        z + sin(a) * 0.95,
        0.109 * (1 - f),
        pigment[m.job.parade.parts[i % 3]],
        0.19 * (1 - f),
      );
    }
  }
  if (k === 'deliver') {
    for (let i = 0; i < 16; i++) {
      const f = (u + i / 16) % 1;
      spark(
        x + (site.x - x) * f,
        y + h + sin(f * PI) + f * 0.55,
        z + (site.z - z) * f,
        0.09,
        pigment[m.cargo],
      );
    }
  }
  if (k === 'juggle')
    for (let i = 0; i < 3; i++) {
      const f = (u * 0.79 + i / 3) % 1,
        side = f < 0.5 ? 1 : -1,
        a = (f * 2) % 1;
      spark(
        x + side * (1 - 2 * a) * h,
        y + h * (1.02 + sin(a * PI) * 2.19),
        z + 0.44 * h,
        0.178 * h,
        shades[i],
      );
    }
  if (k === 'float' || k === 'dance' || k === 'tumble')
    for (let i = 0; i < 18; i++) {
      const a = (i * tau) / 18 + u * 2.7,
        r = 0.95 + 0.13 * sin(3 * a + u * 5);
      spark(
        x + sin(a) * r,
        y + 0.14 + (k === 'float' ? i * 0.095 : 0),
        z + cos(a) * r,
        0.072,
        shades[(i + m.seed) % 3],
      );
    }
  if (
    !duet ||
    duet.start == null ||
    duet.initiator !== m ||
    peer.job?.duet !== duet ||
    k === 'dance' ||
    k === 'news' ||
    k === 'juggle' ||
    k === 'float' ||
    k === 'tumble'
  )
    return;
  const q = peer.root.position;
  if (k === 'catch') {
    for (let j = 0; j < 9; j++) {
      const f = (1 - cos(u * 4 - j * 0.061)) * 0.5;
      spark(
        x + (q.x - x) * f,
        y + 1 + sin(PI * f) * 1.72 + (q.y - y) * f,
        z + (q.z - z) * f,
        j ? 0.108 - j * 0.01 : 0.237,
        j ? rose : gold,
      );
    }
  } else {
    for (let i = 0; i < 29; i++) {
      const f = (t * 0.7 + i / 29) % 1,
        a = t * 4 + f * PI * 4;
      const twist = k === 'relay' ? 0 : 0.41;
      spark(
        x + (q.x - x) * f + twist * sin(a),
        y + h + sin(f * PI) * 1.48 + twist * cos(a) + (q.y - y) * f,
        z + (q.z - z) * f + twist * sin(a),
        i % 7 === 0 ? 0.14 : 0.073,
        i % 2 ? mint : gold,
      );
    }
  }
}
