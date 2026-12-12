import * as T from 'three';
import { Sculpt, glow, portrait, dispose, random } from './sculpt.js';
import { blend } from './ranges.js';

const { sin, cos, PI } = Math;
export const pigment = { forge: '#ff8552', loom: '#f19fff', crystal: '#55fce5' };
const names = { forge: 'Sky koi', loom: 'Moonflower', crystal: 'Starburst' };
const ingredients = Object.keys(names);

export function plot(x, z, first) {
  return {
    x,
    z,
    tagHeight: 2.4,
    action: 'craft',
    parts: [first],
    cycle: 0,
    called: 0,
    launched: null,
    get needsParts() {
      return this.parts.length < 3;
    },
    get title() {
      return this.needsParts
        ? `Help grow · ${names[this.parts[0]]}`
        : `Start parade · ${names[this.parts[0]]}`;
    },
    add(kind, t, maker) {
      if (!this.needsParts || !pigment[kind]) return false;
      this.parts.push(kind);
      if (maker != null) this.maker = maker;
      if (!this.needsParts) this.ripe = t;
      return true;
    },
    touch(t) {
      if (this.launched != null) return;
      if (this.needsParts) {
        this.called = t + 10;
        this.add(ingredients[(this.cycle + this.parts.length) % 3], t);
      } else this.launched = t;
    },
    tick(t) {
      if (!this.needsParts && this.launched == null && t >= this.ripe + 7) this.launched = t;
      if (this.launched != null && t >= this.launched + 9) {
        this.cycle++;
        const next = ingredients.filter((k) => k !== this.parts[0]);
        this.parts = [next[(ingredients.indexOf(this.parts[2]) + this.cycle) % 2]];
        this.launched = null;
        this.maker = undefined;
        this.called = 0;
      }
    },
  };
}

function koi(group, colors, r) {
  const fish = new Sculpt(),
    fins = new Sculpt();
  fish.orb(colors[0], 0, 0, 0, 0.47, 0.49, 1.04, 0, 1);
  fish.orb('#fff2ca', 0, -0.19, 0.06, 0.43, 0.34, 0.91, 0, 1);
  for (const side of [-1, 1]) {
    fish.orb('#2a2142', side * 0.32, 0.15, 0.69, 0.113, 0.13, 0.113, 0, 1);
    fish.orb('#fffce2', side * 0.36, 0.202, 0.751, 0.048);
    for (let i = 0; i < 7; i++)
      fish.orb(
        colors[1],
        side * (0.44 - i * 0.008),
        0.21 * r(),
        0.28 - r() * 0.85,
        0.073,
        0.08 + r() * 0.1,
        0.13,
      );
    fins.orb(colors[2], side * 0.57, 0.03, -0.09, 0.52, 0.076, 0.255, side * 0.54, 1);
    fins.orb(colors[1], side * 0.19, 0, -1.14, 0.23, 0.175, 0.56, -side * 0.42, 1);
  }
  fish.orb(colors[2], 0, 0.43, -0.17, 0.081, 0.19, 0.48);
  const body = fish.mesh(group, 0, 0, 0, portrait),
    wings = fins.mesh(body, 0, 0, 0, portrait);
  return (t, u) => {
    const a = u * PI * 4,
      radius = sin(u * PI) * 4.6;
    body.position.set(radius * sin(a), sin(u * PI) * 2.6 + 0.31 * sin(t * 2), radius * cos(a));
    body.rotation.y = u ? PI * 0.5 + a : t * 0.79;
    body.rotation.z = 0.18 * sin(t * 3);
    wings.rotation.y = 0.32 * sin(t * 6);
  };
}

function flower(group, colors, r) {
  const stem = new Sculpt(),
    petals = new Sculpt(),
    pollen = new Sculpt();
  stem.drum('#52aa76', 0, -0.54, 0, 0.11, 1.24, 0.064, 9);
  for (const s of [-1, 1])
    stem.orb('#8ac946', s * 0.34, -0.76, 0.04, 0.46, 0.109, 0.24, s * 0.37, 1);
  const count = 7 + Math.floor(r() * 6);
  for (let i = 0; i < count; i++) {
    const a = (2 * PI * i) / count;
    petals.orb(colors[i % 2], 0.64 * sin(a), 0, 0.64 * cos(a), 0.243, 0.19, 0.59, a, 1);
    pollen.gem('#fffabe', 0.38 * sin(a), 0.22, 0.38 * cos(a), 0.066, 0.14);
  }
  petals.orb(colors[2], 0, 0.12, 0, 0.45, 0.31, 0.45, 0, 1);
  const stalk = stem.mesh(group, 0, 0, 0, portrait),
    crown = petals.mesh(group, 0, 0, 0, portrait);
  pollen.mesh(crown, 0, 0, 0, glow);
  return (t, u) => {
    const lift = 1.9 * sin(PI * u);
    stalk.scale.y = 1 + lift;
    stalk.position.y = lift;
    crown.position.y = lift;
    crown.rotation.set(0.73 + 0.14 * sin(t), t * (u ? 2.1 : 0.52), 0.14 * cos(t));
    crown.scale.setScalar(1 + lift * 0.31);
  };
}

function star(group, colors) {
  const sun = new Sculpt(),
    jewels = new Sculpt();
  sun.gem('#fff3a6', 0, 0, 0, 0.52, 0.87);
  for (let i = 0; i < 3; i++) {
    jewels.ring(colors[i], 0, 0, 0, 0.86 + i * 0.1, 0.032, 0.43 * i, 0, i * 1.047);
    jewels.orb(colors[i], sin(i * 2.1), 0, cos(i * 2.1), 0.157);
  }
  const halo = jewels.mesh(group, 0, 0, 0, glow),
    core = sun.mesh(group, 0, 0, 0, portrait);
  return (t, u) => {
    halo.rotation.set(t, t * 0.33, t * 0.42);
    core.rotation.y = -t;
    core.position.y = halo.position.y = 5 * blend(u, 0, 0.24);
    core.scale.setScalar(1 - blend(u, 0.19, 0.25));
    halo.scale.setScalar(1 - blend(u, 0.19, 0.32));
  };
}

function artwork(scene, site) {
  let version, model, animate;
  return (t, focus, hidden) => {
    const key = site.cycle * 4 + site.parts.length;
    const visible = !hidden && Math.hypot(site.x - focus.x, site.z - focus.z) < 33;
    if (model) model.visible = visible;
    if (!visible) return;
    if (key !== version) {
      if (model) dispose(model);
      version = key;
      model = new T.Group();
      scene.add(model);
      const colors = site.parts.map((k) => pigment[k]);
      const make = { forge: koi, loom: flower, crystal: star }[site.parts[0]];
      animate = make(
        model,
        [colors[0], colors[1] || '#ffe7a5', colors[2] || '#fffef9'],
        random(site.cycle * 2123 + 49),
      );
    }
    const u = site.launched == null ? 0 : t === 0 ? 0.18 : (t - site.launched) / 9;
    const scale = (0.34 + 0.27 * site.parts.length) * (1 - blend(u, 0.82, 1));
    model.scale.setScalar(scale);
    model.position.set(site.x, 0.39 + scale * 1.14, site.z);
    animate(t, u);
  };
}

export function gardens(scene, paths) {
  const plots = [
    plot(-2.61, -0.25, 'loom'),
    plot(2.58, -0.19, 'forge'),
    plot(-2.03, 4.76, 'crystal'),
  ];
  const pads = new Sculpt(),
    lights = new Sculpt();
  for (const [i, site] of plots.entries()) {
    site.filter = i;
    paths.block(site.x, site.z, 0.76);
    pads.drum('#424677', site.x, 0.16, site.z, 0.79, 0.32, 0.68, 18);
    pads.drum('#ffba49', site.x, 0.33, site.z, 0.71, 0.08, 0.76, 18);
    lights.ring('#fff2ac', site.x, 0.4, site.z, 0.61, 0.03);
  }
  pads.mesh(scene);
  lights.mesh(scene, 0, 0, 0, glow);
  const draw = plots.map((site) => artwork(scene, site));
  return {
    plots,
    draw(t, focus, hidden) {
      for (const paint of draw) paint(t, focus, hidden);
    },
  };
}
