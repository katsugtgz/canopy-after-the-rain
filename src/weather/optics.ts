import * as T from 'three'
import type { AtmosFrame,World } from '../contracts'
import { seedNoise } from './model'

// Clear paths through the vines above the open railing. Each ribbon is
// anchored in metres, not screen space. The tips stop at plank height.
const slits=[
 [-1.82,.25,.62],[-1.47,.071,.54],[-.3,.37,.82],[.28,.116,.38],
 [1.16,.46,1],[1.57,.13,.79],[2.7,.17,.61],[3.32,.34,.54]
] as const
function ribbons(){
 const g=new T.BufferGeometry(),anchor:number[]=[],tex:number[]=[],indices:number[]=[]
 for(const [i,[x,r,power]] of slits.entries()){
  for(const [u,v] of [[-1,0],[1,0],[-1,1],[1,1]]){
   anchor.push(x,r,power);tex.push(u,v)
  }
  const j=i*4;indices.push(j,j+1,j+2,j+2,j+1,j+3)
 }
 g.setAttribute('position',new T.Float32BufferAttribute(anchor,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
 g.setIndex(indices)
 return g
}

const beamHead=`
 uniform vec3 direction;
 uniform float clock;
 vec3 aperture(float x) {
  return direction.x>.17 ? vec3(4.96,2.74,-1.72-x*.77) : vec3(x,2.75,1.12);
 }
 float span(){return min(9.0,2.76/max(.14,direction.y));}
`
const shaftsVertex=beamHead+`
 varying vec2 v;
 varying float amount,dist;
 uniform float intensity;
 void main(){
  vec3 start=aperture(position.x);
  vec3 center=start-direction*span()*uv.y;
  vec3 axis=cross(normalize(cameraPosition-start+vec3(0.,.0001,0.)),direction);
  amount=position.z*smoothstep(.07,.63,length(axis));
  // Morning is brighter, not wider: protect the neighbouring trees from a wash.
  float width=1.-.34*smoothstep(.09,.15,intensity);
  vec3 point=center+axis/max(.001,length(axis))*position.y*uv.x*width*(1.+uv.y*1.35);
  vec4 eye=viewMatrix*vec4(point,1.);
  dist=-eye.z;
  v=uv;
  gl_Position=projectionMatrix*eye;
 }`
const shaftsFragment=`
 varying vec2 v;
 varying float amount,dist;
 uniform vec3 color;
 uniform float intensity,clock;
 void main(){
  float window=smoothstep(.0,.18,v.y)*(1.-smoothstep(.54,.99,v.y));
  float edges=exp(-5.6*v.x*v.x)*(1.-smoothstep(.8,1.,abs(v.x)));
  float bands=.83+.13*sin(v.x*12.+.36*sin(clock*.46))+.04*sin(v.x*39.-.23*cos(clock*.83));
  float softness=smoothstep(.28,1.75,dist)*(1.-smoothstep(9.,18.,dist));
  gl_FragColor=vec4(color,intensity*amount*window*edges*bands*softness);
 }`
const motesVertex=beamHead+`
 varying float alpha;
 void main(){
  float s=position.y;
  float p=fract(position.z+clock*(.009+.01*s));
  vec3 k=aperture(position.x)-direction*span()*p;
  k+=vec3(.14*sin(clock*.42+s*83.),.06*sin(clock*.63+s*90.),.17*cos(clock*.35+s*64.));
  vec4 eye=viewMatrix*vec4(k,1.);
  alpha=smoothstep(.04,.26,p)*(1.-smoothstep(.68,.93,p))*smoothstep(.25,1.,-eye.z)*(1.-smoothstep(5.,12.,-eye.z));
  gl_PointSize=clamp((3.+s*6.5)/max(-eye.z,.1),1.,4.);
  gl_Position=projectionMatrix*eye;
 }`
const motesFragment=`
 varying float alpha;
 uniform vec3 color;
 uniform float intensity;
 void main(){
  float r=length(gl_PointCoord-vec2(.5));
  gl_FragColor=vec4(mix(color,vec3(1.),.28),alpha*(1.-smoothstep(.04,.5,r))*intensity*2.8);
 }`

// One triangle, no ping-pong framebuffers, LUT or second render of the scene.
// HTML instruments and captions are composited separately by the browser.
function lens(){
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,depthTest:false,toneMapped:false,
  uniforms:{weight:{value:0}},
  vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=vec4(position,1.);}',
  fragmentShader:`
   varying vec2 p;
   uniform float weight;
   void main(){
    float corner=smoothstep(.28,1.97,dot(p,p));
    gl_FragColor=vec4(.012,.021,.048,corner*weight);
   }`
 })
 const mesh=new T.Mesh(geometry,material)
 mesh.name='Lens • falloff';mesh.frustumCulled=false;mesh.renderOrder=20000
 return mesh
}

function practical(lamp:T.PointLight){
 const g=new T.PlaneGeometry(1.58,1.58)
 const m=new T.ShaderMaterial({
  transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending,
  uniforms:{power:{value:0}},
  vertexShader:`
   varying vec2 v;
   void main(){
    v=uv*2.-1.;
    vec4 eye=modelViewMatrix*vec4(0.,0.,0.,1.);
    eye.xy+=position.xy;
    eye.z+=.141;
    gl_Position=projectionMatrix*eye;
   }`,
  fragmentShader:`
   varying vec2 v;
   uniform float power;
   void main(){
    float x=dot(v,v);
    float scatter=.42*exp(-30.*x)+.26*exp(-6.*x);
    gl_FragColor=vec4(1.,.62,.28,scatter*power);
   }`
 })
 const glow=new T.Mesh(g,m)
 glow.name='Lantern • halo'
 lamp.getWorldPosition(glow.position);glow.position.y+=.126
 return {glow,lamp}
}

export function optics(group:T.Group,world:World,sun:T.DirectionalLight,direction:T.Vector3,clock:{value:number}){
 const film=lens(),lamps=[world.art.deckLamp,world.art.insideLamp].filter((l):l is T.PointLight=>l instanceof T.PointLight).map(practical)
 group.add(film)
 for(const {glow} of lamps)group.add(glow)
 const uniforms={intensity:{value:0},color:{value:new T.Color()},direction:{value:direction},clock}
 const common={uniforms,transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending}
 const beams=new T.Mesh(ribbons(),new T.ShaderMaterial({...common,side:T.DoubleSide,vertexShader:shaftsVertex,fragmentShader:shaftsFragment}))
 beams.material.forceSinglePass=true;beams.name='Valley • filtered beams';beams.frustumCulled=false
 const seeds=new T.BufferGeometry(),points:number[]=[]
 for(let i=0;i<64;i++)points.push(slits[i%slits.length][0],seedNoise(i+173),seedNoise(i+734))
 seeds.setAttribute('position',new T.Float32BufferAttribute(points,3))
 const dust=new T.Points(seeds,new T.ShaderMaterial({...common,vertexShader:motesVertex,fragmentShader:motesFragment}))
 dust.name='Valley • dust';dust.frustumCulled=false
 if(world.art.deckLamp)group.add(beams,dust)
 return{
  update(frame:AtmosFrame,light:{shaft:number,vignette:number}){
   film.material.uniforms.weight.value=light.vignette
   uniforms.intensity.value=light.shaft
   uniforms.color.value.copy(sun.color).convertLinearToSRGB()
   beams.visible=light.shaft>.004
   dust.visible=beams.visible&&(frame.motion??1)>0&&frame.quality!=='Low'
   for(const {lamp,glow} of lamps){
    glow.visible=lamp.intensity>.01
    glow.material.uniforms.power.value=Math.min(1,lamp.intensity/(lamp.userData.onIntensity||6))*.69
   }
  },
  dispose(){
   for(const item of [beams,dust,film,...lamps.map(({glow})=>glow)]){item.geometry.dispose();item.material.dispose()}
  }
 }
}
