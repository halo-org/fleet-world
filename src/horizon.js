import * as T from 'three';
import { radius, blend, ranges, province } from './ranges.js';
import { random } from './sculpt.js';

// A broken ridgeline and the taller, snow-covered divide behind it.
export function divide(scene, night) {
  const columns = 384,
    rows = 10;
  const geo = new T.PlaneGeometry(1, 1, columns, rows);
  const vertices = geo.attributes.position;
  const { sin, cos, abs } = Math;
  for (let i = 0; i < vertices.count; i++) {
    const a = (2 * Math.PI * (i % (columns + 1))) / columns;
    const j = Math.floor(i / (columns + 1));
    const u = a + 0.003 * j * sin(5 * a);
    const jag = 1 - abs(sin(u * 13 + sin(9 * u) * 1.4 + 0.2 * j));
    const vein = 3.5 * sin(49 * u) + 2.6 * sin(84 * u + 0.52 * j) + 1.85 * cos(135 * u);
    const k = radius + 3 + j * 8.5 + sin(a * 11) * 2.4;
    const h =
      j < 4
        ? (17 + 11 * sin(15 * u) + 4 * sin(31 * u) + vein * 0.53) * [0, 0.54, 1, 0.61][j]
        : (43 + 16 * cos(5 * u) + 23 * jag + vein + 8 * sin(31 * u)) *
          [0.25, 0.5, 0.67, 0.86, 1, 0.69, 0.39][j - 4];
    vertices.setXYZ(i, k * sin(a), h - 2, k * cos(a));
  }
  const material = new T.ShaderMaterial({
    uniforms: { night },
    side: T.DoubleSide,
    vertexShader: `varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec3 p;uniform float night;
    void main(){
     vec3 norm=normalize(cross(dFdx(p),dFdy(p)));
     float light=clamp(dot(norm,normalize(vec3(-.83,.65,.41))),0.,1.);
     float d=distance(cameraPosition,p);
     float streak=sin(dot(p,vec3(.67,.46,.83))+sin(p.y*.4)*2.);
     float snow=smoothstep(49.,51.,p.y+6.*norm.y+streak*2.2+sin(.39*p.x+.21*p.z)*4.);
     vec3 stone=mix(vec3(.07,.14,.31),vec3(.42,.47,.66),light);
     vec3 ice=mix(vec3(.52,.68,.95),vec3(1.,.93,.84),light);
     vec3 pine=mix(vec3(.027,.135,.16),vec3(.16,.41,.35),light);
     vec3 c=mix(pine,mix(stone,ice,snow),smoothstep(9.,32.,p.y));
     float mist=.76*smoothstep(30.,288.,d)+.59*(1.-smoothstep(2.,26.,p.y));
     c=mix(c,vec3(.55,.82,.96),min(.95,mist));
     c*=mix(vec3(1.),vec3(.06,.07,.24),night);
     gl_FragColor=vec4(c,1.);
     #include <colorspace_fragment>
    }`,
  });
  const mountains = new T.Mesh(geo, material);
  scene.add(mountains);
  return mountains;
}

// Wrap the same field of particles around the traveler, not the camera.
export function weather(scene, small) {
  const r = random(42083),
    seeds = [];
  for (let i = 0; i < (small ? 640 : 1100); i++) seeds.push(r() * 44, r() * 24, r() * 44);
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(seeds, 3));
  const uniforms = {
    clock: { value: 0 },
    anchor: { value: new T.Vector3() },
    region: { value: 0 },
    strength: { value: 0 },
    night: { value: 0 },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `uniform float clock,region,strength,night;uniform vec3 anchor;varying vec4 tint;varying float spin;
    void main(){
      float t=clock, seed=position.z;
      float size=.65+.34*sin(position.x*23.);
      vec3 wind;
      if(region<.5){wind=vec3(1.38,-2.,.31);tint=vec4(.96,.99,1.,.91);}
      else if(region<1.5){wind=vec3(5.4,-.44,-1.6);tint=vec4(1.,.77,.39,.64);}
      else if(region<2.5){wind=vec3(-.47,.91,.57);tint=mix(vec4(.56,1.,.92,1.),vec4(1.,.59,.94,.9),size);}
      else{wind=vec3(1.51,-1.25,.77);tint=mix(vec4(1.,.89,.64,.91),vec4(1.,.52,.56,1.),size);}
      vec3 p=position+t*wind*(1.+.23*size);
      p.x+=1.2*sin(t+seed);p.z+=cos(t*.76+position.y);
      vec3 box=vec3(44.,24.,44.);
      vec3 local=mod(p-anchor+box*.5,box)-box*.5;
      vec4 mv=modelViewMatrix*vec4(anchor+local,1.);
      gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp((region>2.5?174.:105.)*size/max(1.,-mv.z),1.,16.);
      spin=t*1.8+seed*5.;
      vec3 edge=smoothstep(box*.31,box*.5,abs(local));
      tint.a*=strength*(1.-max(max(edge.x,edge.y),edge.z))*smoothstep(2.,7.,-mv.z);
      tint.rgb*=1.-.24*night;
    }`,
    fragmentShader: `uniform float region;varying vec4 tint;varying float spin;
     void main(){
       vec2 v=gl_PointCoord-.5;
       if(region>2.5){float c=cos(spin),s=sin(spin);v=mat2(c,s,-s,c)*v;v.x*=1.79;}
       else if(region>.5&&region<1.5)v.y*=2.61;
       float alpha=1.-smoothstep(.13,.5,length(v));
       gl_FragColor=vec4(tint.rgb,tint.a*alpha);
     }`,
  });
  const points = new T.Points(geo, material);
  points.frustumCulled = false;
  scene.add(points);
  return (t, p, dark, map) => {
    const d = Math.hypot(p.x, p.z);
    points.visible = !map && d > 55;
    if (!points.visible) return;
    uniforms.anchor.value.set(p.x, p.y + 5, p.z);
    uniforms.clock.value = t;
    uniforms.region.value = ranges.indexOf(province(p.x, p.z));
    uniforms.strength.value = blend(d, 55, 92);
    uniforms.night.value = +dark;
  };
}
