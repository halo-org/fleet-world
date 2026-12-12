import * as T from 'three';
import { Sculpt, glow } from './sculpt.js';
import { blend } from './ranges.js';
import { pigment } from './projects.js';

const { sin, cos, PI } = Math;
const count = 7;

function shade() {
  const profile = [
    [0.32, -0.67],
    [0.47, -0.58],
    [0.58, -0.41],
    [0.64, -0.18],
    [0.65, 0],
    [0.64, 0.18],
    [0.58, 0.41],
    [0.47, 0.58],
    [0.32, 0.67],
  ];
  return new T.InstancedMesh(
    new T.LatheGeometry(
      profile.map(([r, y]) => new T.Vector2(r, y)),
      24,
    ),
    new T.ShaderMaterial({
      uniforms: { time: { value: 0 } },
      vertexShader: `varying vec2 st;varying vec3 ink;varying float phase;
      void main(){st=uv;ink=instanceColor;phase=float(gl_InstanceID)*2.4;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
      fragmentShader: `uniform float time;varying vec2 st;varying vec3 ink;varying float phase;
      void main(){
        float h=abs(st.y-.5)*2.;
        float light=.58+.06*sin(time*3.1+phase)+.04*sin(time*5.6+phase);
        vec3 c=mix(ink*.42,ink+vec3(.27,.12,.025),1.-h*h);
        c+=vec3(1.,.71,.33)*light*(1.-smoothstep(.04,.72,h));
        c*=.81+.19*smoothstep(0.,.11,abs(fract(st.x*12.)-.5));
        c*=.92+.08*cos(st.y*97.4);
        float diamond=abs(fract(st.x*6.)-.5)+h*1.05;
        c=mix(c,vec3(1.,.89,.46),1.-smoothstep(.036,.068,abs(diamond-.34)));
        c+=vec3(1.,.8,.35)*(1.-smoothstep(.04,.15,diamond));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
    }),
    count,
  );
}

function fittings() {
  const frame = new Sculpt();
  for (const end of [-1, 1]) {
    frame.drum('#8e3f34', 0, end * 0.683, 0, 0.342, 0.133, 0.342, 16);
    frame.drum('#ffd276', 0, end * 0.646, 0, 0.391, 0.062, 0.388, 16);
  }
  frame.drum('#ffc26a', 0, -0.86, 0, 0.026, 0.27, 0.026, 5);
  frame.orb('#ffdc6a', 0, -0.99, 0, 0.094);
  frame.drum('#df5056', 0, -1.21, 0, 0.12, 0.36, 0.052, 10);
  frame.drum('#ffdd81', 0, -1.31, 0, 0.108, 0.041, 0.105, 10);
  return new T.InstancedMesh(frame.mesh(new T.Group()).geometry, glow, count);
}

function radiance() {
  return new T.InstancedMesh(
    new T.PlaneGeometry(3.7, 3.7),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec2 p;varying vec3 ink;
     void main(){
       p=uv-.5; ink=instanceColor;
       vec4 center=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
       center.xy+=position.xy*length(instanceMatrix[0].xyz);
       gl_Position=projectionMatrix*center;
     }`,
      fragmentShader: `varying vec2 p;varying vec3 ink;
     void main(){float f=max(0.,1.-length(p)*2.);gl_FragColor=vec4(ink+.15,f*f*.59);}`,
    }),
    count,
  );
}

export function lanterns(scene) {
  const group = new T.Group(),
    paper = shade(),
    metal = fittings(),
    halo = radiance();
  group.add(paper, metal, halo);
  scene.add(group);
  for (const mesh of group.children) mesh.frustumCulled = false;
  const lamps = Array.from({ length: count }, () => new T.Object3D());
  const color = new T.Color(),
    goal = new T.Vector3();
  let last;
  return {
    group,
    hit(x, y, project) {
      return lamps.some((lamp) => {
        if (lamp.scale.x < 0.2) return false;
        const q = project(lamp.position);
        return q.depth < 1 && Math.hypot(q.x - x, q.y - y) < Math.max(24, 34 * lamp.scale.x);
      });
    },
    animate(event, t, dt, reduced) {
      const p = event.leader.root.position;
      const age = reduced ? 0 : t - event.start;
      if (last !== event.start) {
        lamps.forEach((lamp, i) => {
          lamp.position.copy(event.source);
          color.set(pigment[event.parts[i % 3]]);
          paper.setColorAt(i, color);
          halo.setColorAt(i, color);
        });
        paper.instanceColor.needsUpdate = halo.instanceColor.needsUpdate = true;
        last = event.start;
      }
      paper.material.uniforms.time.value = age;
      lamps.forEach((lamp, i) => {
        const phase = age * 0.44 + (i * PI) / 3;
        const rise = reduced ? 1 : blend(age - i * 0.094, 0, 1.16);
        const exit = reduced ? 0 : blend(t - event.until - i * 0.123, 0, 2.46);
        const radius = i === 0 ? 0.38 : 2.82 + 0.34 * sin(phase * 2) + exit * 1.8;
        const h = i === 0 ? 5.34 : i % 2 ? 4.15 : 6.42;
        goal.set(
          p.x + radius * sin(phase) + exit * 2.8,
          p.y + h + 0.32 * sin(age * 1.61 + i * 2.4) + exit * 14,
          p.z + radius * cos(phase),
        );
        goal.lerp(event.source, 1 - rise);
        lamp.position.lerp(goal, reduced ? 1 : 1 - Math.exp(-dt * (6 - i * 0.37)));
        lamp.rotation.set(0.11 * sin(phase * 2), phase, 0.15 * cos(phase * 1.4));
        lamp.scale.setScalar((i === 0 ? 1.06 : i % 2 ? 0.73 : 0.55) * rise * (1 - exit));
        lamp.updateMatrix();
        for (const mesh of group.children) mesh.setMatrixAt(i, lamp.matrix);
      });
      for (const mesh of group.children) mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
