import * as T from 'three';
import { Sculpt, glow, portrait } from './sculpt.js';
import { height } from './valley.js';
import { pigment } from './projects.js';
import { blend } from './ranges.js';

const { sin, cos, PI } = Math;
const gold = '#ffe093',
  cream = '#fffae8';

// A workshop with a full spectrum can start a procession of its own.
export function festivals(player, actors) {
  let current,
    next = 0;
  return {
    get current() {
      return current;
    },
    release(site, t, manual) {
      const maker = actors.get(site.maker);
      if (!manual && (!maker || t < next || current || new Set(site.parts).size < 3)) return;
      const leader = manual ? player : maker;
      current = {
        leader,
        parts: [...site.parts],
        start: t,
        until: t + (manual ? 45 : 24),
        source: new T.Vector3(site.x, 1.5, site.z),
      };
      next = t + 76;
    },
    interact(t) {
      if (!current || t >= current.until) return;
      if (current.leader === player) current.until = t;
      else {
        current.leader = player;
        current.until = t + 45;
      }
    },
    dismiss(t) {
      if (current) current.until = Math.min(t, current.until);
    },
    update(t) {
      if (!current) return;
      const m = current.leader;
      if (
        m !== player &&
        (actors.get(m.agent.id) !== m || m.state === 'stalled' || m.state === 'snoozed')
      )
        this.dismiss(t);
      if (t > current.until + 3.2) current = undefined;
    },
  };
}

function scales(joints) {
  const n = joints.length - 1;
  const mesh = new T.Mesh(
    new T.PlaneGeometry(1, 1, 14, n),
    new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: {
        spine: { value: joints },
        size: { value: 1 },
        ink: { value: [new T.Color(), new T.Color(), new T.Color()] },
        clock: { value: 0 },
      },
      vertexShader: `uniform vec3 spine[${n + 1}];uniform float size;
   varying vec3 normalDir;varying vec2 st;
   void main(){
     st=vec2(uv.x,1.-uv.y);
     int i=int(st.y*${n}.+.5);
     vec3 tangent=spine[min(i+1,${n})]-spine[max(0,i-1)];
     tangent=normalize(tangent+vec3(.0001,0.,0.));
     vec3 side=normalize(cross(tangent,vec3(0.,1.,0.)));
     vec3 up=cross(side,tangent);
     float a=st.x*6.283185;
     normalDir=side*sin(a)+up*cos(a);
     float w=.47*size*(1.-st.y*st.y);
     vec3 p=spine[i]+normalDir*w;
     gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
      fragmentShader: `varying vec3 normalDir;varying vec2 st;
   uniform vec3 ink[3];uniform float clock;
   void main(){
     vec3 normal=normalize(normalDir);
     float light=.55+.45*dot(normal,normalize(vec3(-.7,.8,.35)));
     float bands=st.y*6.+.055*cos(st.x*12.56637)+3.;
     float rim=abs(fract(bands)-.5);
     vec3 c=mix(ink[int(floor(bands))%3],vec3(1.,.65,.19),smoothstep(.39,.46,rim));
     float scallop=fract(st.y*32.+.25*cos(st.x*50.265));
     c*=.87+.13*scallop;
     c=mix(c,vec3(1.,.86,.64),smoothstep(.24,.34,.5-abs(st.x-.5)));
     float shine=.5+.5*sin(13.*bands-clock*4.);
     gl_FragColor=vec4(c*(.33+light)+.22*pow(shine,7.),1.);
     #include <colorspace_fragment>
   }`,
    }),
  );
  mesh.frustumCulled = false;
  return mesh;
}

function dragon(scene) {
  const group = new T.Group();
  scene.add(group);
  const face = new Sculpt(),
    trim = new Sculpt(),
    ears = new Sculpt();
  face.orb('#139d9d', 0, 0, 0, 0.74, 0.59, 0.84, 0, 1);
  face.orb('#64d3ba', 0, -0.12, 0.64, 0.58, 0.36, 0.58, 0, 1);
  face.orb(cream, 0, -0.32, 0.58, 0.51, 0.235, 0.64, 0, 1);
  for (const s of [-1, 1]) {
    face.orb(cream, s * 0.46, 0.13, 0.54, 0.223, 0.257, 0.242, 0, 1);
    face.orb('#12284c', s * 0.47, 0.135, 0.688, 0.154, 0.19, 0.152, 0, 1);
    trim.orb('#fffde8', s * 0.47, 0.21, 0.821, 0.051);
    face.orb('#ff8893', s * 0.59, -0.12, 0.51, 0.146, 0.08, 0.115);
    face.orb('#284459', s * 0.21, 0.035, 1.093, 0.065, 0.05, 0.094);
    ears.drum(gold, s * 0.46, 0.68, -0.25, 0.153, 0.91, 0.016, 9, -0.49, 0, -0.32 * s);
    ears.drum(gold, s * 0.63, 0.79, -0.26, 0.084, 0.46, 0.012, 7, -0.27, 0, -0.89 * s);
    for (let i = 0; i < 4; i++)
      ears.orb(
        i % 2 ? '#078092' : '#42cbbc',
        s * (0.63 + 0.09 * i),
        0.39 - 0.17 * i,
        -0.32,
        0.16,
        0.16,
        0.68,
        -0.73 * s,
        1,
      );
    for (let i = 0; i < 13; i++)
      trim.orb(
        gold,
        s * (0.33 + 0.088 * i),
        0.03 + 0.13 * sin(i * 0.5),
        1.01 - 0.0087 * i * i,
        0.046,
        0.042,
        0.098,
      );
  }
  trim.gem(gold, 0, 0.57, 0.31, 0.184, 0.269);
  const head = face.mesh(group, 0, 0, 0, portrait);
  trim.mesh(head, 0, 0, 0, glow);
  ears.mesh(head, 0, 0, 0, portrait);
  const segments = 30;
  const joints = Array.from({ length: segments + 1 }, () => new T.Vector3());
  const spine = scales(joints),
    { uniforms } = spine.material;
  const crest = new T.InstancedMesh(
    new T.OctahedronGeometry(),
    new T.MeshBasicMaterial({ color: gold }),
    segments,
  );
  crest.frustumCulled = false;
  group.add(spine, crest);
  const temp = new T.Vector3(),
    delta = new T.Vector3(),
    matrix = new T.Matrix4();
  let last;
  return {
    head,
    group,
    animate(event, t, dt, reduced) {
      const p = event.leader.root.position;
      const age = t - event.start;
      if (last !== event) {
        for (const point of joints) point.copy(event.source);
        event.parts.forEach((part, i) => uniforms.ink.value[i].set(pigment[part]));
        last = event;
      }
      const exit = blend(t - event.until, 0, 3.15);
      const fan = event.parts[0] === 'loom',
        undulate = event.parts[0] === 'forge';
      const a = reduced ? 0.64 : age * (fan ? 0.81 : 1.04);
      const radius = fan ? 2.32 + 0.86 * sin(3 * a) : 2.52;
      const scale = reduced ? 0.83 : blend(age, 0, 1.15) * (1 - exit);
      const anchor = joints[0];
      temp.set(
        p.x + radius * sin(a),
        p.y + 4.7 + (undulate ? 1.17 : 0.76) * cos(a * 2) + exit * 16,
        p.z + radius * cos(a),
      );
      anchor.lerp(temp, reduced ? 1 : 1 - Math.exp(-dt * 5.8));
      head.position.copy(anchor);
      head.scale.setScalar(scale);
      head.rotation.set(0.19 + 0.12 * cos(a), a + 1.21, 0.18 * sin(a * 2), 'YXZ');
      for (let j = 0; j < segments; j++) {
        const point = joints[j + 1],
          prev = joints[j];
        if (reduced)
          point.set(
            p.x + 2.5 * sin(a - j * 0.16),
            p.y + 4.15 + 0.47 * cos(a - j * 0.37),
            p.z + 2.24 * cos(a - j * 0.16),
          );
        else {
          delta.subVectors(point, prev);
          if (delta.lengthSq() < 0.00001) delta.set(-1, 0, 0);
          point.copy(prev).addScaledVector(delta, 0.36 / Math.max(0.36, delta.length()));
        }
        const w = scale * 0.45 * (1 - (j / segments) ** 2);
        matrix.makeScale(w * 0.41, w * 0.79, w * 0.41).setPosition(point.x, point.y + w, point.z);
        crest.setMatrixAt(j, matrix);
      }
      uniforms.size.value = scale;
      uniforms.clock.value = reduced ? 0 : t;
      crest.instanceMatrix.needsUpdate = true;
    },
  };
}

// Keep a bounded trail of flowers along the paths the procession actually takes.
function garland(scene) {
  const shape = new Sculpt();
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * PI) / 5;
    shape.gem('#ffffff', 0.115 * sin(a), 0.25, 0.115 * cos(a), 0.121, 0.095);
  }
  shape.drum('#8d9759', 0, 0.125, 0, 0.042, 0.35, 0.031, 5);
  shape.gem('#ffffbe', 0, 0.337, 0, 0.103);
  const flowers = new T.InstancedMesh(shape.mesh(new T.Group()).geometry, portrait, 96);
  flowers.count = 0;
  flowers.frustumCulled = false;
  scene.add(flowers);
  const color = new T.Color(),
    matrix = new T.Matrix4();
  let at = 0,
    x = Infinity,
    z = Infinity,
    last;
  return (event, t, hidden) => {
    flowers.visible = !hidden && flowers.count > 0;
    if (!event || t >= event.until) return;
    const p = event.leader.root.position;
    if (last === event && Math.hypot(x - p.x, z - p.z) < 1.58) return;
    last = event;
    x = p.x;
    z = p.z;
    const i = at++ % flowers.instanceMatrix.count;
    const scale = 0.69 + Math.abs(sin(at * 8.23)) * 0.81;
    const u = x + 0.58 * cos(at * 2.4),
      v = z + 0.58 * sin(at * 2.4);
    matrix.makeScale(scale, scale, scale).setPosition(u, height(u, v), v);
    flowers.setMatrixAt(i, matrix);
    flowers.setColorAt(i, color.set(pigment[event.parts[i % 3]]));
    flowers.count = Math.max(flowers.count, i + 1);
    flowers.instanceMatrix.needsUpdate = flowers.instanceColor.needsUpdate = true;
  };
}

export function festivalArt(scene, reduced) {
  let beast, plant;
  return {
    get head() {
      return beast?.group.visible ? beast.head.position : null;
    },
    update(event, t, dt, hidden, focus) {
      if (!event && !beast) return;
      beast ??= dragon(scene);
      plant ??= garland(scene);
      plant(event, t, hidden);
      beast.group.visible =
        !!event &&
        !hidden &&
        (!reduced || t < event.until) &&
        focus.distanceTo(event.leader.root.position) < 45;
      if (beast.group.visible) beast.animate(event, t, dt, reduced);
    },
  };
}
