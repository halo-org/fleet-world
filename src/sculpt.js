import * as T from 'three';

// Bake each rigid part into a single vertex-coloured mesh, including its trim.
const shapes = new Map();
function shape(key, build) {
  if (!shapes.has(key)) {
    const geo = build();
    shapes.set(key, geo.index ? geo.toNonIndexed() : geo);
  }
  return shapes.get(key);
}
export const clay = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
export const glow = new T.MeshBasicMaterial({ vertexColors: true });
const v = new T.Vector3(),
  matrix = new T.Matrix4(),
  rot = new T.Quaternion(),
  angle = new T.Euler(),
  size = new T.Vector3(),
  tint = new T.Color();
export class Sculpt {
  positions = [];
  colors = [];
  add(geo, c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    matrix.compose(v.set(x, y, z), rot.setFromEuler(angle.set(rx, ry, rz)), size.set(w, h, d));
    const attr = geo.attributes.position;
    tint.set(c);
    for (let i = 0; i < attr.count; i++) {
      v.fromBufferAttribute(attr, i).applyMatrix4(matrix);
      this.positions.push(v.x, v.y, v.z);
      this.colors.push(tint.r, tint.g, tint.b);
    }
  }
  box(...args) {
    this.add(
      shape('box', () => new T.BoxGeometry()),
      ...args,
    );
  }
  orb(c, x, y, z, w, h = w, d = w, ry = 0, detail = 0) {
    this.add(
      shape('orb' + detail, () => new T.IcosahedronGeometry(1, detail)),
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
      shape('ring' + ratio, () => new T.TorusGeometry(1, ratio, 5, 32)),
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
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    g.computeVertexNormals();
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
