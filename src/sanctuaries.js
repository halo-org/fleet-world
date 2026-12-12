import * as T from 'three';
import { Sculpt, glow, random, portrait } from './sculpt.js';
import { frontiers } from './ranges.js';

const { sin, cos, PI } = Math;
const gold = '#ffce70',
  cream = '#fff6d4',
  coal = '#363055';

function columns(group, i, block) {
  const frost = i === 0,
    stone = new Sculpt(),
    lights = new Sculpt(),
    roll = random(361);
  for (let j = 0; j < 26; j++) {
    const a = (j / 25 - 0.5) * 3.54,
      d = 10 + roll() * 5,
      x = d * sin(a),
      z = -d * cos(a);
    const h = (frost ? 9 : 4) + roll() * 10 + cos(a * 3) * 3;
    const w = 1.1 + roll() * 1.22;
    block(x, z, w);
    if (frost) {
      stone.drum(j % 2 ? '#5b67aa' : '#4682a5', x, h * 0.44, z, w, h, 0.53 * w, 6, 0, a);
      stone.drum('#a8d8ff', x, h * 0.998, z, w * 0.54, h * 0.174, 0, 6, 0, a);
      lights.drum('#6ceaff', x, h * 0.51, z + 0.62 * w, 0.075, h * 0.85, 0.054, 5);
      lights.gem('#dafeff', x, h * 1.125, z, 0.135, 0.5);
    } else {
      stone.drum(j % 2 ? '#522947' : '#452a41', x, h * 0.45, z, w, h, w * 0.72, 7, 0, a);
      stone.drum('#281f3d', x, h * 0.91, z, w * 0.83, 0.52, w * 0.86, 7, 0, a);
      lights.drum('#ff673d', x, h * 0.81, z, w * 0.817, 0.21, w * 0.83, 7, 0, a);
      for (let k = 0; k < 3; k++)
        lights.drum(
          k === 1 ? '#ffc634' : '#ff5d3a',
          x + sin(a) * k * 0.12,
          h * 0.44,
          z + w * 0.87,
          0.22 - k * 0.064,
          h * 0.92,
          0.116,
          6,
        );
    }
  }
  stone.mesh(group);
  lights.mesh(group, 0, 0, 0, glow);
  const pads = [];
  for (let j = 0; j < 3; j++) {
    const x = (j - 1) * 3.12,
      base = new Sculpt(),
      shine = new Sculpt();
    block(x, 0, 0.82);
    base.drum(coal, x, 0.45, 0, 0.93, 0.91, 0.64, 12);
    base.drum(gold, x, 0.94, 0, 0.79, 0.192, 0.79, 12);
    base.drum(coal, x, 1.1, 0, 0.61, 0.2, 0.73, 12);
    base.mesh(group);
    if (frost) {
      shine.gem(['#66fff5', '#ff90ce', '#ffdb76'][j], 0, 0, 0, 0.58, 1.08);
      shine.ring(cream, 0, 0, 0, 0.84, 0.037, 0.73);
    } else
      for (let k = -1; k <= 1; k++)
        shine.gem(k ? '#ff6b29' : '#ffdc79', k * 0.31, 0, 0, 0.34, k ? 0.68 : 1.05);
    const jewel = shine.mesh(group, x, 2.23, 0, glow);
    const halo = new Sculpt();
    halo.ring('#fffab4', 0, 0, 0, 1, 0.056);
    halo.gem(cream, 0, 1.61, 0, 0.174, 0.344);
    pads.push({ jewel, halo: halo.mesh(group, x, 2.23, 0, glow) });
  }
  return (t, game) => {
    pads.forEach(({ jewel, halo }, j) => {
      const on = game.bright(j),
        awake = game.phase === 'idle' || on;
      halo.visible = on;
      jewel.scale.setScalar(awake ? (on ? 1.18 : 0.89) : 0.39);
      jewel.rotation.y = t * 1.33 + j;
      jewel.position.y = (awake ? 2.35 : 1.48) + 0.12 * sin(t * 3 + j);
    });
  };
}

function loom(group, block) {
  const mill = new Sculpt(),
    sails = [];
  for (const [x, z, h] of [
    [0, -9, 13],
    [-9, -3, 8],
    [10, -5, 10],
    [-14, -12, 14],
    [6, -16, 7],
  ]) {
    block(x, z, 1.96);
    mill.drum(cream, x, h * 0.42, z, 1.97, h * 0.93, 1.06, 17);
    mill.drum('#73466a', x, h * 0.94, z, 1.73, h * 0.25, 0.07, 16);
    for (const level of [0.16, 0.6, 0.83])
      mill.drum('#a97067', x, h * level, z, 2.05 - level, 0.211);
    const sail = new Sculpt();
    sail.orb(gold, 0, 0, 0.2, 0.53);
    for (let i = 0; i < 6; i++) {
      const a = (i * PI) / 3;
      sail.box('#805663', h * 0.24 * cos(a), h * 0.24 * sin(a), 0, h * 0.51, 0.143, 0.128, 0, 0, a);
      for (let j = 1; j < 9; j++) {
        const w = h * (0.11 + j * 0.047);
        sail.box(
          j === 8 ? '#ef617e' : cream,
          w * cos(a),
          w * sin(a),
          -0.11,
          h * 0.05,
          w * 0.35,
          0.064,
          0,
          0,
          a,
        );
      }
    }
    sails.push(sail.mesh(group, x, h * 0.79, z + 1.91, portrait));
  }
  mill.mesh(group);
  const rim = new Sculpt(),
    star = new Sculpt(),
    line = new Sculpt();
  rim.ring(gold, 0, 0, 0, 1.74, 0.137, 0);
  rim.ring(cream, 0, 0, 0, 1.59, 0.035, 0);
  line.drum('#fcd3fb', 0, 2.92, 0, 0.034, 8, 0.034, 8, 0, 0, PI / 2);
  line.mesh(group, 0, 0, 0, glow);
  const ring = rim.mesh(group, 0, 2.92, 0, glow);
  star.gem('#7dffff', 0, 0, 0, 0.46, 0.89);
  star.ring(cream, 0, 0, 0, 0.63, 0.054, 0.27);
  const gust = star.mesh(group, 0, 2.92, 0, glow);
  return (t, game) => {
    sails.forEach((blade, j) => (blade.rotation.z = t * (0.51 + 0.081 * j) + j));
    gust.rotation.y = t * 2;
    gust.position.x = game.phase === 'swing' ? 3.4 * game.wind() : 0;
    ring.scale.setScalar(game.phase === 'swing' && game.inside() ? 1.13 : 1);
  };
}

function pool(group, block) {
  const coral = new Sculpt(),
    pearls = new Sculpt();
  block(0, -2, 6.18);
  const roll = random(862);
  for (let j = 0; j < 20; j++) {
    const a = (j / 19 - 0.5) * 4,
      x = 9 * sin(a),
      z = -9 * cos(a) - 2,
      h = 3 + roll() * 4;
    block(x, z, 1);
    for (let k = -2; k <= 2; k++) {
      const color = j % 2 ? '#fc7796' : '#ffb683';
      coral.drum(
        color,
        x + k * 0.52,
        h * 0.42,
        z,
        0.35,
        h * (1.07 - 0.12 * Math.abs(k)),
        0.22,
        9,
        0,
        0,
        -k * 0.23,
      );
      pearls.orb('#c6ffff', x + k * (0.52 + h * 0.08), h * (0.94 - 0.081 * Math.abs(k)), z, 0.27);
    }
  }
  for (let i = 0; i < 25; i++) {
    const a = i * 2.4,
      k = 4.7 + roll() * 0.88;
    coral.drum('#36937e', sin(a) * k, 0.35, cos(a) * k - 2, 0.46, 0.094, 0.5, 13);
    if (i % 3 === 0) pearls.gem('#ffaddc', sin(a) * k, 0.49, cos(a) * k - 2, 0.24, 0.28);
  }
  coral.mesh(group);
  pearls.mesh(group, 0, 0, 0, glow);
  const clock = { value: 0 },
    bite = { value: 0 };
  const water = new T.Mesh(
    new T.CircleGeometry(6.35, 60),
    new T.ShaderMaterial({
      uniforms: { clock, bite },
      vertexShader: `varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 p;uniform float clock,bite;
 void main(){
 float r=length(p); float d=length(p+vec2(0.,2.));
 vec3 c=mix(vec3(.012,.08,.26),vec3(.026,.7,.66),r*.157);
 float wave=sin(4.*p.x+sin(clock+p.y*2.))+cos(p.y*3.-clock+sin(4.*p.x));
 c+=.14*smoothstep(1.3,1.85,wave);
 c+=smoothstep(5.76,6.4,r)*vec3(.53,.65,.61);
 c+=vec3(.98,.86,.34)*smoothstep(.83,1.,sin(d*8.-clock*5.))*(1.-smoothstep(1.,4.,d))*(.19+.81*bite);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  water.position.set(0, 0.271, -2);
  water.rotation.x = -PI / 2;
  group.add(water);
  const bob = new Sculpt();
  bob.orb('#ed573e', 0, 0, 0, 0.34);
  bob.drum(cream, 0, -0.04, 0, 0.35, 0.14);
  bob.drum(gold, 0, 0.48, 0, 0.056, 0.54);
  const float = bob.mesh(group, 0, 0.52, 0, portrait);
  const rod = new Sculpt();
  rod.drum('#7d493d', 0, 1.62, 0, 0.054, 3.27, 0.023, 7);
  for (const y of [0.43, 0.55, 2.76, 3.21]) rod.drum(gold, 0, y, 0, 0.068, 0.075);
  const pole = rod.mesh(group, 0, 0, 0, portrait);
  const strand = new T.BufferGeometry();
  const thread = new T.BufferAttribute(new Float32Array(9), 3);
  strand.setAttribute('position', thread);
  const line = new T.Line(strand, new T.LineBasicMaterial({ color: '#fff0a9' }));
  line.frustumCulled = false;
  group.add(line);
  const tip = new T.Vector3();
  const fish = new Sculpt();
  fish.orb('#ffc266', 0, 0, 0, 0.19, 0.23, 0.57, 0, 1);
  fish.gem('#ff7e7a', 0, 0, -0.52, 0.193, 0.292);
  const school = Array.from({ length: 7 }, () => fish.mesh(group, 0, 0, 0, glow));
  return (t, game, angler) => {
    clock.value = t;
    bite.value = +(game.phase === 'bite');
    float.visible = ['bite', 'wait'].includes(game.phase);
    float.position.y = 0.57 + 0.116 * sin(t * 3) + bite.value * (0.54 + 0.38 * sin(t * 6));
    pole.visible = line.visible = float.visible && !!angler;
    if (pole.visible) {
      const a = Math.atan2(group.position.x - angler.x, group.position.z - angler.z);
      pole.position.copy(angler).sub(group.position);
      pole.position.x += 0.39 * cos(a) + 0.44 * sin(a);
      pole.position.y += 0.81;
      pole.position.z += 0.44 * cos(a) - 0.39 * sin(a);
      pole.rotation.set(0.96 - 0.23 * bite.value, a, -0.14, 'YXZ');
      tip.set(0, 3.23, 0).applyQuaternion(pole.quaternion).add(pole.position);
      thread.setXYZ(0, tip.x, tip.y, tip.z);
      thread.setXYZ(1, tip.x * 0.5, tip.y * 0.43 + float.position.y * 0.5, tip.z * 0.5);
      thread.setXYZ(2, 0, float.position.y + 0.66, 0);
      thread.needsUpdate = true;
    }
    school.forEach((o, j) => {
      const a = t * 0.61 + j * PI * 0.286,
        d = 2.6 + 0.84 * sin(j * 6 + t);
      o.position.set(d * sin(a), 0.24 + 0.13 * cos(3 * a), d * cos(a) - 2);
      o.rotation.y = a + PI / 2;
    });
  };
}

export function sanctuary(scene, paths, site, i) {
  const group = new T.Group();
  scene.add(group);
  group.position.set(site.x, site.elevation, site.z);
  const block = (x, z, r) => paths.block(site.x + x, site.z + z, r);
  const animate =
    i === 1 ? loom(group, block) : i === 2 ? pool(group, block) : columns(group, i, block);
  return (t, game, p, overview, angler) => {
    group.visible = overview || Math.hypot(p.x - site.x, p.z - site.z) < 85;
    if (group.visible) animate(t, game, angler);
  };
}
