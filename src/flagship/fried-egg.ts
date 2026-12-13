import * as T from 'three'
import { group, pi, tau, type Studio } from './studio'

/** A single irregular albumen with an actual yolk; the plate reuses both geometries. */
export function friedEgg(s:Studio,pan:T.Group,room:T.Group){
 const spokes=36,xyz:number[]=[],rgb:number[]=[],indices:number[]=[]
 const rings=[[.0001,.007],[.35,.008],[.72,.006],[.93,.004],[1,.002],[.96,0]]
 // Feathered rim browns before the middle. No texture/ad network needed.
 for(const [r,h] of rings)for(let j=0;j<spokes;j++){
  const a=tau*j/spokes,lobe=1+.07*Math.cos(a*3+.3)+.05*Math.sin(a*5)
  xyz.push(.115*r*lobe*Math.cos(a),h+.0018*r*r*(1+Math.cos(7*a)),.094*r*lobe*Math.sin(a))
  const edge=r>.9?.78+.12*Math.cos(7*a):1
  rgb.push(1,edge,edge*edge)
 }
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<spokes;j++){
  const a=i*spokes+j,b=i*spokes+(j+1)%spokes
  indices.push(a,b,b+spokes,a,b+spokes,a+spokes)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.setIndex(indices);geo.computeVertexNormals()
 const white=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.42})
 const yolk=new T.MeshStandardMaterial({color:0xf8a11b,roughness:.24}),dome=new T.SphereGeometry(1,20,10,0,tau,0,pi/2)
 function portion(parent:T.Object3D,name:string){
  const root=group(parent,name)
  root.add(new T.Mesh(geo,white))
  const y=new T.Mesh(dome,yolk);y.scale.set(.043,.031,.042);y.position.set(.013,.005,-.007);root.add(y)
  return root
 }
 const inPan=portion(pan,'Fried egg • pan');inPan.position.y=.017;s.art.eggLiquid=inPan
 const plated=s.mover('platedEgg',-.576,.934,-6.38),onPlate=portion(plated,'Fried egg • plate')
 const turner=group(room,'Slotted fish slice',-.896,.93,-6.27)
 s.box(turner,s.silver,0xc3bbb0,0,.004,.031,.061,.004,.076,.002)
 for(const dx of [-.018,0,.018])s.box(turner,s.steel,0x494640,dx,.007,.029,.003,.001,.047)
 s.rod(turner,s.steel,0xa39a91,[0,.006,.066],[0,.02,.132],.006)
 s.rod(turner,s.wood,0x7b4b30,[0,.02,.132],[0,.031,.22],.012,.009)
 turner.rotation.y=.21
 const raw=new T.Color(0xbcc7ac),done=new T.Color(0xfff0c9),under=new T.Color(0xf4d49e),burnt=new T.Color(0x6d3e25)
 const gold=new T.Color(0xffb71b),setGold=new T.Color(0xe6a236),smokeGold=new T.Color(0x8a4920)
 let wasFlipped=false,turning=1
 s.updates.push((dt,state)=>{
  const flip=state.eggStyle==='over-easy',scorched=state.egg==='burnt',set=Math.min(1,state.eggProgress)
  // Turning the dial off may pause doneness, but it cannot suspend an egg in mid-air.
  if(flip&&!wasFlipped)turning=0
  turning=state.egg==='turning'?Math.min(1,turning+dt/.65):1;wasFlipped=flip
  const lift=flip?Math.sin(pi*turning):0,angle=flip?pi*turning:0
  inPan.rotation.z=angle;inPan.position.y=.017+.011*(angle/pi)+.093*lift
  onPlate.rotation.z=flip?pi:0;onPlate.position.y=flip?.011:0
  turner.position.set(-.896-.54*lift,.93+.075*lift,-6.27-.059*lift)
  turner.rotation.z=-.23*lift
  white.color.copy(flip?under:raw).lerp(flip?under:done,scorched?1:set)
  if(scorched)white.color.copy(burnt)
  yolk.color.copy(scorched?smokeGold:flip?setGold:gold)
  white.roughness=.19+.4*(flip?1:set)
 })
 return inPan
}
