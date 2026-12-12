import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Preserve the surface normals and indices of each part when baking a model.
const shapes = new Map();
function shape(key, build) {
  if (!shapes.has(key)) shapes.set(key, build());
  return shapes.get(key);
}
export const clay = new T.MeshPhongMaterial({
  vertexColors: true,
  shininess: 16,
  specular: 0x191819,
});
export const portrait = clay.clone();
// A soft cutaway keeps the traveler's line of sight clear even beneath a canopy.
export const sightPoint = { value: new T.Vector3() };
clay.onBeforeCompile = (shader) => {
  shader.uniforms.sightPoint = sightPoint;
  shader.fragmentShader =
    'uniform vec3 sightPoint;\n' +
    shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>',
      `#include <clipping_planes_fragment>
 if(vViewPosition.z<sightPoint.z-1.1){
   vec2 delta=vViewPosition.xy*sightPoint.z/vViewPosition.z-sightPoint.xy;
   float fade=smoothstep(1.88,3.65,length(delta));
   float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))));
   if(fade<grain)discard;
 }`,
    );
};
portrait.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `float edge=1.-max(0.,dot(normal,normalize(vViewPosition)));
 outgoingLight+=vec3(.24,.20,.10)*edge*edge*edge;
 #include <opaque_fragment>`,
  );
};
export const glow = new T.MeshBasicMaterial({ vertexColors: true });
const v = new T.Vector3(),
  matrix = new T.Matrix4(),
  normal = new T.Matrix3(),
  rot = new T.Quaternion(),
  angle = new T.Euler(),
  size = new T.Vector3(),
  tint = new T.Color();
export class Sculpt {
  positions = [];
  colors = [];
  normals = [];
  indices = [];
  constructor(fine = false) {
    this.fine = fine;
  }
  add(geo, c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    matrix.compose(v.set(x, y, z), rot.setFromEuler(angle.set(rx, ry, rz)), size.set(w, h, d));
    normal.getNormalMatrix(matrix);
    const attr = geo.attributes.position,
      base = this.positions.length / 3;
    tint.set(c);
    for (let i = 0; i < attr.count; i++) {
      v.fromBufferAttribute(attr, i).applyMatrix4(matrix);
      this.positions.push(v.x, v.y, v.z);
      v.fromBufferAttribute(geo.attributes.normal, i).applyNormalMatrix(normal);
      this.normals.push(v.x, v.y, v.z);
      this.colors.push(tint.r, tint.g, tint.b);
    }
    if (geo.index) {
      for (const i of geo.index.array) this.indices.push(i + base);
    } else for (let i = 0; i < attr.count; i++) this.indices.push(i + base);
  }
  box(...args) {
    this.add(
      this.fine
        ? shape('soft', () => new RoundedBoxGeometry(1, 1, 1, 1, 0.16))
        : shape('box', () => new T.BoxGeometry()),
      ...args,
    );
  }
  orb(c, x, y, z, w, h = w, d = w, ry = 0, detail = 0) {
    const n = this.fine
      ? w > 0.41
        ? 16
        : w > 0.09
          ? 9
          : 7
      : Math.abs(w) < 0.2
        ? 5
        : detail
          ? 10
          : 7;
    this.add(
      shape('orb' + n, () => new T.SphereGeometry(1, n, Math.ceil(0.68 * n))),
      c,
      x,
      y,
      z,
      w,
      h,
      d,
      0,
      ry,
    );
  }
  bough(c, x, y, z, r, h, angle) {
    const foliage = shape('pine', () => {
      const geo = new T.LatheGeometry(
        [
          [0, -0.28],
          [0.78, -0.39],
          [1, -0.43],
          [0.76, -0.14],
          [0.51, 0.23],
          [0.18, 0.5],
          [0, 0.65],
        ].map(([u, v]) => new T.Vector2(u, v)),
        14,
      );
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const s = Math.floor(i / 7) % 2 === 0 ? 1 : 0.84;
        p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s);
      }
      geo.computeVertexNormals();
      return geo;
    });
    this.add(foliage, c, x, y, z, r, h, r, 0, angle);
  }
  gem(c, x, y, z, w, h = w) {
    this.add(
      shape('gem', () => new T.OctahedronGeometry(1)),
      c,
      x,
      y,
      z,
      w,
      h,
      w,
    );
  }
  drum(c, x, y, z, r, h, top = r, n = 12, rx = 0, ry = 0, rz = 0) {
    const ratio = top / r;
    if (this.fine) n = Math.max(14, n);
    else if (n >= 10 && n < 24) n = 18;
    this.add(
      shape(`drum${n}/${ratio}`, () => new T.CylinderGeometry(ratio, 1, 1, n)),
      c,
      x,
      y,
      z,
      r,
      h,
      r,
      rx,
      ry,
      rz,
    );
  }
  ring(c, x, y, z, r, width, rx = Math.PI / 2, ry = 0, rz = 0) {
    const ratio = width / r;
    this.add(
      shape('ring' + ratio, () => new T.TorusGeometry(1, ratio, 6, 36)),
      c,
      x,
      y,
      z,
      r,
      r,
      r,
      rx,
      ry,
      rz,
    );
  }
  mesh(scene, x = 0, y = 0, z = 0, material = clay) {
    const g = new T.BufferGeometry();
    g.setIndex(this.indices);
    for (const [name, data] of [
      ['position', this.positions],
      ['color', this.colors],
      ['normal', this.normals],
    ])
      g.setAttribute(name, new T.Float32BufferAttribute(data, 3));
    const mesh = new T.Mesh(g, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = material === clay;
    scene.add(mesh);
    return mesh;
  }
}
export function random(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function hash(key) {
  let n = 0;
  for (const c of key) n = (Math.imul(31, n) + c.charCodeAt(0)) >>> 0;
  return n;
}
export function dispose(obj) {
  obj.removeFromParent();
  obj.traverse((o) => o.geometry?.dispose());
}
