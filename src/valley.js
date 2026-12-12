import * as T from 'three';
import { grove } from './grove.js';
import { Sculpt, random } from './sculpt.js';

const { sin, cos, hypot, abs, min, max } = Math;
import { blend, ridge, radius } from './ranges.js';
import { highlands, tint } from './highlands.js';
function clearing(x, z) {
  const a = abs(x),
    b = abs(z);
  return min(
    hypot(x - grove.x, z - grove.z) - 7,
    hypot(a, b) - 15,
    hypot(a - 40, b) - 13,
    hypot(a, b - 40) - 13,
  );
}
function channel(x, z) {
  return abs(hypot(x, z) - 20.9 - 1.65 * sin(x * 0.24) * sin(z * 0.27));
}
// Keep the work floors level. Beyond them the paths open out into rolling meadows.
export function height(x, z) {
  const f = blend(max(abs(x), abs(z)), 53, 60);
  if (f === 1) return ridge(x, z);
  return innerHeight(x, z) * (1 - f) + (f ? ridge(x, z) * f : 0);
}
function innerHeight(x, z) {
  const d = clearing(x, z);
  if (d <= 0) return 0;
  const trail = min(abs(x), abs(z));
  if (trail < 1.8 && hypot(x, z) < 28) return 0;
  const creek = channel(x, z);
  return (
    blend(d, 0, 6) *
      blend(trail, 1.7, 7) *
      (0.72 +
        0.69 * cos(x * 0.15 + z * 0.14) +
        1.24 * sin(x * 0.11) * cos(z * 0.16) +
        0.27 * sin(0.46 * x + z * 0.12)) *
      (1 - blend(creek, 6, 2)) -
    0.56 * blend(creek, 3, 1.3)
  );
}
export function groundHit(ray, point) {
  for (let d = 0.5; d <= 105; d += 0.5) {
    ray.at(d, point);
    if (point.y > height(point.x, point.z)) continue;
    let near = d - 0.5,
      far = d;
    for (let i = 0; i < 5; i++) {
      const mid = (near + far) / 2;
      ray.at(mid, point);
      if (point.y > height(point.x, point.z)) near = mid;
      else far = mid;
    }
    return true;
  }
  return false;
}
export function valley(scene, paths, small) {
  const r = random(6214),
    patches = [];
  const meadow = new T.MeshLambertMaterial({ vertexColors: true });
  const color = new T.Color(),
    clover = new T.Color('#98cc66'),
    pine = new T.Color('#35966d'),
    violet = new T.Color('#9380c2'),
    amber = new T.Color('#e9ab4d'),
    sand = new T.Color('#f1cd86'),
    spring = new T.Color('#d48fa5');
  const time = { value: 0 },
    night = { value: 0 };
  const grass = new T.ShaderMaterial({
    uniforms: { time, night },
    side: T.DoubleSide,
    vertexShader: `uniform float time;attribute float sway;attribute vec3 tint;varying vec3 c;void main(){
 vec3 p=position;float wind=sin(time*1.7+p.x*.53+p.z*.7);p.x+=sway*wind*.38;
 c=tint*(.56+.54*sway+wind*.065);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,
    fragmentShader: `uniform float night;varying vec3 c;void main(){gl_FragColor=vec4(c*mix(vec3(1.),vec3(.12,.19,.48),night),1.);
 #include <colorspace_fragment>
 }`,
  });
  function patch(x0, z0) {
    const g = new T.PlaneGeometry(24, 24, 24, 24);
    g.rotateX(-Math.PI / 2);
    g.translate(x0, 0, z0);
    const attr = g.attributes.position,
      colors = [];
    for (let i = 0; i < attr.count; i++) {
      const x = attr.getX(i),
        z = attr.getZ(i),
        trail = min(abs(x), abs(z)),
        river = channel(x, z);
      let y = height(x, z) - 0.039 - (trail < 2 && river < 5 && river > 0 ? 0.65 : 0);
      if (abs(x) === 60 && z % 2) y = (height(x, z - 1) + height(x, z + 1)) / 2 - 0.065;
      if (abs(z) === 60 && x % 2) y = (height(x - 1, z) + height(x + 1, z)) / 2 - 0.065;
      attr.setY(i, y);
      const n = 0.42 + 0.16 * sin(x * 0.26) * sin(z * 0.39) + 0.09 * sin(x + z) + 0.14 * r();
      color
        .copy(pine)
        .lerp(clover, n)
        .lerp(violet, blend(-z, 24, 49) * 0.72)
        .lerp(amber, blend(-x, 21, 49) * 0.82);
      color.lerp(
        sand,
        max(
          blend(trail, 3.4, 0.9),
          blend(river, 3.8, 1.3),
          0.65 * blend(abs(hypot(x, z) - 37 + sin(z * 0.36)), 2.8, 0.7),
        ),
      );
      color.lerp(spring, blend(hypot(x - grove.x, z - grove.z), 8, 3) * 0.72);
      if (max(abs(x), abs(z)) > 53)
        color.lerp(tint(new T.Color(), x, y, z), blend(max(abs(x), abs(z)), 53, 60));
      colors.push(color.r, color.g, color.b);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    const mesh = new T.Mesh(g, meadow);
    mesh.receiveShadow = true;
    scene.add(mesh);
    const s = new Sculpt(),
      positions = [],
      tints = [],
      sways = [];
    for (let i = 0; i < (small ? 170 : 310); i++) {
      const x = x0 + r() * 24 - 12,
        z = z0 + r() * 24 - 12,
        y = height(x, z),
        d = clearing(x, z);
      if (
        hypot(x, z) < 15 ||
        hypot(x - grove.x, z - grove.z) < 7.1 ||
        channel(x, z) < 2.6 ||
        min(abs(x), abs(z)) < 2.8
      )
        continue;
      if (d < 1.8 && i < 20) continue;
      if (i < 10) {
        const h = 2.8 + r() * 5;
        paths.block(x, z, 0.83);
        s.drum('#724436', x, y + h * 0.26 - 0.25, z, 0.32, h * 0.63, 0.15, 7);
        if (z < -14 || x < -20) {
          for (let j = 0; j < 3; j++)
            s.bough(
              ['#145d60', '#167b68', '#48a16a'][j],
              x,
              y + h * (0.43 + j * 0.19),
              z,
              h * (0.3 - 0.053 * j),
              h * 0.45,
              j * 0.61,
            );
        } else {
          const leaves =
            x > 12 ? ['#ea7546', '#ffb647', '#ffd060'] : ['#357d59', '#58a54a', '#97c947'];
          for (let j = 0; j < 4; j++)
            s.orb(
              leaves[min(j, 2)],
              x + sin(j * 2.2) * h * 0.21,
              y + h * (0.64 + j * 0.06),
              z + cos(j * 2.2) * h * 0.21,
              h * 0.35,
              h * 0.27,
              h * 0.32,
              j,
            );
        }
        s.orb('#357052', x, y - 0.05, z, h * 0.46, 0.14, h * 0.36);
      } else if (i < 20) {
        const k = r() * 0.79 + 0.21;
        s.orb('#778982', x, y, z, k, k * 0.82, k * 0.69, i);
      } else {
        const flower = i % 7 === 0;
        for (let j = -1; j < 2; j++) {
          const k = 0.29 + r() * 0.38,
            a = i * 2.4 + j * 0.8,
            w = k * 0.22,
            u = w * sin(a),
            v = w * cos(a);
          positions.push(
            x - u,
            y - 0.09,
            z - v,
            x + u,
            y - 0.09,
            z + v,
            x + j * k * 0.45,
            y + k,
            z + 0.11,
          );
          color.set(flower ? (i % 2 ? '#ffe585' : '#ffb4c7') : i % 3 ? '#97d457' : '#67ad56');
          for (let l = 0; l < 3; l++) tints.push(color.r, color.g, color.b);
          sways.push(0, 0, k);
        }
      }
    }
    const trees = s.mesh(scene),
      tuft = new T.BufferGeometry();
    tuft.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    tuft.setAttribute('sway', new T.Float32BufferAttribute(sways, 1));
    tuft.setAttribute('tint', new T.Float32BufferAttribute(tints, 3));
    const blades = new T.Mesh(tuft, grass);
    scene.add(blades);
    patches.push({ x: x0, z: z0, trees, blades });
  }
  for (let x = -48; x <= 48; x += 24) for (let z = -48; z <= 48; z += 24) patch(x, z);
  const outer = highlands(scene, paths, height, small);
  const peaks = new Sculpt();
  for (let j = 0; j < 78; j++) {
    const a = 2.4 * j,
      k = radius + 26 + r() * 28,
      x = k * sin(a),
      z = k * cos(a),
      h = 14 + r() * 32,
      w = 14 + r() * 14;
    peaks.drum('#608da1', x, h * 0.44 - 2, z, w, h, 1.3, 9, 0, a);
    peaks.drum('#e3fcff', x, h * 0.79 - 2, z, w * 0.306 + 1.2, h * 0.33, 1.35, 9, 0, a);
    peaks.orb('#397e74', x * 0.94, 0, z * 0.94, w * 0.85, h * 0.33, w * 0.85, 0, 1);
  }
  const ridges = peaks.mesh(scene);
  ridges.castShadow = false;
  return (t, p, dark, map) => {
    outer(p, map);
    time.value = t;
    night.value = +dark;
    for (const o of patches) {
      const d = hypot(p.x - o.x, p.z - o.z);
      o.trees.visible = map || d < (small ? 39 : 56);
      o.blades.visible = !map && d < 31;
    }
  };
}
