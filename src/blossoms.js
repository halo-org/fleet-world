import * as T from 'three';
import { random, sightPoint } from './sculpt.js';

export function blossoms(scene, small, uniforms) {
  const rng = random(771),
    seeds = [],
    hues = [];
  function branch(x, y, z, w) {
    const count = small ? 135 : 210;
    for (let j = 0; j < count; j++) {
      const a = 2.4 * j,
        h = rng() * 2 - 1,
        side = Math.sqrt(1 - h * h);
      const r = w * (0.95 + 0.12 * rng());
      seeds.push(x + r * side * Math.cos(a), y + 0.91 * r * h, z + r * side * Math.sin(a));
      hues.push(0.3 * rng() + 0.69 * (h + 1) * 0.5, (1 + rng()) * r * 0.088, j < 4 ? 1 : 0);
    }
  }
  function bloom() {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(seeds, 3));
    geo.setAttribute('bud', new T.Float32BufferAttribute(hues, 3));
    const layer = new T.Points(
      geo,
      new T.ShaderMaterial({
        uniforms: { ...uniforms, sightPoint },
        vertexShader: `attribute vec3 bud;varying vec3 hue;varying float spin;
       uniform float night,t;uniform vec3 sightPoint;
       void main(){
        vec3 p=position;
        spin=p.x*11.+p.z;
        float fall=bud.z*fract(t*.093+p.x);
        p.y*=1.-fall;
        p.x+=fall*4.+(.045+fall*.63)*sin(p.z*2.+t*1.28);
        p.z+=fall*cos(p.x+t*.91);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        float gap=length(mv.xy*sightPoint.z/mv.z-sightPoint.xy);
        float size=bud.y*850./max(-mv.z,1.);
        if(-mv.z<sightPoint.z-1.1)size*=smoothstep(2.,3.5,gap);
        gl_PointSize=clamp(size,1.,32.);
        gl_Position=projectionMatrix*mv;
        if(size<1.4)gl_Position.w=-1.;
        spin+=3.*t*bud.z;
        hue=mix(vec3(.76,.21,.33),vec3(1.,.82,.67),bud.x);
        hue+=vec3(.21,.03,.1);
        hue*=mix(vec3(1.),vec3(.57,.54,.94),night);
       }`,
        fragmentShader: `varying vec3 hue;varying float spin;
       void main(){
        vec2 q=gl_PointCoord-.5;
        float d=length(q);
        if(d>.408+.092*cos(5.*atan(q.y,q.x)+spin))discard;
        gl_FragColor=vec4(hue*(.86+.32*d),1.);
       }`,
      }),
    );
    scene.add(layer);
  }
  return { branch, bloom };
}
