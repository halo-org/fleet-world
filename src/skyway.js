import * as T from 'three';
import { glow, portrait, Sculpt } from './sculpt.js';
import { ranges } from './ranges.js';
import { height } from './valley.js';

// A continuous high road. Pause at a roost or stay aboard for another circuit.
export const roosts = [
  { x: 1.62, z: 6.06, name: 'Hearthbay' },
  ...ranges.map((r) => ({ x: r.x + 4.1, z: r.z + 10, name: r.name })),
];
const [home, north, west, east, south] = roosts;
const circuit = [home, north, east, south, west];
const tau = Math.PI * 2;

function wings() {
  const g = new T.PlaneGeometry(2, 2, 36, 20);
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { clock: { value: 0 } },
    vertexShader: `uniform float clock;varying vec2 p;
   void main(){
     p=position.xy;
     float u=abs(p.x);float flap=sin(clock*2.7-2.6*u);
     float edge=pow(u,1.75);
     float sweep=-3.2*edge;
     float chord=(1.-pow(u,1.45))*(2.35-.9*u);
     vec3 v=vec3(6.*p.x,flap*edge*2.15+.48*(1.-u)*(1.-p.y*p.y),sweep+p.y*chord);
     gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
   }`,
    fragmentShader: `uniform float clock;varying vec2 p;
   void main(){
    float x=abs(p.x),y=p.y;
    float vein=sin(31.*x+2.8*y+sin(6.*x+clock*.6));
    float shine=pow(max(vein,0.),14.);
    float fresnel=smoothstep(.73,1.,abs(y));
    vec3 c=mix(vec3(.025,.026,.18),vec3(.013,.54,.67),x);
    c+=vec3(.11,.28,.36)*shine*smoothstep(.17,.37,x);
    c=mix(c,vec3(.56,.26,.86),fresnel);
    c+=vec3(.45,1.,.84)*smoothstep(.88,.99,abs(y));
    c+=vec3(1.,.76,.27)*(1.-smoothstep(.012,.041,abs(y-.62+.18*sin(x*16.))));
    if(!gl_FrontFacing)c=mix(c,vec3(.75,.95,1.),.23);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`,
  });
  g.boundingSphere = new T.Sphere(new T.Vector3(), 7.3);
  return new T.Mesh(g, material);
}

function manta(scene) {
  const group = new T.Group(),
    body = new Sculpt(),
    lamps = new Sculpt(),
    fins = wings();
  group.add(fins);
  scene.add(group);
  body.orb('#1b487b', 0, 0.14, 0, 1.58, 0.67, 2.76, 0, 1);
  body.orb('#bdeeff', 0, -0.13, 0.11, 1.43, 0.56, 2.64, 0, 1);
  body.orb('#067295', 0, 0.51, 0.6, 1.23, 0.46, 1.81, 0, 1);
  body.orb('#683c51', 0, 0.79, -0.28, 1.06, 0.21, 0.92, 0, 1);
  body.ring('#ffd78a', 0, 0.89, -0.28, 0.89, 0.084);
  for (const side of [-1, 1]) {
    body.orb('#19254a', side * 1.08, 0.41, 1.47, 0.29, 0.35, 0.33);
    lamps.orb('#82ffef', side * 1.24, 0.47, 1.61, 0.12, 0.18, 0.14);
    for (let j = 0; j < 8; j++) {
      const x = side * (1.08 + Math.sin(j * 0.54) * 0.39),
        y = 0.03 * j * j - 0.19 * j,
        z = 1.57 + j * 0.29;
      body.orb(j < 6 ? '#1d4680' : '#fac469', x, y, z, 0.31 - j * 0.023, 0.27 - j * 0.018, 0.41);
    }
    lamps.orb('#d2ffeb', side * 0.94, 0.64, 3.79, 0.11, 0.13, 0.18);
  }
  for (let i = 0; i < 5; i++)
    lamps.gem('#ffdc73', 0, 0.96 - i * 0.07, 1.12 + i * 0.25, 0.148 - i * 0.018);
  body.mesh(group, 0, 0, 0, portrait);
  lamps.mesh(group, 0, 0, 0, glow);
  const tail = new T.CylinderGeometry(0.07, 0.36, 5.8, 8, 28);
  tail.rotateX(-Math.PI / 2);
  tail.translate(0, 0, -4.87);
  group.add(
    new T.Mesh(
      tail,
      new T.ShaderMaterial({
        uniforms: fins.material.uniforms,
        vertexShader: `uniform float clock; varying float k;
    void main(){
     vec3 v=position;
     k=uv.y;
     v.x+=k*1.29*sin(clock*3.-k*3.52);
     v.y+=.13+k*.6*sin(clock*2.-k*2.17);
     gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
    }`,
        fragmentShader: `varying float k;
    void main(){
     gl_FragColor=vec4(mix(vec3(.01,.18,.36),vec3(.23,1.,.82),smoothstep(.45,.99,k)),1.);
     #include <colorspace_fragment>
    }`,
      }),
    ),
  );
  return {
    group,
    animate(t) {
      fins.material.uniforms.clock.value = t;
    },
  };
}

// Lift away from obstacles at departure, then follow the rolling landscape.
function arc(from, to, u) {
  const t = u * u * (3 - 2 * u),
    x = from.x + (to.x - from.x) * t,
    z = from.z + (to.z - from.z) * t;
  const ground = height(from.x, from.z) * (1 - t) + height(to.x, to.z) * t;
  return { x, z, y: Math.max(height(x, z), ground) + 1.17 + Math.sin(Math.PI * u) * 25 };
}
export function skyway(scene, reduced) {
  const ray = manta(scene),
    root = ray.group;
  const perch = new Sculpt(),
    trim = new Sculpt();
  for (const r of roosts) {
    const y = height(r.x, r.z);
    perch.drum('#544375', r.x, y + 0.09, r.z, 1.37, 0.25, 1.2, 20);
    trim.ring('#75f9f8', r.x, y + 0.24, r.z, 1.09, 0.05);
    for (let j = 0; j < 8; j++)
      trim.gem(
        '#ffe785',
        r.x + Math.sin((j * tau) / 8) * 1.22,
        y + 0.32,
        r.z + Math.cos((j * tau) / 8) * 1.22,
        0.076,
        0.17,
      );
  }
  perch.mesh(scene, 0, 0, 0, portrait);
  trim.mesh(scene, 0, 0, 0, glow);
  const hitch = { title: 'Ride the sky ray', action: 'ride', x: home.x, z: home.z, y: 0 };
  let origin = home,
    leg,
    progress = 0,
    held = 0;
  function board() {
    if (leg || !origin) return;
    leg = circuit[(circuit.indexOf(origin) + 1) % circuit.length];
    if (!held) root.rotation.y = Math.atan2(leg.x - origin.x, leg.z - origin.z);
    progress = 0;
    held = 0;
  }
  function release() {
    leg = null;
    held = 0;
    root.visible = false;
  }
  function update(t, dt, p, away) {
    if (!leg) {
      origin = roosts.find((r) => Math.hypot(p.x - r.x, p.z - r.z) < 34);
      root.visible = !!origin && !away;
      if (!root.visible) return;
      Object.assign(hitch, { x: origin.x, y: height(origin.x, origin.z), z: origin.z });
      root.scale.setScalar(0.34);
      root.position.set(hitch.x, hitch.y + 1.48 + 0.21 * Math.sin(t * 1.76), hitch.z);
      root.rotation.set(0.08, -0.68 + 0.19 * Math.sin(t), 0.064 * Math.cos(t * 1.5));
      ray.animate(t);
      return;
    }
    root.visible = !away;
    progress = reduced ? 1 : Math.min(1, progress + dt / 12);
    const u = progress;
    const loc = arc(origin, leg, u);
    const heading = Math.atan2(leg.x - origin.x, leg.z - origin.z);
    const delta = heading - root.rotation.y;
    const yaw = reduced
      ? heading
      : root.rotation.y + Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-3 * dt));
    root.scale.setScalar(0.63 + 0.37 * Math.sin(Math.PI * u));
    root.position.set(loc.x, loc.y, loc.z);
    root.rotation.order = 'YXZ';
    root.rotation.set(-0.11 * Math.sin(u * tau), yaw, 0.19 * Math.sin(u * tau * 2));
    p.copy(root.position);
    p.y += root.scale.x * 0.96;
    ray.animate(t);
    if (progress >= 1 && !reduced) {
      held += dt;
      if (held > 2.4) {
        origin = leg;
        leg = null;
        board();
      }
    }
  }
  return {
    hitch,
    board,
    release,
    update,
    get onBoard() {
      return !!leg;
    },
    get yaw() {
      return root.rotation.y;
    },
    get landing() {
      return leg && progress === 1 ? leg.name : null;
    },
    get visible() {
      return root.visible && !leg;
    },
  };
}
