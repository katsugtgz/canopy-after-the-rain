import * as T from 'three'
import {group,pi,tau,grid,Studio,type P} from './studio'
const {min,max,sin,cos,abs,hypot}=Math
const ease=(v:number)=>{const a=min(1,max(0,v));return a*a*(3-2*a)}
const path=(z:number)=>z<4.5?0:-2.3*ease((z-4.5)/6)
export function terrainY(x:number,z:number){
 const reach=hypot(x*.92,z+1)
 const border=max(0,-6.5-x,x-4.5,z,-7-z)
 const outside=ease((border-5.1)/4)
 const fromPath=ease((abs(x-path(z))-.8)/1.1) * (x<0&&x> -3&&z>=0&&z<=5.4?.3:1)
 const noise=.34*sin(1.67*x+.45*z)+.28*cos(z*.942+x*.61)+.19*sin(2.03*z+2.12*x)
 const edge=-2.8+.023*noise*ease((z-5)/2)+fromPath*(.11+noise*.31)*ease(border*.65)
 const forest=edge+outside*(.21*sin(x*.49)+.5*cos(z*.61)+sin(x*.29+z*.345)+max(0,border-6)*.23)
 const valley=-11+2.9*sin(x*.12-z*.08)+3*cos(z*.091+x*.06)+4*sin(.04*x-.126*z)
 const ridge=11+8*sin(x*.031+z*.023)+7*cos(z*.069+.018*x)+1.3*sin(z*.12+x*.22)+5*sin(.034*x-.08*z)+reach*.087
 const w=ease((reach-12)/18)
 return (1-w)*forest+w*(valley+(ridge-valley)*ease((reach-52)/100))
}
export function ground(x:number,z:number,nearY=0){
 if(x>=-6.5&&x<=4.5&&z<=0&&z>=-7)return nearY< -2?-2.8:0
 if(abs(x)<=.677&&z>0&&z<=4.48)return -z*.625
 if(hypot((x+.8)*.87,z+1.2)>12.68+.55*sin(1.07*x)+.69*cos(z*.93))return null
 return terrainY(x,z)
}
export function land(s:Studio){
 // The far side of the valley used to converge to one solid fog colour.
 // Keep ridges cooler than the open sky and collect mist on the valley floor.
 s.mud.customProgramCacheKey=()=>'valley-aerial-perspective-1'
 s.mud.onBeforeCompile=shader=>{
  shader.vertexShader='varying float vHill;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n vHill=(modelMatrix*vec4(transformed,1.)).y;')
  shader.fragmentShader='varying float vHill;\n'+shader.fragmentShader.replace('#include <fog_fragment>',`
   #include <fog_fragment>
   #ifdef USE_FOG
    float ridge=smoothstep(26.,94.,vFogDepth)*(1.-smoothstep(94.,250.,vFogDepth));
    float height=smoothstep(-10.,18.,vHill);
    gl_FragColor.rgb*=1.+ridge*(.055-.30*height);
   #endif`)
 }
 const lawn=group(s.root,'Night earth • cut trail')
 const seed=s.rand
 // Equal spacing around the playable area, then smooth expansion to wooded ridges.
 const axis=(t:number)=>{const k=(t-.5)*2;return 35*k+245*Math.sign(k)*Math.pow(abs(k),4.7)}
 const g=grid(172,172,(a,b)=>{const x=axis(b),z=axis(a);return [x,terrainY(x,z)-(x>=-6.5&&x<=4.5&&z<0&&z>=-7?.113:0),z]})
 const v=g.getAttribute('position'),c=new Float32Array(v.count*3),uv=g.getAttribute('uv')
 for(let i=0;i<v.count;i++){
  const x=v.getX(i),z=v.getZ(i),r=hypot(x,z),trail=abs(x-path(z))
  const pigment=new T.Color(r<18?0x86873b:0x5b6339)
  pigment.lerp(new T.Color(0x92714c),1-ease((trail-.45)/.9))
  if(r<18&&x>3&&z< -1)pigment.multiplyScalar(.74)
  if(r>19)pigment.lerp(new T.Color(0x9a7141),ease((sin(x*.125-z*.059)+sin(.187*z)-1.06)/.57))
  pigment.multiplyScalar(.85+.3*seed()).toArray(c,i*3);uv.setXY(i,x/39,z/42)
 }
 g.setAttribute('color',new T.BufferAttribute(c,3));s.put(lawn,g,s.mud,0xffffff)
 for(let i=0;i<140;i++){
  const z=.42+seed()*11.5,x=path(z)+(i%2?-1:1)*(.84+seed()*5)
  if(z>3.8&&z<5.6&&x<0)continue
  const y=terrainY(x,z),k=.033+seed()**3*.19
  s.put(lawn,new T.DodecahedronGeometry(1,0),s.mud,[0x6d6347,0x79715f,0x989274][i%3],[x,y-.013,z],[k,k*.59,k*.78]).set(seed(),seed(),.25)
 }
 for(let i=0;i<190;i++){
  const x=seed()*11-6,z=seed()*9+.3
  if(abs(x)<.84&&z<4.5)continue
  const a=seed()*tau,l=.05+seed()*.16,y=terrainY(x,z)+.016
  s.put(lawn,grid(3,2,(t,v)=>[x+t*l*cos(a)-.04*(v-.5)*sin(pi*t)*sin(a),y+.01*sin(t*pi)-.016*abs(v-.5),z+t*l*sin(a)+.04*(v-.5)*sin(pi*t)*cos(a)]),s.matte,[0x94602b,0x76572a,0xc49649,0x775431][i%4])
 }
 for(const [x,z] of [[-3.5,1.56],[3.1,2.47],[2.3,7.1],[-6.35,5.22]]){
  const y=terrainY(x,z)
  for(let i=0;i<6;i++){
   const a=i*tau/6,rx=cos(a),rz=sin(a)
   s.line(lawn,s.wood,0x705136,[[x,y+.2,z],[x+.47*rx,y+.04,z+.41*rz],[x+.91*rx,terrainY(x+.91*rx,z+.91*rz),z+.91*rz],[x+1.26*rx,terrainY(x+1.26*rx,z+1.26*rz)-.14,z+1.26*rz]],.066,8)
  }
 }
 const rooflet=group(s.root,'R08 • small distant shed')
 for(const [x,z] of [[-14,-6],[-22,-80]]){
  const y=terrainY(x,z)
  s.box(rooflet,s.wood,0x89745a,x,y+.81,z,4.2,2.61,3.94)
  for(const side of [-1,1])s.box(rooflet,s.matte,0x834334,x,y+2.44,z+side*1.13,4.7,.073,2.46).x=side*.355
  for(let i=0;i<5;i++)s.box(rooflet,s.steel,0x2f3735,x-1.73+i*.861,y+1.28,z+1.972,.732,.667,.1)
 }
 meadow(s)
}
// Weighted wind displaces the shadow mesh and colour mesh identically. Blade bases stay attached.
export function flex(s:Studio,geometry:T.BufferGeometry,weights:number[],name:string,grass=false){
 const m=new T.MeshStandardMaterial({roughness:grass?.78:.59,side:T.DoubleSide,vertexColors:true})
 const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
 const time={value:0},wind={value:.4},foot={value:new T.Vector2(1e3,1e3)}
 geometry.setAttribute('flex',new T.Float32BufferAttribute(weights,1))
 for(const material of [m,depth]){
  material.customProgramCacheKey=()=>grass?'meadow':'crown'
  material.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,{tWind:time,strength:wind,feet:foot})
   shader.vertexShader='attribute float flex; uniform float tWind,strength; uniform vec2 feet;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    vec3 transformed=position;
    float phase=position.z*.042-position.x*.031;
    float wave=.48+.24*sin(tWind*.61+phase)+.16*sin(tWind*.27+phase*1.2)+.12*sin(tWind*1.14+phase*.4);
    transformed.xz+=vec2(.205,.076)*strength*flex*(wave*1.5+.135*sin(4.*tWind+position.y*2.+position.z));
    ${grass?'vec2 delta=position.xz-feet; transformed.xz+=delta*.95*(1.-smoothstep(.02,.50,length(delta)))*flex;':''}
   `)
  }
 }
 const mesh=new T.Mesh(geometry,m);mesh.name=name;mesh.customDepthMaterial=depth;mesh.castShadow=!grass;mesh.receiveShadow=true
 geometry.computeBoundingSphere()
 if(geometry.boundingSphere)geometry.boundingSphere.radius+=grass?.65:.5
 if(grass){
  const step=new T.Vector2()
  mesh.onBeforeRender=(_r,_scene,camera)=>{
   if(camera.position.y>=-.25){foot.value.set(1e3,1e3);return}
   step.set(camera.position.x,camera.position.z)
   if(foot.value.distanceToSquared(step)>2.25)foot.value.copy(step)
   else foot.value.lerp(step,.24)
  }
 }
 s.root.add(mesh)
 s.updates.push((_dt,_state,t)=>{time.value=t;wind.value=(s.scene.userData.wind??.43)*(s.scene.userData.foliageMotion??1)})
 return mesh
}
export class Surface{
 xyz:number[]=[];ink:number[]=[];weight:number[]=[];ix:number[]=[]
 vertex(p:P,c:T.Color,weight:number,shade=1){this.xyz.push(...p);this.ink.push(c.r*shade,c.g*shade,c.b*shade);return this.weight.push(weight)-1}
 geometry(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3));g.setAttribute('color',new T.Float32BufferAttribute(this.ink,3));g.setIndex(this.ix);g.computeVertexNormals()
  return g
 }
}
function meadow(s:Studio){
 const patches=Array.from({length:4},()=>new Surface())
 for(let i=0;i<4600;i++){
  const x=s.rand()*22-11,z=s.rand()*13+.13
  if(abs(x-path(z))<.81||z<4.5&&abs(x)<1.04||z>4.02&&z<5.6&&x<0&&x> -5)continue
  const w=.64+.36*sin(x*1.31+z*.56)*cos(z*.61), height=(.13+s.rand()*.58)*w
  if(s.rand()>w)continue
  const mesh=patches[Math.floor((x+11)/11)+(z>=5?2:0)]
  const c=new T.Color([0x8c9836,0x686e2f,0x9d993f,0x5c782e,0xac9c52][i%5])
  for(let j=0;j<6;j++){
   const X=x+s.rand()*.33-.12,Z=z+s.rand()*.33-.12,y=terrainY(X,Z)-.053,a=s.rand()*tau,t=height*(.6+s.rand()*.5),r=.009+.015*s.rand(),b=t*(.19+s.rand()*.59),dx=cos(a),dz=sin(a)
   for(const h of [0,.56,1]){
    const off=h*h*b,k=r*(1-h*.97)
    for(const side of [-1,1]){
     const n=mesh.vertex([X+dx*off-dz*side*k,y+h*t,Z+dz*off+dx*side*k],c,h*h,.32+h*.77)
     if(side===1&&h>0)mesh.ix.push(n-3,n-2,n,n-3,n,n-1)
    }
   }
  }
 }
 patches.forEach((mesh,i)=>flex(s,mesh.geometry(),mesh.weight,'Sunbreak • bending lemongrass '+i,true))
}
