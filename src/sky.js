import * as T from 'three';
import { random } from './sculpt.js';
import { radius } from './ranges.js';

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
    new T.PlaneGeometry(2200, 2200),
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
  c=mix(c,vec3(.67,.92,1.),smoothstep(39.,105.,distance(p,cameraPosition))*(1.-step(160.,cameraPosition.y))*smoothstep(14.,44.,d));
  float chart=smoothstep(120.,180.,cameraPosition.y);
  c=mix(c,vec3(.035,.21,.32)+swell*.04,chart*smoothstep(${radius - 5}.,${radius + 53}.,length(uv)));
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
  vec3 c=mix(vec3(.98,.81,.63),vec3(.08,.46,.97),smoothstep(-.08,.50,v.y));
  vec2 uv=v.xz/max(.045,v.y+.08);
  float clouds=n(uv*1.2+t*.036)*.55+n(uv*2.3)*.33+n(uv*5.)*.12;
  c=mix(c,vec3(1.,.97,.91),smoothstep(.52,.66,clouds)*smoothstep(.01,.16,v.y));
  float sun=distance(v,normalize(vec3(-.26,.24,-.94)));
  if(night>.5){
    vec2 stars=v.xy*178.;
    float glint=hash(floor(stars));
    float dots=step(.992,glint)*(1.-smoothstep(.03,.34,length(fract(stars)-.5)));
    float az=atan(v.x,v.z);
    float aurora=v.y-.25-.075*sin(az*7.+t*.21)-.05*sin(az*15.-t*.14);
    float fold=n(vec2(az*21.+t*.41,v.y*1.7));
    float curtain=exp(-abs(aurora)*7.)*smoothstep(-.065,0.,aurora);
    vec3 polar=mix(vec3(.03,.72,.58),vec3(.38,.16,.68),smoothstep(.0,.27,aurora));
    c=vec3(.009,.021,.085)+.076*c+polar*curtain*(.28+.72*fold);
    c+=dots*smoothstep(.02,.14,v.y)*(.76+.24*sin(t*1.9+glint*5000.));
  }
  vec3 halo=mix(vec3(1.,.78,.45),vec3(.56,.85,1.),night);
  c+=halo*(.33*exp(-sun*6.)+1.-smoothstep(.044,.046,sun));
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
  scene.add(light, light.target, ambient);
  const offset = light.position.clone();
  const shadowCenter = new T.Vector3();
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
 float a=atan(uv.y,uv.x)+l*4.1-t*.74;
 vec2 flow=vec2(cos(a),sin(a))*l;
 float cloud=n(flow*4.+t*.19);
 float rays=sin(a*4.+cloud*3.)*.5+.5;
 vec3 c=mix(vec3(.032,.008,.26),vec3(.19,.12,.71),cloud);
 c+=vec3(.03,.66,.98)*pow(rays,3.)*l;
 c+=vec3(.12,.87,.95)*smoothstep(.73,1.13,l);
 float star=hash(floor(flow*21.));
 c+=smoothstep(.984,.998,star)*(1.-smoothstep(.06,.36,length(fract(flow*21.)-.5)));
 c+=vec3(.93,.77,.58)*exp(-l*6.);
 gl_FragColor=vec4(c,1.);
 `,
    T.DoubleSide,
  );
  return {
    portal,
    update(time, dark, camera, focus, renderer, flight) {
      sky.visible = camera.position.y < 150;
      sky.position.copy(camera.position);
      if (!flight && focus.distanceToSquared(shadowCenter) > 225) {
        shadowCenter.copy(focus);
        light.target.position.copy(focus);
        light.position.copy(focus).add(offset);
        renderer.shadowMap.needsUpdate = true;
      }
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
