import * as T from 'three'
import { Controller, STANDING_EYE, wrapHour, hourDelta } from './controller'
import { Lens, verticalFov } from './lens'
import { Actions } from './actions'
import { GameplayVisual } from './gameplay-visual'
import { PanelCollider } from './panel-collision'
import { DEFAULT_KEYS, isMovement, movement, type Keys } from './bindings'
import { blockout } from './blockout'
import type { Atmosphere, AudioFrame, Box, GameAudio, Quality, Target, Weather, World } from './contracts'
const worldImports=import.meta.glob('./world.ts',{eager:true}) as Record<string,{buildWorld?: (scene:T.Scene,seed?:number)=>World}>
const skyImports=import.meta.glob('./atmosphere.ts',{eager:true}) as Record<string,{createAtmosphere?: (scene:T.Scene,world:World,seed:number)=>Atmosphere}>
const audioImports=import.meta.glob('./audio.ts',{eager:true}) as Record<string,{createAudio?:()=>GameAudio}>
export const buildFlagship=worldImports['./world.ts']?.buildWorld??blockout
export const HAS_FLAGSHIP=Boolean(worldImports['./world.ts']?.buildWorld)
type CreateWorld=(scene:T.Scene,seed?:number)=>World
export const QUALITY:Record<Quality,{cap:number,shadows:boolean,description:string}>={
 Cinematic:{cap:2,shadows:true,description:'Native high-DPI up to 2× · soft shadows'},
 Balanced:{cap:1.35,shadows:true,description:'Up to 1.35× pixel ratio · soft shadows'},
 'High Refresh':{cap:1,shadows:false,description:'1× output · baked/contact lighting only'},
 Low:{cap:.72,shadows:false,description:'0.72× output · fewer weather particles'},
}
const NOTES:Record<string,string>={KeyA:'C4',KeyW:'C#4',KeyS:'D4',KeyR:'D#4',KeyD:'E4',KeyF:'F4',KeyT:'F#4',KeyG:'G4',KeyY:'G#4',KeyH:'A4',KeyU:'A#4',KeyJ:'B4',KeyK:'C5'}
const EPS=.000045
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(x,b))
export type Hud={
 ready:boolean, paused:boolean, hidden:boolean, finder:boolean, target:string, notice:string, hour:number, weather:Weather, quality:Quality,
 mag:number, locked:boolean, seat:string|null, instrument:boolean, loop:boolean, headphones:boolean, hand:string, muted:boolean, lost:boolean, namedWorld:string
}
export type Settings={hour:number,weather:Weather,quality:Quality,cycling:boolean,noFlash:boolean,motion:number,sensitivity:number,invert:boolean,baseFov:number,muted:boolean,captions:boolean,scale:number,keys:Keys,master:number,weatherVolume:number,music:number}
export type Snapshot=ReturnType<Runtime['snapshot']>
declare global {interface Window {CANOPY_QA?:Readonly<{snapshot:()=>Snapshot;frames:()=>number[]}>}}
const audioFallback:GameAudio={unlock:async()=>{},tick(){},footstep(){},event(){},note(){},setLoop(){},setMuted(){},release(){},dispose(){}}
export const initialSettings=():Settings=>({hour:5+5/60,weather:'drizzle',quality:'Balanced',cycling:false,noFlash:window.matchMedia('(prefers-reduced-motion: reduce)').matches,motion:window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:1,sensitivity:1,invert:false,baseFov:68,muted:false,captions:true,scale:1,keys:{...DEFAULT_KEYS},master:.74,weatherVolume:1,music:.73})
function hitsBox(origin:T.Vector3,dir:T.Vector3,box:Box,end:number) {
 let low=0,high=end
 for(const [p,d,a,b] of [[origin.x,dir.x,box.minX,box.maxX],[origin.y,dir.y,box.minY,box.maxY],[origin.z,dir.z,box.minZ,box.maxZ]]){
  if(Math.abs(d)<1e-8){if(p<a||p>b)return false;continue}
  const t1=(a-p)/d,t2=(b-p)/d
  low=Math.max(low,Math.min(t1,t2));high=Math.min(high,Math.max(t1,t2))
  if(high<low)return false
 }
 return high>.04&&low<end
}
function releaseScene(root:T.Object3D){
 const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>(),textures=new Set<T.Texture>()
 root.traverse(o=>{
  if(o instanceof T.Mesh || o instanceof T.Line || o instanceof T.Points){
   geometries.add(o.geometry)
   const m=Array.isArray(o.material)?o.material:[o.material]
   for(const value of m){materials.add(value);for(const v of Object.values(value))if(v instanceof T.Texture)textures.add(v)}
  }
 })
 for(const t of textures)t.dispose();for(const m of materials)m.dispose();for(const g of geometries)g.dispose()
 root.clear()
}
export class Runtime{
 readonly settings=initialSettings()
 private readonly renderer:T.WebGLRenderer
 private readonly camera=new T.PerspectiveCamera(68,1,.055,370)
 private scene=new T.Scene()
 private world!:World
 private controller!:Controller
 private atmosphere?:Atmosphere
 private readonly audio:GameAudio
 private actions!:Actions
 private effects!:GameplayVisual
 private refreshAtmosphere=0
 private readonly lens=new Lens()
 private readonly input=new Set<string>()
 private readonly downNotes=new Map<string,string>()
 private readonly touch=new Map<number,{x:number,y:number,startX:number,startY:number,side:boolean}>()
 private readonly seen=new T.Vector3()
 private readonly delta=new T.Vector3()
 private readonly rayDir=new T.Vector3()
 private readonly offset=new T.Vector3()
 private readonly eye=new T.Vector3()
 private readonly ray=new T.Raycaster()
 private readonly ignore=new Set<string>()
 private readonly panels=new Map<'fridgeDoor'|'door',PanelCollider>()
 private readonly abort=new AbortController()
 private readonly frameSamples:number[]=[]
 private readonly baseArt=new Map<T.Object3D,{x:number,y:number,z:number,rx:number,ry:number,rz:number,sx:number,sy:number,sz:number,parent:T.Object3D|null}>()
 private readonly ownedMount=new T.Group()
 private retired: (()=>void)|null=null
 private previous=0
 private elapsed=0
 private hudAt=0
 private lastHud=''
 private raf=0
 private hour=this.settings.hour
 private running=false
 private paused=false
 private willRender=true
 private lost=false
 private hidden=false
 private finder=false
 private dragId:number|null=null
 private wasLocked=false
 private contact:Target|null=null
 private seating:Target|null=null
 private mugHome:T.Vector3|undefined
 private seatBlend=0
 private fanSpeed=0
 private fanAngle=0
 private wasLoop=false
 private seed=39641
 private name='After the Rain'
 private fpsSample=0
 private disposed=false
 private qa=false
 constructor(private readonly canvas:HTMLCanvasElement,private readonly onHud:(hud:Hud)=>void,private readonly onMenu:(page:'pause'|'time'|'weather')=>void){
  this.qa=new URLSearchParams(location.search).get('qa')==='1'
  this.audio=audioImports['./audio.ts']?.createAudio?.()??audioFallback
  this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  this.renderer.outputColorSpace=T.SRGBColorSpace
  this.renderer.toneMapping=T.AgXToneMapping
  this.renderer.toneMappingExposure=1.18
  this.renderer.shadowMap.type=T.PCFSoftShadowMap
  this.camera.rotation.order='YXZ'
  this.camera.add(this.ownedMount)
  this.load(buildFlagship,39641,'After the Rain')
  this.bind()
  if(this.qa) window.CANOPY_QA=Object.freeze({snapshot:()=>this.snapshot(),frames:()=>this.frameSamples.slice()})
  this.raf=requestAnimationFrame(this.frame)
 }
 get state(){return this.actions.state}
 get locked(){return document.pointerLockElement===this.canvas}
 get started(){return this.running}
 get isPaused(){return this.paused}
 private bind(){
  const signal=this.abort.signal,o={signal}
  window.addEventListener('resize',this.resize,o)
  window.addEventListener('keydown',this.keydown,o)
  window.addEventListener('keyup',this.keyup,o)
  window.addEventListener('blur',this.clear,o)
  window.addEventListener('focus',()=>{if(this.accepting())void this.audio.unlock().catch(()=>{})},o)
  document.addEventListener('visibilitychange',()=>{this.clear();this.previous=0;this.willRender=true;if(this.accepting())void this.audio.unlock().catch(()=>{})},o)
  document.addEventListener('pointerlockchange',()=>{
   if(!this.locked&&this.wasLocked){this.clear();if(this.running&&!this.paused)this.onMenu('pause')}
   this.wasLocked=this.locked;this.hud()
  },o)
  document.addEventListener('mousemove',e=>{if(this.locked&&this.accepting())this.look(e.movementX,e.movementY)},o)
  this.canvas.addEventListener('pointerdown',this.pointerdown,o)
  this.canvas.addEventListener('pointermove',this.pointermove,o)
  this.canvas.addEventListener('pointerup',this.pointerup,o)
  this.canvas.addEventListener('pointercancel',this.pointerup,o)
  this.canvas.addEventListener('lostpointercapture',this.pointerup,o)
  this.canvas.addEventListener('wheel',e=>{
   if(!this.accepting())return
   e.preventDefault();this.lens.wheel(-e.deltaY*(e.deltaMode===1?14:e.deltaMode===2?160:1))
  },{signal,passive:false})
  this.canvas.addEventListener('contextmenu',e=>{if(this.accepting())e.preventDefault()},o)
  this.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.lost=true;this.clear();this.hud()},o)
  this.canvas.addEventListener('webglcontextrestored',()=>{this.lost=false;this.previous=0;this.willRender=true;this.hud()},o)
 }
 private resize=()=>{
  const w=Math.max(1,this.canvas.clientWidth),h=Math.max(1,this.canvas.clientHeight),tier=QUALITY[this.settings.quality]
  this.renderer.setPixelRatio(Math.min(tier.cap,window.devicePixelRatio||1));this.renderer.setSize(w,h,false)
  this.renderer.shadowMap.enabled=tier.shadows
  this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.willRender=true
 }
 load(builder:CreateWorld,seed:number,name:string){
  const next=new T.Scene();let world:World|undefined,atmosphere:Atmosphere|undefined
  try{
   world=builder(next,seed)
   const controller=new Controller(world)
   const eyeY=controller.canStand(world.spawn.x,world.spawn.z,world.spawn.y)
   if(eyeY===null)throw new Error('The selected world has no walkable spawn.')
   world.spawn.y=eyeY
   atmosphere=skyImports['./atmosphere.ts']?.createAtmosphere?.(next,world,seed)
  }catch(error){atmosphere?.dispose();world?.dispose?.();releaseScene(next);throw error}
  const effects=new GameplayVisual(world)
  if(!atmosphere){
   next.background=new T.Color(0x395b76);next.fog=new T.FogExp2(0x577786,.013)
   const ambient=new T.HemisphereLight(0xb8daff,0x5f4533,2);next.add(ambient)
   const sun=new T.DirectionalLight(0xffdcb8,2);sun.position.set(-7,8,6);sun.castShadow=true
   Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:.4,far:45});sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.00016;sun.shadow.normalBias=.022;next.add(sun)
  }
  this.audio.release();this.audio.setLoop(false);this.wasLoop=false
  this.restoreCarriedMug();this.ownedMount.clear()
  this.retired?.()
  const previousScene=this.scene,previousSky=this.atmosphere,previousWorld=this.world,previousEffects=this.effects
  previousScene.remove(this.camera)
  // Retire after the first incoming render: Three's shared shadow-mapping
  // uniforms can rebind an outgoing texture during that transition.
  this.retired=()=>{previousSky?.dispose();previousWorld?.dispose?.();if(previousEffects)releaseScene(previousEffects.carry);releaseScene(previousScene)}
  this.scene=next;next.add(this.camera);this.world=world;this.atmosphere=atmosphere;this.name=name;this.seed=seed
  this.actions=new Actions(type=>this.audio.event(type))
  this.effects=effects;next.add(effects.group);this.ownedMount.add(effects.carry)
  this.controller=new Controller(world,side=>this.audio.footstep(side,this.controller.pose.y<-.4&&this.world.roof(this.controller.pose.x,this.controller.pose.z)===null?'soil':'wood',this.camera.position))
  this.baseArt.clear()
  for(const obj of Object.values(world.art))if(obj)this.baseArt.set(obj,{x:obj.position.x,y:obj.position.y,z:obj.position.z,rx:obj.rotation.x,ry:obj.rotation.y,rz:obj.rotation.z,sx:obj.scale.x,sy:obj.scale.y,sz:obj.scale.z,parent:obj.parent})
  this.panels.clear();this.ignore.clear()
  for(const key of ['fridgeDoor','door'] as const){
   const object=world.art[key],template=world.solids.find(b=>b.id===key)
   if(object&&template){
    const panel=new PanelCollider(object,template,key==='door'?'slide':'swing',Number(key==='door'?object.userData.slideX??.84:object.userData.swingY??1.13))
    this.panels.set(key,panel);this.ignore.add(key);world.solids.push(...panel.boxes)
   }
  }
  const desk=world.targets.find(t=>t.id==='desk');if(desk)this.audio.setMusicPosition?.(desk.position)
  this.contact=null;this.seating=null;this.seatBlend=0;this.mugHome=world.targets.find(t=>t.id==='mug')?.position.clone()
  this.lens.reset();this.clear();this.resize();this.willRender=true;this.hud()
 }
 go(lock=true){
  this.running=true;this.paused=false;this.canvas.focus({preventScroll:true})
  void this.audio.unlock().catch(()=>{})
  if(lock&&!matchMedia('(pointer: coarse)').matches&&!this.locked){
   try {const r=this.canvas.requestPointerLock?.();if(r)void r.catch(()=>{})}catch{}
  }
  this.willRender=true;this.hud()
 }
 pause(){
  this.paused=true
  if(this.locked) document.exitPointerLock()
  this.clear();this.willRender=true;this.hud()
 }
 set<K extends keyof Settings>(key:K,value:Settings[K]) {
  this.settings[key]=value
  if(key==='quality')this.resize()
  if(key==='muted')this.audio.setMuted(this.settings.muted)
  if((key==='master'||key==='music'||key==='weatherVolume')&&typeof value==='number')this.audio.setVolume?.(key==='weatherVolume'?'weather':key,value)
  if(key==='weather')this.refreshAtmosphere=5
  if(key==='keys'){this.input.clear();this.lens.clearHolds();this.controller.clear();this.releaseNotes()}
  this.willRender=true;this.hud()
 }
 reset(){
  if(this.state.seat&&!this.stand())return
  this.controller.reset(this.controller.lastSafe);this.lens.reset();this.clear();if(this.accepting())void this.audio.unlock().catch(()=>{});this.willRender=true;this.hud()
 }
 resetToEntry(){this.seating=null;this.actions.stand();this.controller.reset();this.lens.reset();this.clear();if(this.accepting())void this.audio.unlock().catch(()=>{});this.willRender=true;this.hud()}
 lensNudge(delta:number){this.lens.wheel(delta);this.willRender=true;this.hud()}
 sip(){const yes=this.actions.sip();if(yes){this.effects.sipStarted(this.settings.motion);this.hud()}return yes}
 cycleLoop(){this.actions.action('loop');this.willRender=true;this.hud()}
 pressNote(note:string,on:boolean){if(this.state.instrument&&this.state.seat==='desk')this.audio.note(note,on)}
 toggleInstrument(){this.actions.action('keys');if(!this.state.instrument)this.releaseNotes();this.willRender=true;this.hud()}
 interact(){
  if(!this.accepting())return false
  const target=this.contact,s=this.state,p=this.controller.pose
  if(this.actions.willStand(target?.id))return this.stand()
  if(!target)return false
  const wantsSeat=(target.id==='desk'&&s.hand!=='mug')||target.id==='hammock'||target.id==='chair'
  const closeOp=target.id==='door'&&s.doorOpen?'door':target.id==='fridge'&&s.fridgeOpen?'fridgeDoor':null
  let ok=!wantsSeat||!!target.seat
  if(closeOp){const panel=this.panels.get(closeOp);if(panel)ok=!panel.wouldCloseOnto(p);else{this.ignore.delete(closeOp);ok=this.controller.canStand(p.x,p.z,p.y,this.ignore)!==null;this.ignore.add(closeOp)}}
  const changed=this.actions.action(target.id,ok)
  if(changed&&wantsSeat&&target.seat){this.seating=target;this.controller.clear();p.yaw=target.seat.yaw;p.pitch=-.11}
  this.hud();return changed
 }
 private stand(){
  if(!this.state.seat)return false
  const seat=this.seating?.seat,p=this.controller.pose
  if(!seat)return this.actions.stand()
  const y=this.controller.canStand(seat.exitX,seat.exitZ,p.y,this.ignore)
  if(y===null){this.actions.say('The exit is blocked.');this.hud();return false}
  this.controller.reset({x:seat.exitX,y,z:seat.exitZ,yaw:p.yaw,pitch:p.pitch})
  this.actions.stand();this.releaseNotes();this.willRender=true;this.hud();return true
 }
 private accepting(){return this.running&&!this.paused&&!document.hidden&&!this.lost}
 private editable(event:Event){return (event.target instanceof HTMLElement)&&(event.target.matches('input,textarea,select,[contenteditable=true]'))}
 private keydown=(e:KeyboardEvent)=>{
  if(this.editable(e)||e.metaKey||e.ctrlKey||e.altKey)return
  if(!this.accepting())return
  if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();if(this.state.seat)this.stand();else this.onMenu('pause');return}
  if(this.state.seat==='desk'&&this.state.instrument&&!e.shiftKey&&NOTES[e.code]){
   e.preventDefault();if(e.repeat)return
   const note=NOTES[e.code];this.downNotes.set(e.code,note);this.audio.note(note,true);return
  }
  if(isMovement(this.settings.keys,e.code)){e.preventDefault();this.input.add(e.code);return}
  if(e.code===this.settings.keys.zoom){e.preventDefault();this.lens.hold('key',true);return}
  if(e.repeat)return
  if(e.code===this.settings.keys.interact){e.preventDefault();this.interact();return}
  switch(e.code) {
   case 'KeyF': if(this.sip())e.preventDefault();break
   case 'Equal':case 'NumpadAdd':this.lensNudge(90);break
   case 'Minus':case 'NumpadSubtract':this.lensNudge(-90);break
   case 'Digit0':this.lens.reset();break
   case 'KeyV':this.finder=!this.finder;this.hud();break
   case 'KeyH':this.hidden=!this.hidden;this.hud();break
   case 'KeyM':this.set('muted',!this.settings.muted);break
   case 'KeyT':this.onMenu('time');break
   case 'KeyG':this.onMenu('weather');break
   case 'KeyR':this.resetToEntry();break
   case 'Space':if(this.state.seat==='desk'){e.preventDefault();this.cycleLoop()}break
  }
 }
 private keyup=(e:KeyboardEvent)=>{
  this.input.delete(e.code)
  if(e.code===this.settings.keys.zoom)this.lens.hold('key',false)
  const n=this.downNotes.get(e.code);if(n){this.audio.note(n,false);this.downNotes.delete(e.code)}
 }
 private releaseNotes(){for(const n of this.downNotes.values())this.audio.note(n,false);this.downNotes.clear()}
 private clear=()=>{this.input.clear();this.touch.clear();this.dragId=null;this.lens.clearHolds();this.controller?.clear();this.releaseNotes();this.audio.release()}
 private look(x:number,y:number){const gain=.0022*this.settings.sensitivity/this.lens.magnification;this.controller.aim(-x*gain,-y*gain*(this.settings.invert?-1:1))}
 private pointerdown=(e:PointerEvent)=>{
  if(!this.accepting())return
  if(e.pointerType==='touch'){
   this.canvas.setPointerCapture(e.pointerId)
   this.touch.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,side:e.clientX<innerWidth*.46});return
  }
  if(e.button===2){e.preventDefault();this.lens.hold('mouse',true);this.canvas.setPointerCapture(e.pointerId);return}
  if(e.button===0&&!this.locked){this.canvas.setPointerCapture(e.pointerId);this.dragId=e.pointerId}
 }
 private pointermove=(e:PointerEvent)=>{
  if(!this.accepting())return
  const touch=this.touch.get(e.pointerId)
  if(touch){
   const other=[...this.touch.values()].find(t=>t!==touch)
   if(other&&other.side===touch.side){const prev=Math.hypot(touch.x-other.x,touch.y-other.y);this.lens.wheel((Math.hypot(e.clientX-other.x,e.clientY-other.y)-prev)*5)}
   else if(!touch.side)this.look(e.clientX-touch.x,e.clientY-touch.y)
   touch.x=e.clientX;touch.y=e.clientY
  }else if(this.dragId===e.pointerId&&!this.locked)this.look(e.movementX,e.movementY)
 }
 private pointerup=(e:PointerEvent)=>{if(e.button===2||e.type!=='pointerup')this.lens.hold('mouse',false);if(e.pointerId===this.dragId)this.dragId=null;this.touch.delete(e.pointerId)}
 private select(){
  let result:Target|null=null,best=Infinity
  this.camera.getWorldDirection(this.rayDir)
  const origin=this.camera.position,state=this.state
  for(const target of this.world.targets){
   if(target.id==='egg'&&!state.fridgeOpen)continue
   this.delta.copy(target.position).sub(origin)
   const depth=this.delta.dot(this.rayDir), dist=this.delta.length()
   if(depth<.08||dist>(state.seat?1.75:1.96))continue
   const dev=Math.sqrt(Math.max(0,dist*dist-depth*depth))
   if(dev>(target.radius??.24))continue
   const cost=dev*2+dist*.14
   if(cost>=best)continue
   this.seen.copy(this.delta).normalize()
   let obstructed=false
   for(const box of this.world.solids){
    if(box.id&&(this.ignore.has(box.id)||box.id===target.id||(target.id==='fridge'&&box.id==='moving:fridgeDoor')||(target.id==='door'&&box.id==='moving:door')||(target.id==='egg'&&state.fridgeOpen&&box.id==='fridge')))continue
    if(hitsBox(origin,this.seen,box,dist-.15)){obstructed=true;break}
   }
   if(!obstructed&&this.world.occluders?.length){
    this.ray.set(origin,this.seen);this.ray.far=dist-.11
    obstructed=this.ray.intersectObjects(this.world.occluders,true).some(hit=>hit.object!==target.object)
   }
   if(!obstructed){best=cost;result=target}
  }
  this.contact=result
 }
 private restoreCarriedMug(){
  const mug=this.world?.art.mug
  if(mug?.parent===this.ownedMount)this.baseArt.get(mug)?.parent?.add(mug)
 }
 private getArt(id:keyof World['art']){return this.world.art[id]}
 private paint(dt:number) {
  const s=this.state, get=this.getArt.bind(this), a=1-Math.exp(-dt*9), fx=this.effects.tick(dt,s,this.lens.magnification,this.settings.motion)
  const swing=get('fridgeDoor'),sliding=get('door'),fan=get('fanBlades'),hammock=get('hammockCloth')
  const priorSwing=swing?.rotation.y,priorSlide=sliding?.position.x
  if(swing){const b=this.baseArt.get(swing);if(b)swing.rotation.y+=(b.ry+(s.fridgeOpen?Number(swing.userData.swingY??1.13):0)-swing.rotation.y)*a}
  if(sliding){const b=this.baseArt.get(sliding);if(b)sliding.position.x+=(b.x+(s.doorOpen?Number(sliding.userData.slideX??.84):0)-sliding.position.x)*a}
  for(const [key,panel] of this.panels){
   panel.update()
   if(panel.overlaps(this.controller.pose)){
    if(key==='fridgeDoor'&&priorSwing!==undefined)panel.object.rotation.y=priorSwing
    if(key==='door'&&priorSlide!==undefined)panel.object.position.x=priorSlide
    panel.update()
   }
  }
  if(fan){const b=this.baseArt.get(fan);this.fanSpeed+=((s.fan?4.5:0)-this.fanSpeed)*(1-Math.exp(-dt*1.8));this.fanAngle=(this.fanAngle+this.fanSpeed*dt)%(2*Math.PI);if(b)fan.rotation.y=b.ry+this.fanAngle}
  if(hammock){const b=this.baseArt.get(hammock);if(b)hammock.rotation.z=b.rz+Math.sin(this.elapsed*2.2)*(s.seat==='hammock'?.045:.015)*this.settings.motion}
  const relight=(key:'fridgeLight'|'insideLamp'|'deckLamp',on:boolean)=>{
   const obj=get(key);if(!obj)return
   if(obj instanceof T.Light){const max=Number(obj.userData.onIntensity??(key==='fridgeLight'?7:12));obj.intensity+=((on?max:0)-obj.intensity)*a}
   else obj.visible=on
  }
  relight('fridgeLight',s.fridgeOpen);relight('insideLamp',s.insideLight);relight('deckLamp',s.deckLight)
  const liquid=get('eggLiquid')
  if(liquid){
   liquid.visible=!fx.cracking&&(s.egg==='raw'||s.egg==='cooked'||s.egg==='burnt')
   if(liquid instanceof T.Mesh && liquid.material instanceof T.MeshStandardMaterial){
    liquid.material.roughness=.14+Math.min(1,s.eggProgress)*.56
    liquid.material.color.set(s.egg==='burnt'?0xb68030:s.egg==='cooked'?0xf1bd56:0xe6a528)
   }
  }
  const plated=get('platedEgg');if(plated)plated.visible=s.egg==='served'
  const stream=get('coffeeStream');if(stream)stream.visible=s.brew==='pouring'
  const steam=get('steam');if(steam)steam.visible=s.heating&&liquid?.visible===true
  const kettleSteam=get('kettleSteam');if(kettleSteam)kettleSteam.visible=s.kettle==='heating'||s.kettle==='hot'
  const coffee=get('coffeeCarafe'),mug=get('mug'),mugLiquid=get('mugLiquid')
  if(coffee){const b=this.baseArt.get(coffee);coffee.visible=s.brew!=='empty';if(b)coffee.scale.y=b.sy*clamp(s.brewProgress,.06,1)}
  if(mugLiquid)mugLiquid.visible=s.mug==='full'
  if(mug){
   const base=this.baseArt.get(mug),focus=this.world.targets.find(t=>t.id==='mug')
   if(focus&&this.mugHome&&s.mugPlace!=='desk')focus.position.copy(this.mugHome)
   if(base&&s.mugPlace==='carried'){
    if(mug.parent!==this.ownedMount)this.ownedMount.add(mug)
    mug.position.set((.33-.15*fx.sipping)*fx.carryScale,(-.30+.14*fx.sipping)*fx.carryScale,-.69+.14*fx.sipping);mug.scale.set(base.sx*fx.carryScale,base.sy*fx.carryScale,base.sz*fx.carryScale);mug.rotation.set(.03-.83*fx.sipping,0,-.08)
   }else if(base){
    if(base.parent&&mug.parent!==base.parent)base.parent.add(mug)
    mug.position.set(base.x,base.y,base.z);mug.scale.set(base.sx,base.sy,base.sz);mug.rotation.set(base.rx,base.ry,base.rz)
    if(s.mugPlace==='desk'){
     const desk=this.world.targets.find(t=>t.id==='desk'), at=mug.userData.deskPosition
     if(at instanceof T.Vector3)mug.position.copy(at)
     else if(desk&&mug.parent)mug.position.copy(mug.parent.worldToLocal(this.delta.copy(desk.position).add(this.offset.set(-.28,.08,-.18))))
     if(focus){mug.getWorldPosition(focus.position);focus.position.y+=.065}
    }
   }
  }
 }
 private frame=(time:number)=>{
  if(this.disposed)return
  this.raf=requestAnimationFrame(this.frame)
  if(document.hidden||this.lost){this.previous=0;return}
  const raw=this.previous?(time-this.previous)/1000:0;this.previous=time
  const dt=clamp(raw,0,.075), active=this.accepting()
  if(this.qa&&active&&raw>0){if(this.frameSamples.length>=24000)this.frameSamples.splice(0,1200);this.frameSamples.push(Number((raw*1000).toFixed(3)))}
  this.fpsSample+=(raw>0&&raw<.2?(1/raw-this.fpsSample)*.025:0)
  const targetHour=this.settings.hour
  if(active&&this.settings.cycling)this.settings.hour=wrapHour(targetHour+dt/60)
  const dh=hourDelta(this.hour,this.settings.hour)
  if(Math.abs(dh)>.002)this.hour=wrapHour(this.hour+dh*(1-Math.exp(-dt/.88)))
  else this.hour=this.settings.hour
  this.refreshAtmosphere=Math.max(0,this.refreshAtmosphere-dt)
  const render=active||this.willRender||Math.abs(dh)>.003||this.refreshAtmosphere>0
  if(!render)return
  if(active){
   this.elapsed+=dt
   this.actions.tick(dt)
   const s=this.state
   this.ignore.clear()
   if(s.doorOpen||this.panels.has('door'))this.ignore.add('door')
   if(s.fridgeOpen||this.panels.has('fridgeDoor'))this.ignore.add('fridgeDoor')
   if(!s.seat){
    const j=[...this.touch.values()].find(t=>t.side)
    const xy=j?clamp((j.x-j.startX)/45,-1,1):0, zy=j?clamp((j.startY-j.y)/45,-1,1):0
    const held=movement(this.input,this.settings.keys)
    this.controller.advance(dt,held.side+xy,held.forward+zy,held.brisk,this.ignore)
   }
   this.lens.step(dt)
  }
  this.willRender=false
  const c=this.controller, p=c.pose, s=this.state, zoom=this.lens.magnification
  const bob=c.bobEnvelope*(s.seat?0:this.settings.motion/Math.pow(zoom,.65))
  const stride=Math.sin(c.phase), bounce=Math.abs(stride)-2/Math.PI
  const localX=Math.cos(p.yaw)*.018*stride*bob, localZ=-Math.sin(p.yaw)*.018*stride*bob
  this.eye.set(c.renderX()+localX,c.y+STANDING_EYE+.026*bounce*bob,c.renderZ()+localZ)
  const sit=this.seating?.seat
  this.seatBlend+=((s.seat&&sit?1:0)-this.seatBlend)*(1-Math.exp(-dt*8))
  if(sit&&this.seatBlend>.001)this.eye.lerp(this.offset.set(sit.x,sit.y+(s.seat==='hammock'?Math.sin(this.elapsed*2.2)*.021*this.settings.motion:0),sit.z),this.seatBlend)
  this.camera.position.copy(this.eye)
  this.camera.rotation.set(c.pitch+.0039*bounce*bob,p.yaw,-.009*stride*bob)
  const fov=verticalFov(this.settings.baseFov,zoom)
  if(Math.abs(this.camera.fov-fov)>EPS){this.camera.fov=fov;this.camera.updateProjectionMatrix()}
  this.camera.updateMatrixWorld()
  this.paint(active?dt:Math.max(dt,1/60))
  this.world.tick?.(active?dt:0,s)
  const roof=this.world.roof(p.x,p.z), atmosphere={dt:active?dt:Math.max(dt,1/60),elapsed:this.elapsed,hour:this.hour,weather:this.settings.weather,quality:this.settings.quality,noFlash:this.settings.noFlash,position:this.camera.position}
  this.atmosphere?.tick(atmosphere)
  const audio:AudioFrame={...atmosphere,yaw:p.yaw,sheltered:roof!==null&&roof>this.camera.position.y,zoomVelocity:active?this.lens.velocity:0,loop:s.loop,headphones:s.headphones,fan:s.fan,frying:s.heating&&['raw','cooked'].includes(s.egg),brewing:s.brew==='pouring'}
  if(active)this.audio.tick(audio)
  if(s.loop!==this.wasLoop){this.wasLoop=s.loop;this.audio.setLoop(s.loop)}
  if(active)this.select()
  try{this.renderer.render(this.scene,this.camera)}finally{const release=this.retired;this.retired=null;release?.()}
  if(time-this.hudAt>85){this.hudAt=time;this.hud()}
 }
 private hud(){
  const state=this.actions.state
  const hud:Hud={ready:true,paused:this.paused,hidden:this.hidden,finder:this.finder,target:this.actions.prompt(this.contact?.id),notice:this.settings.captions&&state.noticeAge>0?state.notice:'',hour:this.hour,weather:this.settings.weather,quality:this.settings.quality,mag:this.lens.magnification,locked:this.locked,seat:state.seat,instrument:state.instrument,loop:state.loop,headphones:state.headphones,hand:state.hand,muted:this.settings.muted,lost:this.lost,namedWorld:this.name}
  const stable=JSON.stringify({...hud,mag:Math.round(hud.mag*100)/100,hour:Math.round(hud.hour*60)/60})
  if(stable!==this.lastHud){this.lastHud=stable;this.onHud(hud)}
 }
 snapshot(){
  const r=this.renderer.info, c=this.controller
  const gl=this.renderer.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info')
  return {build:'canopy-0.1.0',flagship:HAS_FLAGSHIP,world:this.name,seed:this.seed,active:this.accepting(),locked:this.locked,pose:{...c.pose},camera:{x:this.camera.position.x,y:this.camera.position.y,z:this.camera.position.z},fov:this.camera.fov,mag:this.lens.magnification,speed:c.speed,feet:c.footCount,bob:c.bobEnvelope,lookTarget:this.contact?.id??null,hour:this.hour,quality:this.settings.quality,weather:this.settings.weather,stations:this.world.targets.map(({id,position})=>({id,x:position.x,y:position.y,z:position.z})),settings:{...this.settings,keys:{...this.settings.keys}},actions:{...this.actions.state},held:[...this.input],stats:{drawCalls:r.render.calls,triangles:r.render.triangles,geometries:r.memory.geometries,textures:r.memory.textures,fps:Math.round(this.fpsSample),width:this.canvas.width,height:this.canvas.height,dpr:this.renderer.getPixelRatio(),renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)}}
 }
 dispose(){
  this.retired?.();this.retired=null;this.disposed=true;cancelAnimationFrame(this.raf);this.abort.abort();this.clear();this.audio.dispose();this.atmosphere?.dispose();this.restoreCarriedMug();this.world?.dispose?.();releaseScene(this.effects.carry);this.ownedMount.clear();releaseScene(this.scene);this.renderer.dispose();if(this.qa)delete window.CANOPY_QA
 }
}
