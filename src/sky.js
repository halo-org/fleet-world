import * as T from 'three';
import { random } from './sculpt.js';

const vertexShader = `
varying vec3 p;
void main(){
 vec4 world=modelMatrix*vec4(position,1.);
 p=world.xyz;
 gl_Position=projectionMatrix*viewMatrix*world;
}`;
const noise = `
float hash(vec2 p){
 vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
 q+=dot(q,q.yzx+19.19);
 return fract((q.x+q.y)*q.z);
}
float n(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}`;
export function atmosphere(scene, small) {
  const uniforms = { t: { value: 0 }, night: { value: 0 } };
  function paint(fragment, side = T.FrontSide) {
    return new T.ShaderMaterial({
      uniforms,
      side,
      vertexShader,
      fragmentShader: `
  varying vec3 p; uniform float t, night;
  ${noise}
  void main(){${fragment}
   #include <colorspace_fragment>
  }`,
    });
  }
  const sea = new T.Mesh(
    new T.PlaneGeometry(400, 400),
    paint(`
  vec2 uv=p.xz;
  float d=16.+abs(length(uv)-20.9-1.65*sin(uv.x*.24)*sin(uv.y*.27));
  float swell=n(uv*.65+t*.15);
  float rim=d+.45*swell+.12*sin(t*2.+uv.x*3.);
  float streak=n(uv*vec2(1.5,13.)-t*.65);
  vec3 c=mix(vec3(.07,.82,.71),vec3(.018,.36,.66),smoothstep(16.,26.,rim));
  c+=.14*swell+.05*streak;
  c+=.8*(1.-smoothstep(.03,.17,abs(rim-16.45)))+.26*(1.-smoothstep(.04,.14,abs(rim-17.2)));
  c+=smoothstep(.8,.91,streak)*smoothstep(.45,.73,swell);
  c=mix(c,vec3(.67,.92,1.),smoothstep(24.,73.,distance(p,cameraPosition))*smoothstep(14.,44.,d));
  gl_FragColor=vec4(c*mix(vec3(1.),vec3(.055,.10,.25),night),1.);
 `),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -0.26;
  scene.add(sea);
  const sky = new T.Mesh(
    new T.SphereGeometry(310, 36, 18),
    paint(
      `
  vec3 v=normalize(p-cameraPosition);
  vec3 c=mix(vec3(.67,.92,1.),vec3(.055,.48,.96),smoothstep(.0,.48,v.y));
  vec2 uv=v.xz/max(.03,v.y+.035);
  float clouds=n(uv*.8+t*.045)*.65+n(uv*2.)*.35;
  c=mix(c,vec3(1.,.97,.89),smoothstep(.57,.70,clouds)*smoothstep(.01,.15,v.y));
  c=mix(c,c*vec3(.055,.10,.25)+step(.997,hash(floor(v.xy*200.))),night);
  gl_FragColor=vec4(c,1.);
 `,
      T.BackSide,
    ),
  );
  scene.add(sky);
  const light = new T.DirectionalLight('#ffe7c2', 2.07);
  light.position.set(-14, 24, 10);
  const ambient = new T.HemisphereLight('#e7f1ff', '#eeadc1', 1.6);
  const rimLight = new T.DirectionalLight('#fff2b9', 1.23);
  rimLight.position.set(8, 6, -14);
  scene.add(rimLight);
  scene.add(light, ambient);
  light.castShadow = true;
  Object.assign(light.shadow.camera, {
    left: -21,
    right: 21,
    top: 21,
    bottom: -21,
    near: 1,
    far: 62,
  });
  light.shadow.normalBias = 0.025;
  light.shadow.bias = -0.0003;
  light.shadow.mapSize.setScalar(small ? 1024 : 2048);
  scene.fog = new T.Fog('#b5edfa', 29, 65);
  const r = random(87),
    motes = [];
  for (let i = 0; i < (small ? 190 : 440); i++) motes.push(r() * 36 - 18, r() * 8, r() * 36 - 18);
  const particles = new T.BufferGeometry();
  particles.setAttribute('position', new T.Float32BufferAttribute(motes, 3));
  scene.add(
    new T.Points(
      particles,
      new T.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader: `
 uniform float t; varying float pulse;
 void main(){
  vec3 v=position; v.y=mod(v.y+t*.29,8.);v.x+=sin(v.z+t*.6);v.z+=.5*cos(t+v.x);
  vec4 mv=modelViewMatrix*vec4(v,1.);
  pulse=abs(sin(t*1.5+v.x))*sin(v.y*.3927);
  gl_Position=projectionMatrix*mv;gl_PointSize=clamp(120.*pulse/-mv.z,1.,13.);
 }`,
        fragmentShader: `varying float pulse;void main(){vec2 uv=abs(gl_PointCoord-.5); float a=1.-smoothstep(.14,.5,uv.x+uv.y);gl_FragColor=vec4(1.,.84,.45,a*pulse);}`,
      }),
    ),
  );
  const portal = paint(
    `
 vec2 uv=vec2(p.x,p.y-2.24);
 float l=length(uv);
 float s=sin(l*22.-t*3.+n(uv*4.+t*.4)*4.);
 vec3 c=mix(vec3(.23,.05,.83),vec3(.06,.97,1.),.5+.35*s);
 gl_FragColor=vec4(c+pow(l*.9,5.)+.28,1.);
 `,
    T.DoubleSide,
  );
  return {
    portal,
    update(time, dark) {
      uniforms.t.value = time;
      if (uniforms.night.value === +dark) return;
      uniforms.night.value = +dark;
      rimLight.color.set(dark ? '#839cff' : '#fff2b9');
      light.color.set(dark ? '#70aaff' : '#ffe7c2');
      ambient.color.set(dark ? '#9699ff' : '#e7f1ff');
      ambient.groundColor.set(dark ? '#782f69' : '#eeadc1');
      ambient.intensity = dark ? 0.95 : 1.6;
      scene.fog.color.set(dark ? '#303d79' : '#b5edfa');
    },
  };
}
