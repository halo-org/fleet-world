import * as T from 'three';
import { Sculpt, random, glow } from './sculpt.js';
const wood = '#88472e',
  trim = '#543244',
  gold = '#ffbd53',
  cream = '#fff1c9',
  slate = '#52639a',
  mint = '#26bca9';
const tau = Math.PI * 2;
export const places = [
  { x: 0, z: -6, title: 'Summon', action: 'summon' },
  { x: -8.7, z: -6.4, title: 'Skyways', action: 'map' },
  { x: 8.8, z: -6.8, title: 'Guild Hall', action: 'roster' },
];

function ground(scene, r) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.translate(512, 512);
  g.scale(32, 32);
  g.fillStyle = '#80c963';
  g.fillRect(-16, -16, 32, 32);
  function oval(x, z, w, h, color) {
    g.beginPath();
    g.ellipse(x, z, w, h, 0, 0, tau);
    g.fillStyle = color;
    g.fill();
  }
  for (let i = 0; i < 1300; i++)
    oval(
      32 * r() - 16,
      32 * r() - 16,
      0.1 + r(),
      0.1 + r() * 0.6,
      r() < 0.5 ? '#d3ee4122' : '#158c7040',
    );
  for (const [color, width] of [
    ['#c8d456', 3.15],
    ['#e0ac64', 2.74],
    ['#ffda8d', 2.46],
  ]) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-15, 5);
    g.bezierCurveTo(-6, 5, -5, -6, -9, -7);
    g.moveTo(15, 5);
    g.bezierCurveTo(6, 5, 5, -6, 9, -7);
    g.moveTo(-7, -1);
    g.quadraticCurveTo(0, -3, 7, -1);
    g.moveTo(0, -6);
    g.bezierCurveTo(-1, 3, 4, 7, 0, 16);
    g.stroke();
    oval(0, 0, width * 1.46, width * 1.44, color);
  }
  for (let i = 0; i < 9500; i++)
    oval(
      32 * r() - 16,
      32 * r() - 16,
      r() * 0.128,
      r() * 0.069,
      r() < 0.5 ? '#ffffff44' : '#7740241c',
    );
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  const mesh = new T.Mesh(
    new T.CircleGeometry(16, 64),
    new T.MeshLambertMaterial({ map: texture }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return g;
}
function tower(s, lamp, x, z, mill) {
  const y = mill ? 4.6 : 3.4,
    tile = mill ? '#dc4942' : '#157e98';
  s.drum(cream, x, y / 2, z, 2, y, 1.55, 16);
  for (const h of [0.25, y - 0.4, y])
    s.drum(h < 1 ? slate : wood, x, h, z, 2.1 - h * 0.1, 0.28, 2.12 - h * 0.1, 16);
  for (let i = 0; i < 3; i++) {
    const radius = 2.45 - i * 0.71;
    s.drum(trim, x, y + 0.67 * i, z, radius, 0.13, radius * 1.02, 16);
    s.drum(tile, x, y + 0.5 + 0.67 * i, z, radius, 1, radius - 0.94, 16);
  }
  s.gem(gold, x, y + 2.57, z, 0.23, 0.49);
  s.box(trim, x, 1, z + 1.9, 1.44, 2, 0.27);
  s.orb(trim, x, 1.85, z + 1.92, 0.74, 0.72, 0.17, 0, 1);
  for (let i = -2; i <= 2; i++) s.box(wood, x + i * 0.23, 0.92, z + 2.05, 0.2, 1.84, 0.12);
  s.orb(gold, x + 0.36, 0.84, z + 2.18, 0.085);
  for (const dx of [-1, 1]) {
    s.box(wood, x + dx * 1.34, 1.39, z + 1.34, 0.81, 1.18, 0.19, 0, dx * 0.67);
    lamp.box('#ffdc76', x + dx * 1.41, 1.39, z + 1.45, 0.63, 0.93, 0.15, 0, dx * 0.67);
    s.box(trim, x + dx * 1.47, 1.4, z + 1.52, 0.72, 0.085, 0.08, 0, dx * 0.67);
  }
  if (!mill) {
    for (let i = -3; i <= 3; i++)
      s.box(i % 2 === 0 ? cream : mint, x + i * 0.42, 2.42, z + 2.22, 0.421, 0.2, 1.22, 0.4);
    s.box(trim, x + 1.32, y + 1, z - 0.41, 0.58, 2.43, 0.65);
    s.box(wood, x + 1.32, y + 2.13, z - 0.41, 0.74, 0.36, 0.76);
  }
}
function sails(scene) {
  const s = new Sculpt();
  for (let i = 0; i < 4; i++) {
    const a = (i * tau) / 4,
      u = Math.cos(a),
      v = Math.sin(a);
    s.box(wood, 1.46 * u, 1.46 * v, 0, 2.96, 0.14, 0.16, 0, 0, a);
    s.box(cream, 1.84 * u - 0.33 * v, 1.84 * v + 0.33 * u, 0, 1.98, 0.61, 0.09, 0, 0, a);
    for (let j = 1; j <= 3; j++)
      s.box(
        j === 3 ? '#eb5944' : gold,
        (0.8 + j * 0.55) * u - 0.33 * v,
        (0.8 + j * 0.55) * v + 0.33 * u,
        0.06,
        0.065,
        0.61,
        0.05,
        0,
        0,
        a,
      );
  }
  s.drum(wood, 0, 0, 0, 0.41, 0.46, 0.3, 12, Math.PI / 2);
  s.orb(gold, 0, 0, 0.29, 0.25);
  return s.mesh(scene, -8.7, 4.2, -4.05);
}
function gate(s, lamp, scene, portal) {
  for (let i = 0; i < 3; i++)
    s.drum([slate, '#98abcd', cream][i], 0, i * 0.14, -6, 2.25 - i * 0.21, 0.19);
  for (let i = 0; i < 16; i++) {
    const a = (i * tau) / 16;
    s.box(
      i % 2 ? '#7884bc' : '#aaafe3',
      1.55 * Math.cos(a),
      2.24 + 1.55 * Math.sin(a),
      -6,
      0.64,
      0.57,
      0.74,
      0,
      0,
      a,
    );
    lamp.gem('#fffba3', 1.52 * Math.cos(a), 2.24 + 1.52 * Math.sin(a), -5.61, 0.075, 0.128);
  }
  s.ring(gold, 0, 2.24, -5.68, 1.24, 0.105, 0);
  lamp.ring('#afffff', 0, 2.24, -5.62, 1.14, 0.05, 0);
  for (const dx of [-1.55, 1.55]) {
    s.drum(trim, dx, 0.84, -5.5, 0.38, 1.16, 0.26, 6);
    s.drum(gold, dx, 1.29, -5.5, 0.4, 0.25, 0.46, 6);
    lamp.gem('#63ffff', dx, 1.88, -5.5, 0.31, 0.62);
  }
  const gate = new T.Mesh(new T.CircleGeometry(1.25, 48), portal);
  gate.position.set(0, 2.24, -5.94);
  scene.add(gate);
  const crystal = new Sculpt();
  crystal.gem('#3acdf4', 0, 0, 0, 0.42, 0.72);
  crystal.ring(gold, 0, 0, 0, 0.52, 0.047, 0);
  return crystal.mesh(scene, 0, 4.5, -6);
}
export function island(scene, paths, portal, small) {
  const s = new Sculpt(),
    lamp = new Sculpt(),
    r = random(53);
  const g = ground(scene, r);
  const shadow = (x, z, w, h = w) => {
    g.beginPath();
    g.ellipse(x, z, w, h, 0, 0, tau);
    g.fillStyle = '#17484744';
    g.fill();
  };
  function tree(x, z, h, blossom) {
    s.drum(wood, x, h * 0.24, z, 0.32, h * 0.48, 0.14, 7);
    if (blossom) {
      for (let j = 0; j < 9; j++) {
        const a = j * 2.4,
          k = h * (0.12 + 0.2 * r());
        s.orb(
          ['#f87097', '#ff9caa', '#ffd1bf'][j % 3],
          x + k * Math.cos(a),
          h * 0.56 + h * r() * 0.33,
          z + k * Math.sin(a),
          h * 0.31,
          h * 0.28,
          h * 0.31,
          a,
          1,
        );
      }
    } else
      for (let j = 0; j < 3; j++)
        s.drum(
          ['#137b64', '#18966e', '#50b761'][j],
          x,
          h * (0.41 + j * 0.21),
          z,
          h * (0.31 - 0.056 * j),
          h * 0.47,
          0,
          8,
          0,
          j * 0.41,
        );
  }
  s.drum('#be7857', 0, -0.69, 0, 16.43, 1.32, 15.94, 64);
  s.drum('#7bb940', 0, -0.15, 0, 16.12, 0.29, 16, 64);
  for (let i = 0; i < 37; i++) {
    const a = i * 2.4,
      k = 30 + r() * 28,
      x = k * Math.cos(a),
      z = k * Math.sin(a),
      w = 1 + r() * 4;
    if (
      (Math.abs(x) < 17 && Math.abs(z) < 17) ||
      [
        [0, 40],
        [0, -40],
        [-40, 0],
        [40, 0],
      ].some(([u, v]) => Math.hypot(u - x, v - z) < 20)
    )
      continue;
    s.orb('#6293aa', x, -1, z, w, w * 1.25, w, a, 1);
    s.orb('#5fb67f', x, w * 0.76, z, w * 0.8, w * 0.42, w * 0.8, a, 1);
    tree(x, z, w, false);
  }
  for (let i = 0; i < 55; i++) {
    const a = i * 2.4,
      k = 14.6 + r(),
      x = k * Math.cos(a),
      z = k * Math.sin(a);
    if (Math.min(Math.abs(x), Math.abs(z)) < 3.4) continue;
    if (z < 7 && i % 2 === 0) {
      tree(x, z, 3 + r() * 4, i % 6 === 0);
      paths.block(x, z, 1.5);
      shadow(x, z, 2);
    } else s.orb('#8493a1', x, 0.05, z, 0.45 + r(), 0.3 + r() * 0.62, 1, a);
  }
  for (const [x, z, h, pink] of [
    [-12, 1, 6, true],
    [11.7, 0.6, 5, false],
    [-4, -10, 5, false],
    [4, -9.8, 7, true],
    [-5.3, -7.6, 3, false],
    [6, -8, 3, false],
    [-9, 8.7, 3, false],
    [9, 9, 3, false],
  ]) {
    tree(x, z, h, pink);
    paths.block(x, z, 1.17);
    shadow(x, z, 1.8);
  }
  for (const { x, z, action } of places) {
    paths.block(x, z, 2.54);
    shadow(x, z, 2.55);
    if (x) tower(s, lamp, x, z, action === 'map');
  }
  const rotor = sails(scene),
    stone = gate(s, lamp, scene, portal);
  for (const side of [-1, 1]) {
    for (const [x, z] of [
      [5.5, -4.1],
      [9.5, 3.5],
      [3.92, 8.8],
    ]) {
      const k = side * x;
      paths.block(k, z, 0.52);
      shadow(k, z, 0.45);
      s.drum(trim, k, 1.2, z, 0.106, 2.4, 0.083, 7);
      s.drum(wood, k, 0.32, z, 0.28, 0.64, 0.17, 7);
      s.box(wood, k - side * 0.38, 2.23, z, 1.19, 0.14, 0.17);
      s.box('#27709c', k - side * 0.5, 1.49, z, 0.69, 1.27, 0.09);
      s.gem(gold, k - side * 0.5, 1.59, z + 0.05, 0.17, 0.31);
      s.drum(gold, k, 2.42, z, 0.23, 0.17, 0.25, 6);
      lamp.drum('#ffdd70', k, 2.75, z, 0.24, 0.52, 0.3, 6);
      s.drum(trim, k, 3.12, z, 0.39, 0.32, 0, 6);
    }
    for (let i = 0; i < 7; i++) {
      const x = side * (4.6 + i * 1.22),
        z = 6.9 - i * 0.16;
      s.box(wood, x, 0.44, z, 0.16, 0.88, 0.18);
      s.box(cream, x, 0.89, z, 0.19, 0.12, 0.2);
      if (i < 6) s.box('#b36740', x + side * 0.61, 0.55, z - 0.08, 1.3, 0.21, 0.1, 0, 0.13 * side);
      paths.block(x, z, 0.76);
    }
  }
  for (let i = 0; i < 28; i++) {
    const a = (i * tau) / 28;
    s.box('#f7e2b5', 3.57 * Math.cos(a), 0.021, 3.57 * Math.sin(a), 0.33, 0.036, 0.74, 0, -a);
  }
  for (let i = 0; i < (small ? 740 : 1300); i++) {
    const x = r() * 31 - 15.5,
      z = r() * 31 - 15.5;
    if (x * x + z * z > 237 || Math.min(Math.abs(x), Math.abs(z)) < 1.65) continue;
    if (g.getImageData(Math.floor(x * 32 + 512), Math.floor(z * 32 + 512), 1, 1).data[0] > 185) {
      if (i % 5 === 0) s.orb('#efbe80', x, 0.008, z, 0.13, 0.025, 0.08);
      continue;
    }
    if (i % 9 === 0 && Math.hypot(x, z) > 7) {
      const k = 0.3 + r() * 0.54;
      s.orb(i % 2 ? '#56ae44' : '#289160', x, k * 0.29, z, k, k * 0.84, k, i, 1);
      shadow(x, z, k);
    } else if (i % 4 === 0) {
      s.drum('#398B50', x, 0.14, z, 0.033, 0.28, 0.02, 4);
      s.orb(['#ff7450', '#fffde1', '#fff16c'][i % 3], x, 0.29, z, 0.132, 0.12, 0.132, i);
    } else
      for (let j = -1; j <= 1; j++)
        s.drum(
          j ? '#5ca93e' : '#bfe349',
          x + j * 0.077,
          0.11,
          z,
          0.07,
          0.14 + r() * 0.29,
          0,
          3,
          0,
          0,
          -j * 0.45,
        );
  }
  rotor.castShadow = false;
  stone.castShadow = false;
  const land = s.mesh(scene);
  lamp.mesh(scene, 0, 0, 0, glow);
  land.castShadow = true;
  return (t) => {
    rotor.rotation.z = -t * 0.32;
    stone.rotation.y = t;
    stone.position.y = 4.58 + 0.16 * Math.sin(t * 2);
  };
}
