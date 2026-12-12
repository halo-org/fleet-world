import * as T from 'three';
import { Sculpt, glow, portrait } from './sculpt.js';
import { colors, labels, state, title } from './fleet.js';
import { ranges, blend } from './ranges.js';
import { realms } from './navigation.js';

const tau = Math.PI * 2;
const { sin, cos } = Math;

function bell(scene, paths, r) {
  const frame = new Sculpt(),
    bronze = new Sculpt(),
    light = new Sculpt();
  const x = r.x,
    y = r.elevation,
    z = r.z + 5;
  paths.block(x, z, 1.35);
  frame.drum('#374162', 0, 0.16, 0, 1.72, 0.43, 1.52, 24);
  frame.drum('#dea14a', 0, 0.39, 0, 1.41, 0.09, 1.44, 24);
  for (const side of [-1, 1]) {
    frame.drum('#8f3747', side * 1.17, 1.93, 0, 0.151, 3.23, 0.11);
    for (const h of [0.69, 2.86, 3.47]) frame.drum('#eca437', side * 1.17, h, 0, 0.2, 0.18);
    frame.orb('#ffcf62', side * 1.17, 3.8, 0, 0.22, 0.32, 0.22);
  }
  frame.drum('#623853', 0, 3.35, 0, 0.177, 3.25, 0.177, 12, 0, 0, Math.PI / 2);
  const tint = colors[r.filter];
  bronze.orb('#dc9840', 0, -0.81, 0, 0.63, 0.62, 0.63, 0, 1);
  bronze.drum('#fbb644', 0, -1.22, 0, 0.85, 0.97, 0.61, 24);
  bronze.drum('#62324b', 0, -1.71, 0, 0.89, 0.092, 0.89, 24);
  bronze.drum('#ffd981', 0, -0.19, 0, 0.09, 0.38);
  bronze.gem('#ff8f36', 0, -1.86, 0, 0.25, 0.42);
  for (let i = 0; i < 12; i++) {
    const a = (tau * i) / 12;
    light.gem(tint, 0.74 * sin(a), -1.24, 0.74 * cos(a), 0.106, 0.22);
    frame.gem('#ffe2a7', 1.53 * sin(a), 0.39, 1.53 * cos(a), 0.09);
  }
  light.ring(tint, 0, -1.63, 0, 0.87, 0.042);
  const group = new T.Group();
  group.position.set(x, y, z);
  scene.add(group);
  frame.mesh(group);
  const bowl = bronze.mesh(group, 0, 3.28, 0, portrait);
  const runes = light.mesh(bowl, 0, 0, 0, glow);
  const hoop = new T.Mesh(
    new T.RingGeometry(0.94, 1, 60),
    new T.MeshBasicMaterial({
      color: tint,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  hoop.rotation.x = -Math.PI / 2;
  group.add(hoop);
  return { x, y, z, action: 'ring', filter: r.filter, list: [], group, bowl, runes, hoop };
}

// One draw for the whole flight, with one pair of folded wings per live signal.
function flight(scene, r) {
  const vertices = [];
  for (const side of [1, -1]) {
    vertices.push(0, 0, 0.9, side * 0.27, -0.23, 0, 0, 0, -0.88);
    vertices.push(0, 0, 0.28, side * 1.38, 0.34, -0.52, 0, 0, -0.61);
  }
  const shape = new T.BufferGeometry();
  shape.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  const clock = { value: 0 };
  const shader = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { clock, tint: { value: new T.Color(colors[r.filter]) } },
    vertexShader: `uniform float clock;varying float edge;
     void main(){vec3 p=position;edge=abs(p.x);
      p.y+=edge*.53*sin(clock*5.8+float(gl_InstanceID)*1.87);
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
     }`,
    fragmentShader: `uniform vec3 tint;varying float edge;
      void main(){gl_FragColor=vec4(mix(vec3(1.,.92,.68),tint,smoothstep(.0,.48,edge)),1.);
      #include <colorspace_fragment>
      }`,
  });
  const flock = new T.InstancedMesh(shape, shader, 30),
    bird = new T.Object3D();
  scene.add(flock);
  flock.frustumCulled = false;
  const from = realms.find((v) => v.filter === r.filter);
  const direction = Math.atan2(r.x - from.x, r.z - from.z);
  return (t, count, p, overview) => {
    flock.visible =
      !overview && count > 0 && Math.hypot(p.x - (r.x + from.x) / 2, p.z - (r.z + from.z) / 2) < 86;
    if (!flock.visible) return;
    clock.value = t;
    flock.count = Math.min(30, count);
    for (let i = 0; i < flock.count; i++) {
      const a = t * 0.24 + (tau * i) / flock.count,
        u = 0.5 - 0.5 * cos(a);
      const w = sin(a) * (5 + 1.3 * (i % 5));
      bird.position.set(
        from.x + (r.x - from.x) * u + w * cos(direction),
        9 + r.elevation * u + 11 * sin(u * Math.PI) + cos(a * 3 + i) * 1.6,
        from.z + (r.z + 5 - from.z) * u - w * sin(direction),
      );
      bird.rotation.y = direction + Math.atan2(7 * cos(a), 42 * sin(a));
      bird.updateMatrix();
      flock.setMatrixAt(i, bird.matrix);
    }
    flock.instanceMatrix.needsUpdate = true;
  };
}

export function bells(scene, paths, reduced, choose) {
  const posts = ranges.map((r) => ({ ...bell(scene, paths, r), flock: flight(scene, r) }));
  let current,
    start = 0,
    elapsed = 0;
  const size = 3;
  const callers = new Map();
  function bind() {
    const cast = current?.list.slice(start, start + size) ?? [];
    for (const [id, m] of callers)
      if (!cast.some((a) => a.id === id)) {
        m.tag.remove();
        m.root.clear();
        m.root.removeFromParent();
        callers.delete(id);
      }
    cast.forEach((a, i) => {
      let m = callers.get(a.id);
      if (!m) {
        const root = new T.Group(),
          tag = document.createElement('button');
        root.add(models.find((model) => !model.parent));
        scene.add(root);
        tag.className = 'tag';
        tag.dataset.state = 'mail';
        tag.style.setProperty('--tone', colors[current.filter]);
        tag.onclick = () => choose(a.id);
        document.getElementById('tags').append(tag);
        m = { root, tag, tagHeight: 1.69 };
        callers.set(a.id, m);
      }
      m.agent = a;
      m.index = i;
      m.tag.textContent = title(a);
      m.tag.ariaLabel = title(a) + ' · ' + labels[current.filter];
    });
  }
  const model = messenger();
  const models = Array.from({ length: size }, () => model.clone());
  function messenger() {
    const body = new Sculpt(),
      wing = new Sculpt(),
      mail = new Sculpt();
    body.orb('#e4f5ff', 0, 0.68, 0, 0.39, 0.39, 0.65, 0, 1);
    body.orb('#fff5da', 0, 0.98, 0.39, 0.38, 0.37, 0.36, 0, 1);
    body.gem('#ee792e', 0, 0.91, 0.74, 0.145, 0.12);
    for (const side of [-1, 1]) body.orb('#2b2554', side * 0.19, 1.05, 0.69, 0.058, 0.08, 0.052);
    body.orb('#4663b9', 0, 0.73, -0.63, 0.21, 0.105, 0.56);
    for (let i = 0; i < 4; i++)
      wing.orb(
        i % 2 ? '#7ccfff' : '#456ee4',
        0.68 - i * 0.067,
        0,
        0.16 - i * 0.175,
        0.61 - i * 0.067,
        0.082,
        0.17,
        0,
        1,
      );
    mail.box('#ffebbc', 0, 0.22, 0.41, 0.74, 0.44, 0.11);
    mail.gem('#e04632', 0, 0.25, 0.5, 0.107);
    const bodyMesh = body.mesh(new T.Group(), 0, 0, 0, portrait);
    bodyMesh.removeFromParent();
    mail.mesh(bodyMesh, 0, 0, 0, glow);
    for (const side of [-1, 1]) wing.mesh(bodyMesh, side * 0.23, 0.73, 0, portrait).scale.x = side;
    return bodyMesh;
  }
  function ring(filter) {
    const post = posts.find((o) => o.filter === filter);
    start = post === current && start + size < post.list.length ? start + size : 0;
    current = post;
    elapsed = 0;
    bind();
  }
  function sync(list) {
    for (const post of posts) {
      post.list = list.filter((a) => state(a) === post.filter);
      post.title = post.list.length
        ? `Ring · ${labels[post.filter]} (${post.list.length})`
        : `No ${labels[post.filter].toLowerCase()} agents`;
    }
    if (current) {
      if (start >= current.list.length) start = 0;
      bind();
    }
  }
  function update(t, dt, p, overview) {
    if (current && Math.hypot(current.x - p.x, current.z - p.z) > 30) {
      current = null;
      bind();
    }
    elapsed += dt;
    for (const post of posts) {
      post.flock(t, post.list.length, p, overview);
      post.group.visible = !overview && Math.hypot(p.x - post.x, p.z - post.z) < 70;
      if (!post.group.visible) continue;
      const u = post === current && !reduced ? Math.min(1, elapsed / 1.65) : 1;
      post.bowl.rotation.x = sin(u * 17) * (1 - u) * 0.91;
      post.runes.visible = !!post.list.length;
      post.hoop.visible = u < 1;
      post.hoop.position.y = 1 + u * 2;
      post.hoop.scale.setScalar(1 + u * 6);
      post.hoop.material.opacity = 1 - u;
    }
    for (const m of callers.values()) {
      const i = m.index,
        phase = t * 1.9 + i,
        k = reduced ? 1 : blend(elapsed - i * 0.12, 0, 1.18);
      const side = i - (callers.size - 1) / 2;
      m.root.position.set(
        current.x + side * 3.16 * k,
        current.y + 1.16 + 10 * (1 - k) + 0.23 * sin(phase) + (side === 0 ? 1.39 : 0),
        current.z + 3.13 * k,
      );
      m.root.rotation.y = -side * 0.27 + 0.1 * cos(phase);
      const model = m.root.children[0];
      for (const wing of model.children)
        if (wing.material === portrait)
          wing.rotation.z = wing.scale.x * (0.23 + 0.66 * sin(t * 7.3 + i));
    }
  }
  return { posts, callers, ring, sync, update };
}
