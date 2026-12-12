import * as T from 'three';
import { Sculpt, hash, glow, clay, portrait } from './sculpt.js';
const gold = '#ffcb50',
  coal = '#292440',
  ivory = '#ffefca',
  leather = '#633944';
const coats = [
  '#6854da',
  '#12aaad',
  '#de506d',
  '#408fed',
  '#ffa032',
  '#9a55bb',
  '#47996d',
  '#ee7228',
];
const skins = ['#ffcc95', '#995642', '#d98e5b', '#ffe0b6', '#aa6945'];
const hair = ['#663843', '#283052', '#fff8cf', '#bf5131', '#774cb0'];
export function traveler(id, role, child) {
  const player = !id,
    seed = hash(id + role),
    coat = player ? '#1b668e' : coats[seed % 8],
    accent = player ? '#fc4336' : gold;
  const skin = skins[(seed >>> 5) % skins.length],
    locks = hair[(seed >>> 11) % hair.length],
    hat = player ? 0 : 1 + (seed % 7);
  const root = new T.Group(),
    body = new Sculpt(true),
    boots = [],
    arms = [];
  body.drum(coat, 0, 0.615, 0, 0.394, 0.61, 0.242, 10);
  body.drum(accent, 0, 0.344, 0, 0.4, 0.07, 0.387, 10);
  body.drum(leather, 0, 0.58, 0, 0.35, 0.092, 0.325, 10);
  body.box(gold, 0, 0.585, 0.344, 0.13, 0.12, 0.04);
  body.box(leather, 0, 0.71, -0.325, 0.55, 0.49, 0.26);
  body.box('#c76a30', 0, 0.86, -0.385, 0.59, 0.19, 0.25);
  body.drum(accent, 0, 0.928, 0, 0.44, 0.182, 0.395);
  body.box(accent, -0.22, 0.81, -0.53, 0.24, 0.155, 0.78, -0.33, 0.27);
  body.gem(ivory, 0, 0.916, 0.42, 0.083, 0.117);
  body.orb(locks, 0, 1.36, -0.055, 0.59, 0.57, 0.56, 0, 1);
  body.orb(skin, 0, 1.32, 0.134, 0.526, 0.481, 0.47, 0, 2);
  for (const side of [-1, 1]) {
    body.orb(locks, 0.461 * side, 1.43, 0.233, 0.095, 0.224, 0.163, 0, 1);
    body.orb(coal, side * 0.185, 1.35, 0.569, 0.051, 0.099, 0.039, 0, 1);
    body.orb('#ffffff', side * 0.185 + 0.012, 1.394, 0.602, 0.021);
    body.orb('#f58376', 0.315 * side, 1.238, 0.494, 0.068, 0.037, 0.051);
    const foot = new Sculpt();
    foot.drum(coal, 0, -0.04, 0, 0.108, 0.31, 0.122, 8);
    foot.orb(leather, 0, -0.226, 0.045, 0.15, 0.142, 0.194, 0, 1);
    boots.push(foot.mesh(root, side * 0.175, 0.357, 0));
    const arm = new Sculpt();
    arm.drum(coat, 0, -0.131, 0, 0.133, 0.34, 0.118, 8);
    arm.drum(accent, 0, -0.254, 0, 0.147, 0.075, 0.15, 8);
    arm.orb(skin, 0, -0.379, 0, 0.127, 0.142, 0.124, 0, 1);
    if (side === 1 && [1, 4, 6].includes(hat)) {
      arm.drum(leather, 0.105, -0.11, 0.15, 0.039, 1.34, 0.039, 6);
      arm.drum(gold, 0.105, 0.55, 0.15, 0.079, 0.13, 0.143, 6);
      arm.gem('#60fafa', 0.105, 0.72, 0.15, 0.15, 0.24);
    }
    arms.push(arm.mesh(root, side * 0.391, 0.827, 0));
  }
  body.orb(locks, -0.135, 1.7, 0.39, 0.247, 0.117, 0.159, 0.31, 1);
  if (!hat || hat === 1 || hat === 4) {
    // courier, mage, gardener
    const brim = hat === 4 ? '#ffbb4d' : coat;
    body.drum(brim, 0, 1.759, 0.045, hat ? 0.799 : 0.63, 0.097, 0.587, 14);
    body.drum(brim, 0, 1.94, 0, 0.54, hat === 1 ? 0.58 : 0.371, hat === 1 ? 0.24 : 0.297);
    body.drum(accent, 0, 1.858, 0, 0.546, 0.134, 0.486);
    if (hat === 1) body.drum(coat, -0.14, 2.32, 0, 0.28, 0.42, 0, 9, 0, 0, 0.65);
    else body.box(ivory, -0.457, 2.062, 0.044, 0.117, 0.537, 0.073, 0, 0, 0.523);
    body.gem(gold, 0, 1.871, 0.54, 0.103, 0.152);
  } else if (hat === 2 || hat === 5) {
    // fox or rabbit
    body.orb(coat, 0, 1.639, -0.11, 0.62, 0.43, 0.57, 0, 1);
    for (const side of [-1, 1]) {
      const h = hat === 5 ? 0.68 : 0.394;
      body.drum(coat, side * 0.374, 1.992, 0, 0.257, h, 0.047, 5, 0, 0, -side * 0.24);
      body.gem(ivory, side * 0.364, 1.983, 0.157, 0.115, h * 0.43);
    }
  } else if (hat === 3) {
    body.drum(coat, 0, 1.77, 0, 0.606, 0.171, 0.586);
    body.orb(coat, 0, 1.88, 0, 0.543, 0.323, 0.543, 0, 1);
    for (const x of [-0.23, 0.23]) {
      body.drum(leather, x, 1.81, 0.527, 0.197, 0.119, 0.18, 12, Math.PI / 2);
      body.drum('#63dce9', x, 1.81, 0.605, 0.135, 0.05, 0.14, 12, Math.PI / 2);
    }
  } else if (hat === 6) {
    body.orb('#eb484a', 0, 1.89, 0, 0.747, 0.423, 0.735, 0, 1);
    for (let i = 0; i < 7; i++)
      body.orb(ivory, 0.55 * Math.sin(i), 2.094, 0.55 * Math.cos(i), 0.136, 0.104, 0.134);
  } else {
    body.drum(gold, 0, 1.83, 0, 0.494, 0.22, 0.54, 10);
    for (let j = 0; j < 6; j++)
      body.gem(gold, 0.49 * Math.sin(j * 1.047), 1.96, 0.49 * Math.cos(j * 1.047), 0.144, 0.297);
  }
  const trunk = body.mesh(root);
  const cargo = new Sculpt(true);
  cargo.box(child ? '#167e95' : '#bc6440', 0, 0, 0, 0.78, 0.59, 0.51);
  cargo.box(gold, 0, 0, 0, 0.107, 0.62, 0.55);
  cargo.box(ivory, 0, 0.05, 0.28, 0.41, 0.21, 0.03);
  cargo.gem(accent, 0, 0.06, 0.31, 0.095);
  const parcel = cargo.mesh(root, 0, 0.74, 0.63);
  const mallet = new Sculpt();
  mallet.drum(leather, 0, -0.43, 0.14, 0.046, 0.8, 0.046, 6);
  mallet.box(coal, 0, -0.86, 0.15, 0.41, 0.23, 0.29);
  mallet.box(gold, 0, -0.86, 0.15, 0.1, 0.256, 0.311);
  const hammer = mallet.mesh(arms[1]);
  const figure = new T.Group();
  figure.add(...root.children);
  root.add(figure);
  const blanket = new Sculpt();
  blanket.orb('#9778ce', 0, 0.78, 0.44, 0.85, 0.55, 0.96, 0, 1);
  blanket.box('#faf2e7', 0, 1.1, -0.03, 1.48, 0.19, 0.22);
  blanket.gem(gold, 0, 1.32, 0.51, 0.146, 0.085);
  const cover = blanket.mesh(root);
  cover.visible = cover.castShadow = false;
  root.traverse((obj) => {
    obj.castShadow = false;
    if (obj.material === clay) obj.material = portrait;
  });
  const scale = child ? 0.64 : 1;
  root.scale.setScalar(scale);
  const shadow = new T.Mesh(new T.PlaneGeometry(1.89, 1.89), shade);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.045;
  root.add(shadow);
  if (player) {
    const marker = new Sculpt();
    marker.ring('#fff8bb', 0, 0.051, 0, 0.686, 0.034);
    marker.mesh(root, 0, 0, 0, glow);
  }
  let drum, flag, letter;
  function costume(role, beat) {
    if (role === 'drum' && !drum) {
      const shell = new Sculpt();
      shell.drum('#cb3557', 0, 0, 0, 0.46, 0.47, 0.46, 15);
      for (const y of [-0.22, 0.22]) shell.drum(gold, 0, y, 0, 0.49, 0.07, 0.49, 15);
      shell.drum(ivory, 0, 0.26, 0, 0.433, 0.035, 0.433, 15);
      for (let i = 0; i < 12; i++)
        shell.drum(
          gold,
          0.46 * Math.sin((i * Math.PI) / 6),
          0,
          0.46 * Math.cos((i * Math.PI) / 6),
          0.024,
          0.42,
          0.024,
          4,
        );
      drum = shell.mesh(figure, 0, 0.71, 0.74, portrait);
    }
    if (role === 'flag' && !flag) {
      const pennant = new Sculpt();
      pennant.drum(gold, 0, 0.53, 0, 0.045, 2.96, 0.045, 7);
      pennant.gem('#ffe179', 0, 2.18, 0, 0.16, 0.26);
      for (let i = 0; i < 9; i++)
        pennant.box(
          i === 0 || i === 8 ? gold : i % 2 ? '#fd6687' : '#d3345f',
          0.07 + i * 0.133,
          1.55,
          0.11 * Math.sin(i * 0.83),
          0.158,
          0.86 - i * 0.085,
          0.072,
        );
      flag = pennant.mesh(figure, 0.52, 1.07, 0.33, portrait);
    }
    if (drum) drum.visible = role === 'drum';
    if (flag) {
      flag.visible = role === 'flag';
      flag.rotation.z = -0.43 + 0.39 * Math.sin(beat * 5);
      flag.rotation.y = 0.53 * Math.sin(beat * 3);
    }
  }
  return {
    root,
    pose(t, move, state, action, beat = 0, cargo, role) {
      if (action === 'news' && !letter) {
        const envelope = new Sculpt(true);
        envelope.box('#fff8d1', 0, 0, 0, 0.95, 0.59, 0.105);
        for (const s of [-1, 1])
          envelope.box('#eba653', s * 0.206, 0.113, 0.057, 0.49, 0.042, 0.045, 0, 0, s * 0.53);
        envelope.gem('#ea3f48', 0, 0, 0.109, 0.123);
        letter = envelope.mesh(figure, 0, 0, 0.67, glow);
      }
      if (letter) {
        letter.visible = action === 'news';
        letter.position.y = 1.03 + 0.12 * Math.sin(beat * 3);
      }
      costume(role, beat);
      const rush = action === 'run',
        strike = action === 'forge',
        scribble = action === 'loom';
      parcel.visible = !role && rush && !!(cargo || (state === 'busy' && child));
      hammer.visible = strike;
      const walk = Math.sin(t * (rush ? 17 : 12)) * move,
        work = state === 'busy',
        sleep = action === 'sleep';
      cover.visible = sleep;
      figure.rotation.set(sleep ? -1.43 : 0, 0, 0);
      figure.position.set(0, sleep ? 0.91 + Math.sin(t * 2) * 0.03 : 0, sleep ? 0.88 : 0);
      const lift = Math.abs(walk) * 0.082 + Math.sin(t * 3) * 0.024;
      trunk.position.y = lift + (rush ? 0.086 * Math.abs(walk) : 0);
      parcel.position.y = 0.79 + lift;
      trunk.rotation.x = rush
        ? 0.13
        : strike
          ? 0.16 + 0.15 * Math.sin(t * 10)
          : scribble
            ? 0.21
            : 0;
      trunk.rotation.z = sleep ? 0.16 : 0.035 * walk;
      for (let i = 0; i < 2; i++) {
        const dir = i === 0 ? -1 : 1;
        boots[i].rotation.x = dir * walk * 0.76;
        arms[i].position.y = 0.827 + lift;
        arms[i].rotation.z = dir * (action === 'ride' ? 1.32 : 0.17);
        arms[i].rotation.x = parcel.visible
          ? -1.27
          : strike && i === 1
            ? -1.75 + 0.96 * Math.sin(t * 10)
            : scribble
              ? -1.55 - 0.17 * Math.sin(t * 15 + dir)
              : move
                ? -dir * walk * 0.66
                : work
                  ? -0.93 + 0.55 * Math.sin(t * 6 + i * 3)
                  : state === 'stalled'
                    ? -2.47
                    : Math.sin(t * 2) * 0.12;
      }
      const sway = Math.sin(beat * 5.1);
      if (role === 'drum') {
        arms[0].rotation.x = -1.98 + 0.53 * Math.sin(beat * 10);
        arms[1].rotation.x = -1.98 - 0.53 * Math.sin(beat * 10);
        trunk.rotation.z = 0.15 * sway;
      } else if (role === 'flag') {
        arms[1].rotation.x = -1.85 + 0.29 * sway;
        arms[1].rotation.z = 0.33;
        figure.position.y = 0.16 * Math.abs(sway);
      } else if (action === 'dance') {
        figure.position.y = 0.36 * Math.abs(sway);
        figure.rotation.z = 0.29 * sway;
        figure.rotation.y = 2 * Math.PI * T.MathUtils.smoothstep(beat % 2.6, 1.54, 2.55);
        arms[0].rotation.z = -1.4 - 0.72 * sway;
        arms[1].rotation.z = 1.4 - 0.72 * sway;
        boots[0].rotation.x = -sway;
        boots[1].rotation.x = sway;
      } else if (action === 'tumble') {
        const u = (beat % 1.22) / 1.22;
        figure.position.y = 1.45 * Math.sin(u * Math.PI) + 1 - Math.cos(u * 2 * Math.PI);
        figure.rotation.z = u * 2 * Math.PI;
        figure.position.x = Math.sin(u * 2 * Math.PI);
        arms[0].rotation.z = -1.37;
        arms[1].rotation.z = 1.37;
      } else if (action === 'float') {
        figure.position.y = 0.82 + 0.27 * Math.sin(beat * 3);
        boots[0].rotation.x = boots[1].rotation.x = -1.32;
        arms[0].rotation.z = -1.25;
        arms[1].rotation.z = 1.25;
        figure.rotation.y = 0.53 * sway;
      } else if (action === 'juggle' || action === 'catch') {
        const toss = Math.sin(beat * (action === 'catch' ? 8 : 9.93));
        arms[0].rotation.x = -1.46 + 0.83 * toss;
        arms[1].rotation.x = -1.46 - 0.83 * toss;
        trunk.rotation.x = -0.22;
      } else if (action === 'wave' || action === 'alert') {
        arms[1].rotation.z = 2.67 + 0.44 * Math.sin(t * 8);
        arms[1].rotation.x = 0;
      } else if (['weave', 'deliver', 'relay', 'news'].includes(action)) {
        arms[0].rotation.x = arms[1].rotation.x = -1.78 + 0.42 * Math.cos(t * 5.3);
        figure.rotation.x = 0.12 * Math.sin(t * 5.3);
      }
    },
  };
}
const shade = new T.ShaderMaterial({
  vertexShader: `varying vec2 p;void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `varying vec2 p;void main(){gl_FragColor=vec4(.10,.055,.16,.42*(1.-smoothstep(.14,.495,length(p))));}`,
  transparent: true,
  depthWrite: false,
});
