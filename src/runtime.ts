import * as T from 'three'
import { Keybed,recipeSeconds } from './performance'
import { TouchDeck } from './travel'
import { MouseLook } from './mouse-look'
import { SCENES, type SceneName } from './scene-presets'
import { nextStep, trailBend, wayfinding, type Walk } from './guide'
import { Controller, STANDING_EYE, wrapHour, hourDelta } from './controller'
import { Lens, verticalFov } from './lens'
import { Reach, Press } from './reach'
import { stationCue, type StationCue } from './station-cue'
import { Actions } from './actions'
import { GameplayVisual } from './gameplay-visual'
import { PanelCollider } from './panel-collision'
import { DEFAULT_KEYS, isMovement, movement, type Keys } from './bindings'
import { blockout } from './blockout'
import type { Atmosphere, AudioFrame, GameAudio, GameState, Quality, Target, Weather, World } from './contracts'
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
export type GuideHud={title:string;progress?:number;distance?:string;turn?:number;cue?:string;marker?:{left:number,top:number}}
const lookKeys=new Set(['BracketLeft','BracketRight','Comma','Period'])
export type Hud={
 touch:boolean;stick:TouchDeck['stick'];walk:Walk|null;guide:GuideHud|null;canSip:boolean;hasGuide:boolean;notes:string[];
 ready:boolean, paused:boolean, hidden:boolean, finder:boolean, target:string, targetCue:StationCue|null, hover:{label:string;cue:StationCue|null}|null, notice:string, hour:number, weather:Weather, quality:Quality,
 mag:number, locked:boolean, mouseLook:MouseLook['mode'], lockSupported:boolean, seat:string|null, instrument:boolean, loop:boolean, headphones:boolean, hand:string, muted:boolean, lost:boolean, namedWorld:string
}
export type Settings={hour:number,weather:Weather,quality:Quality,cycling:boolean,noFlash:boolean,motion:number,sensitivity:number,invert:boolean,baseFov:number,muted:boolean,captions:boolean,scale:number,keys:Keys,master:number,weatherVolume:number,music:number}
export type Snapshot=ReturnType<Runtime['snapshot']>
declare global {interface Window {CANOPY_QA?:Readonly<{snapshot:()=>Snapshot;frames:()=>number[]}>}}
const liquidInPan=(egg:GameState['egg'])=>egg==='raw'||egg==='cooked'||egg==='turning'||egg==='overeasy'
const audioFallback:GameAudio={unlock:async()=>{},tick(){},footstep(){},event(){},note(){},setLoop(){},setMuted(){},release(){},dispose(){}}
export const initialSettings=():Settings=>({hour:SCENES.cerah.hour,weather:SCENES.cerah.weather,quality:'Balanced',cycling:false,noFlash:window.matchMedia('(prefers-reduced-motion: reduce)').matches,motion:window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:1,sensitivity:1,invert:false,baseFov:68,muted:false,captions:true,scale:1,keys:{...DEFAULT_KEYS},master:.74,weatherVolume:1,music:.73})
function releaseScene(root:T.Object3D){
 const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>(),textures=new Set<T.Texture>()
 root.traverse(o=>{
  if(o instanceof T.Mesh || o instanceof T.Line || o instanceof T.Points){
   if(o instanceof T.InstancedMesh)o.dispose()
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
 private readonly keys=new Keybed((note,on)=>{
  this.audio.note(note,on);this.world.key?.(note,on)
 })
 private readonly touch=new TouchDeck()
 private touchMode=matchMedia('(pointer: coarse)').matches
 private readonly mouse=new MouseLook()
 private readonly captures=new Set<number>()
 private focused=true
 private walk:Walk|null=null
 private readonly marker=new T.Vector3()
 private readonly reach=new Reach()
 private readonly press=new Press()
 private hoverPoint:{x:number,y:number}|null=null
 private hoverTarget:Target|null=null
 private readonly delta=new T.Vector3()
 private readonly offset=new T.Vector3()
 private readonly eye=new T.Vector3()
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
 constructor(private readonly canvas:HTMLCanvasElement,private readonly onHud:(hud:Hud)=>void,private readonly onMenu:(page:'pause'|'time'|'weather'|'guide'|'help')=>void){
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
  window.addEventListener('blur',()=>{this.focused=false;this.suspendInput(true)},o)
  window.addEventListener('focus',()=>{
   this.focused=true;this.previous=0;this.willRender=true
   if(this.accepting())void this.audio.unlock().catch(()=>{})
  },o)
  document.addEventListener('visibilitychange',()=>{
   this.suspendInput(document.hidden)
   if(this.accepting())void this.audio.unlock().catch(()=>{})
  },o)
  document.addEventListener('pointerlockchange',()=>{
   this.resetPress()
   const wasLocked=this.mouse.mode==='locked'
   if(this.locked&&!this.accepting())this.mouse.release()
   if(!this.mouse.changed(this.locked))document.exitPointerLock()
   if(wasLocked&&!this.locked)this.clear()
   this.hud()
  },o)
  document.addEventListener('pointerlockerror',()=>{
   this.mouse.reject();this.hud()
  },o)
  document.addEventListener('mousemove',e=>{
   if(!this.locked||!this.accepting())return
   const change=this.mouse.relative(e.movementX,e.movementY)
   if(change)this.look(...change)
  },o)
  this.canvas.addEventListener('blur',()=>{if(this.running)this.suspendInput()},o)
  this.canvas.addEventListener('pointerdown',this.pointerdown,o)
  this.canvas.addEventListener('pointermove',this.pointermove,o)
  this.canvas.addEventListener('pointerleave',()=>this.resetPress(),o)
  this.canvas.addEventListener('pointerup',this.pointerup,o)
  this.canvas.addEventListener('pointercancel',this.pointerup,o)
  this.canvas.addEventListener('lostpointercapture',this.pointerup,o)
  this.canvas.addEventListener('wheel',e=>{
   if(!this.accepting())return
   this.resetPress();e.preventDefault();this.lens.wheel(-e.deltaY*(e.deltaMode===1?14:e.deltaMode===2?160:1))
  },{signal,passive:false})
  this.canvas.addEventListener('contextmenu',e=>{if(this.accepting())e.preventDefault()},o)
  this.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.lost=true;this.suspendInput(true)},o)
  this.canvas.addEventListener('webglcontextrestored',()=>{this.lost=false;this.scene.userData.relight=true;this.previous=0;this.willRender=true;if(this.accepting())void this.audio.unlock().catch(()=>{});this.hud()},o)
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
  this.controller=new Controller(world,side=>{
   const {x,y,z}=this.controller.pose
   const tread=this.hasGuide&&Math.abs(x)<.69&&z>=0&&z<4.49
   this.audio.footstep(side,!tread&&y<-.4&&this.world.roof(x,z)===null?'soil':'wood',this.camera.position)
  })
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
  this.walk=null;this.hidden=false;this.contact=null;this.seating=null;this.seatBlend=0;this.mugHome=world.targets.find(t=>t.id==='mug')?.position.clone()
  this.lens.reset();this.clear();this.resize();this.willRender=true;this.hud()
 }
 get hasGuide(){return this.world.targets.some(t=>t.id==='fridge')}
 guideTo(walk:Walk|null){this.walk=this.hasGuide?walk:null;this.hidden=false;this.hud()}
 useTouch(touch:boolean){
  if(touch===this.touchMode)return
  this.touchMode=touch
  if(touch)this.suspendInput()
  this.hud()
 }
 private guide():GuideHud|null{
  if(!this.walk)return null
  const task=nextStep(this.walk,this.state)
  const at=this.world.targets.find(t=>t.id===task.id)?.position
  const bend=this.state.seat?null:trailBend(this.camera.position,this.walk,at)
  const pos=bend??at,focused=!!task.id&&this.contact?.id===task.id
  if(!pos)return {title:this.walk==='garden'&&!this.state.seat?'Garden reached · pause and listen':task.text}
  const guide=wayfinding(this.camera.position,pos,this.controller.pose.yaw,this.controller.pitch,focused)
  const target=this.marker.set(pos.x,pos.y,pos.z).project(this.camera)
  const visible=target.z<1&&target.z> -1&&Math.abs(target.x)<.95&&Math.abs(target.y)<.93
  const direct=visible&&!bend&&!focused&&!this.locked&&!this.state.seat&&task.id&&
   this.reach.pick(this.camera,this.world,this.state,this.ignore,target.x,target.y)?.id===task.id
  return {
   ...guide,title:task.text,
   cue:direct?(this.touchMode?'Tap the ring':'Click the ring'):bend&&Math.abs(guide.turn)<=14?(this.walk==='garden'?'Walk ahead':this.camera.position.y<.9?'Return by the stairs':'Follow the aisle'):guide.cue,
   progress:task.progress,
   marker:visible&&!focused?{left:Math.round((target.x+1)*500)/10,top:Math.round((1-target.y)*500)/10}:undefined
  }
 }
 go(){
  this.running=true;this.paused=false;this.canvas.focus({preventScroll:true})
  void this.audio.unlock().catch(()=>{})
  this.willRender=true;this.hud()
 }
 toggleMouseLock(){
  if(this.locked){this.suspendInput();return}
  if(!this.accepting()||this.touchMode)return
  this.canvas.focus({preventScroll:true})
  const ticket=this.mouse.request()
  if(ticket===null)return
  const failed=()=>{this.mouse.deny(ticket);this.hud()}
  try{
   const request=this.canvas.requestPointerLock
   if(typeof request==='function'){const result=request.call(this.canvas);if(result)void result.catch(failed)}
   else failed()
  }catch{failed()}
  this.hud()
 }
 private suspendInput(quiet=false){
  this.mouse.release()
  this.clear()
  if(quiet)this.audio.release()
  if(this.locked)document.exitPointerLock()
  this.previous=0;this.willRender=true;this.hud()
 }
 pause(){this.paused=true;this.suspendInput(true)}
 chooseScene(id:SceneName){
  const preset=SCENES[id]
  this.settings.hour=preset.hour;this.settings.weather=preset.weather;this.settings.cycling=false
  if(!this.settings.motion)this.hour=preset.hour
  this.refreshAtmosphere=5;this.willRender=true;this.hud()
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
 pressNote(note:string,on:boolean,source='pad:'+note){
  if(!on)this.keys.release(source)
  else if(this.accepting()&&this.state.instrument&&this.state.seat==='desk')this.keys.press(source,note)
  this.hud()
 }
 toggleInstrument(){this.actions.action('keys');if(!this.state.instrument)this.releaseNotes();this.willRender=true;this.hud()}
 interact(target=this.contact){
  if(!this.accepting())return false
  const s=this.state,p=this.controller.pose
  if(this.actions.willStand(target?.id))return this.stand()
  if(!target)return false
  const wantsSeat=(target.id==='desk'&&s.hand!=='mug')||target.id==='hammock'||target.id==='chair'
  const closeOp=target.id==='door'&&s.doorOpen?'door':target.id==='fridge'&&s.fridgeOpen?'fridgeDoor':null
  let ok=!wantsSeat||!!target.seat
  if(closeOp){const panel=this.panels.get(closeOp);if(panel)ok=!panel.wouldCloseOnto(p);else{this.ignore.delete(closeOp);ok=this.controller.canStand(p.x,p.z,p.y,this.ignore)!==null;this.ignore.add(closeOp)}}
  const changed=this.actions.action(target.id,ok)
  if(!s.instrument)this.releaseNotes()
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
 private accepting(){return this.running&&!this.paused&&!document.hidden&&!this.lost&&this.focused}
 private editable(event:Event){return (event.target instanceof HTMLElement)&&(event.target.matches('input,textarea,select,[contenteditable=true]'))}
 private keydown=(e:KeyboardEvent)=>{
  if(e.defaultPrevented||this.editable(e)||e.metaKey||e.ctrlKey||e.altKey)return
  if(!this.accepting())return
  if(e.code==='Tab'){
   if(this.locked||this.mouse.mode==='pending')this.suspendInput()
   return
  }
  if(e.repeat)return // native repeats after blur must not re-arm held keys
  this.useTouch(false)
  if(lookKeys.has(e.code)){e.preventDefault();this.input.add(e.code);return}
  if(e.code==='Slash'){e.preventDefault();this.onMenu(this.hasGuide?'guide':'help');return}
  if(e.code==='Escape'&&(this.locked||this.mouse.mode==='pending')){this.suspendInput();return}
  if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();if(this.state.seat)this.stand();else this.onMenu('pause');return}
  if(this.state.seat==='desk'&&this.state.instrument&&!e.shiftKey&&NOTES[e.code]){
   e.preventDefault();this.pressNote(NOTES[e.code],true,e.code);return
  }
  if(isMovement(this.settings.keys,e.code)){e.preventDefault();this.input.add(e.code);return}
  if(e.code===this.settings.keys.zoom){e.preventDefault();this.lens.hold('key',true);return}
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
   case 'Space':if(this.state.seat==='desk'&&e.target===this.canvas){e.preventDefault();this.cycleLoop()}break
  }
 }
 private keyup=(e:KeyboardEvent)=>{
  this.input.delete(e.code)
  if(e.code===this.settings.keys.zoom)this.lens.hold('key',false)
  if(NOTES[e.code])this.pressNote(NOTES[e.code],false,e.code)
 }
 private releaseNotes(){this.keys.clear()}
 private capture(id:number){
  try{this.canvas.setPointerCapture(id);this.captures.add(id)}catch{/* local drag still works without capture */}
 }
 private clear=()=>{
  this.resetPress();this.input.clear();this.touch.clear();for(const id of this.captures){
   this.mouse.end(id)
   if(this.canvas.hasPointerCapture(id))this.canvas.releasePointerCapture(id)
  }
  this.captures.clear();this.lens.clearHolds();this.controller?.clear();this.releaseNotes()
 }
 private look(x:number,y:number){const gain=.0022*this.settings.sensitivity/this.lens.magnification;this.controller.aim(-x*gain,-y*gain*(this.settings.invert?-1:1))}
 private pointerdown=(e:PointerEvent)=>{
  if(!this.accepting())return
  this.useTouch(e.pointerType==='touch')
  this.canvas.focus({preventScroll:true})
  this.clearHover()
  const hit=this.captures.size||this.locked||this.mouse.mode==='pending'?null:this.atPointer(e.clientX,e.clientY)
  this.press.begin(e,hit,this.actions.prompt(hit?.id))
  if(e.pointerType==='touch'){
   this.capture(e.pointerId)
   this.touch.start(e.pointerId,e.clientX,e.clientY,this.canvas.clientWidth)
   this.hud();return
  }
  if(e.button===2){e.preventDefault();this.lens.hold('mouse',true);if(!this.locked)this.capture(e.pointerId);return}
  if(e.button===0&&!this.locked){this.capture(e.pointerId);this.mouse.start(e.pointerId,e.clientX,e.clientY)}
 }
 private pointermove=(e:PointerEvent)=>{
  if(!this.accepting())return
  this.press.move(e)
  // Don't let slight button jitter walk or steer a player intending to tap.
  if(this.press.active)return
  if(!this.locked&&!e.buttons&&e.pointerType==='mouse')this.hoverAt(e)
  if(e.pointerType==='touch'){
   const {lookX,lookY,pinch}=this.touch.move(e.pointerId,e.clientX,e.clientY)
   if(pinch)this.lens.wheel(pinch*5)
   else if(lookX||lookY)this.look(lookX*3.25,lookY*3.25)
  }else if(!this.locked){
   if(!(e.buttons&2))this.lens.hold('mouse',false)
   if(!(e.buttons&1)){this.mouse.end(e.pointerId);return}
   const change=this.mouse.drag(e.pointerId,e.clientX,e.clientY)
   if(change)this.look(...change)
  }
 }
 private pointerup=(e:PointerEvent)=>{
  if(e.type!=='pointerup'||!e.buttons)this.captures.delete(e.pointerId)
  const hit=this.press.active&&this.accepting()&&!this.locked?this.atPointer(e.clientX,e.clientY):null
  const target=this.press.end(e,hit,this.actions.prompt(hit?.id))
  if(target)this.interact(target)
  if(e.pointerType==='mouse'&&e.type==='pointerup'&&!this.locked)this.hoverAt(e)
  if(e.pointerType==='touch'){this.touch.end(e.pointerId);this.hud();return}
  if(e.button===2||e.type!=='pointerup'||!(e.buttons&2))this.lens.hold('mouse',false)
  if(e.type!=='pointerup'||!(e.buttons&1))this.mouse.end(e.pointerId)
 }
 private hoverAt(e:PointerEvent){
  this.hoverPoint={x:e.clientX,y:e.clientY}
  // The label follows the free mouse without making React redraw on every pixel.
  const style=this.canvas.parentElement?.style
  style?.setProperty('--hand-x',e.clientX+'px')
  style?.setProperty('--hand-y',e.clientY+'px')
 }
 private clearHover(){
  this.hoverPoint=null;this.hoverTarget=null;this.canvas.style.cursor=''
 }
 private resetPress(){this.press.cancel();this.clearHover()}
 private atPointer(x:number,y:number){
  const r=this.canvas.getBoundingClientRect()
  if(!r.width||!r.height)return null
  const hit=this.reach.pick(this.camera,this.world,this.state,this.ignore,2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height)
  return hit&&!this.actions.willStand(hit.id)?hit:null
 }
 private select(){
  const prev=this.contact,prior=this.hoverTarget
  this.contact=this.reach.pick(this.camera,this.world,this.state,this.ignore)
  const mouse=this.hoverPoint
  this.hoverTarget=mouse&&!this.locked?this.atPointer(mouse.x,mouse.y):null
  if(prior!==this.hoverTarget)this.canvas.style.cursor=this.hoverTarget?'pointer':''
  return prev!==this.contact||prior!==this.hoverTarget
 }
 private restoreCarriedMug(){
  const mug=this.world?.art.mug
  if(mug?.parent===this.ownedMount)this.baseArt.get(mug)?.parent?.add(mug)
 }
 private getArt(id:keyof World['art']){return this.world.art[id]}
 private paint(dt:number) {
  const s=this.state, get=this.getArt.bind(this), a=1-Math.exp(-dt*9), fx=this.effects.tick(dt,s,this.lens.magnification,this.settings.motion,this.camera.aspect,this.camera.fov,s.seat?0:Math.sin(this.controller.phase)*this.controller.bobEnvelope*this.settings.motion)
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
  if((priorSlide!==undefined&&Math.abs(sliding!.position.x-priorSlide)>.001)||(priorSwing!==undefined&&Math.abs(swing!.rotation.y-priorSwing)>.001)||this.fanSpeed>.1)this.scene.userData.relight=true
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
   liquid.visible=!fx.cracking&&s.egg!=='none'&&s.egg!=='served'
  }
  const plated=get('platedEgg');if(plated)plated.visible=s.egg==='served'
  const stream=get('coffeeStream');if(stream)stream.visible=s.brew==='pouring'||s.brew==='blooming'
  const steam=get('steam');if(steam)steam.visible=s.heating&&liquid?.visible===true
  const kettleSteam=get('kettleSteam');if(kettleSteam)kettleSteam.visible=(s.kettle==='heating'&&s.kettleProgress>.55)||s.kettle==='hot'
  const coffee=get('coffeeCarafe'),mug=get('mug'),mugLiquid=get('mugLiquid')
  if(coffee){const b=this.baseArt.get(coffee);coffee.visible=s.brew!=='empty';if(b)coffee.scale.y=b.sy*clamp(s.brewProgress,.06,1)}
  if(mugLiquid)mugLiquid.visible=s.mug==='full'
  if(mug){
   const base=this.baseArt.get(mug),focus=this.world.targets.find(t=>t.id==='mug')
   if(focus&&this.mugHome&&s.mugPlace!=='desk')focus.position.copy(this.mugHome)
   if(base&&s.mugPlace==='carried'){
    if(mug.parent!==this.ownedMount)this.ownedMount.add(mug)
    mug.position.set(fx.mugX-.15*fx.sipping*fx.carryScale,fx.mugY+.14*fx.sipping*fx.carryScale,-.69+.14*fx.sipping);mug.scale.set(base.sx*fx.carryScale,base.sy*fx.carryScale,base.sz*fx.carryScale);mug.rotation.set(.03-.83*fx.sipping,0,-.08)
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
  if(Math.abs(dh)>.002)this.hour=wrapHour(this.hour+dh*(1-Math.exp(-Math.min(.35,raw)/.58)))
  else this.hour=this.settings.hour
  this.refreshAtmosphere=Math.max(0,this.refreshAtmosphere-dt)
  const render=active||this.willRender||Math.abs(dh)>.003||this.refreshAtmosphere>0
  if(!render)return
  if(active){
   this.elapsed+=dt
   this.actions.tick(recipeSeconds(raw))
   const s=this.state
   this.ignore.clear()
   if(s.doorOpen||this.panels.has('door'))this.ignore.add('door')
   if(s.fridgeOpen||this.panels.has('fridgeDoor'))this.ignore.add('fridgeDoor')
   const turn=Number(this.input.has('BracketRight'))-Number(this.input.has('BracketLeft'))
   const tilt=Number(this.input.has('Comma'))-Number(this.input.has('Period'))
   if(turn||tilt)this.look(turn*dt*715,tilt*dt*492)
   if(!s.seat){
    const {side:xy,forward:zy}=this.touch.walk()
    const held=movement(this.input,this.settings.keys)
    this.controller.advance(dt,held.side+xy,held.forward+zy,held.brisk,this.ignore)
    if(this.controller.speed>.1)this.state.listen=0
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
  this.scene.userData.foliageMotion=clamp(this.settings.motion,0,1)
  this.world.tick?.(active?dt:0,s)
  const roof=this.world.roof(p.x,p.z), atmosphere={dt:active?dt:Math.max(dt,1/60),elapsed:this.elapsed,hour:this.hour,weather:this.settings.weather,quality:this.settings.quality,noFlash:this.settings.noFlash,motion:this.settings.motion,position:this.camera.position}
  this.atmosphere?.tick(atmosphere)
  const audio:AudioFrame={...atmosphere,listen:s.listen,yaw:p.yaw,sheltered:roof!==null&&roof>this.camera.position.y,zoomVelocity:active?this.lens.velocity:0,loop:s.loop,headphones:s.headphones,fan:s.fan,frying:s.heating&&liquidInPan(s.egg),brewing:s.brew==='pouring'||s.brew==='blooming'}
  if(active)this.audio.tick(audio)
  if(s.loop!==this.wasLoop){this.wasLoop=s.loop;this.audio.setLoop(s.loop)}
  const focusChanged=active&&this.select()
  try{this.renderer.render(this.scene,this.camera)}finally{const release=this.retired;this.retired=null;release?.()}
  if(focusChanged||time-this.hudAt>64){this.hudAt=time;this.hud()}
 }
 private hud(){
  const state=this.actions.state
  const hud:Hud={notes:this.keys.active,touch:this.touchMode,stick:this.touch.stick,walk:this.walk,guide:this.guide(),hasGuide:this.hasGuide,
   canSip:state.hand==='mug'&&state.mug==='full',ready:true,paused:this.paused,hidden:this.hidden,finder:this.finder,target:this.actions.prompt(this.contact?.id),
   targetCue:this.actions.willStand(this.contact?.id)?null:stationCue(state,this.contact?.id),
   hover:this.hoverTarget&&this.hoverTarget!==this.contact&&!this.touchMode?{label:this.actions.prompt(this.hoverTarget.id),cue:stationCue(state,this.hoverTarget.id)}:null,
   notice:this.settings.captions&&state.noticeAge>0?state.notice:'',hour:this.hour,weather:this.settings.weather,quality:this.settings.quality,mag:this.lens.magnification,locked:this.locked,mouseLook:this.mouse.mode,lockSupported:typeof this.canvas.requestPointerLock==='function',seat:state.seat,instrument:state.instrument,loop:state.loop,headphones:state.headphones,hand:state.hand,muted:this.settings.muted,lost:this.lost,namedWorld:this.name}
  const stable=JSON.stringify({...hud,mag:Math.round(hud.mag*100)/100,hour:Math.round(hud.hour*60)/60})
  if(stable!==this.lastHud){this.lastHud=stable;this.onHud(hud)}
 }
 snapshot(){
  const r=this.renderer.info, c=this.controller
  const gl=this.renderer.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info')
  return {build:'canopy-0.4.0',flagship:HAS_FLAGSHIP,world:this.name,seed:this.seed,active:this.accepting(),locked:this.locked,pose:{...c.pose},camera:{x:this.camera.position.x,y:this.camera.position.y,z:this.camera.position.z},fov:this.camera.fov,mag:this.lens.magnification,speed:c.speed,feet:c.footCount,bob:c.bobEnvelope,lookTarget:this.contact?.id??null,hour:this.hour,quality:this.settings.quality,weather:this.settings.weather,stations:this.world.targets.map(({id,position})=>({id,x:position.x,y:position.y,z:position.z})),settings:{...this.settings,keys:{...this.settings.keys}},actions:{...this.actions.state},held:[...this.input],stats:{drawCalls:r.render.calls,triangles:r.render.triangles,geometries:r.memory.geometries,textures:r.memory.textures,fps:Math.round(this.fpsSample),width:this.canvas.width,height:this.canvas.height,dpr:this.renderer.getPixelRatio(),renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)}}
 }
 dispose(){
  this.retired?.();this.retired=null;this.disposed=true;cancelAnimationFrame(this.raf);this.abort.abort();this.mouse.release();if(this.locked)document.exitPointerLock();this.clear();this.audio.dispose();this.atmosphere?.dispose();this.restoreCarriedMug();this.world?.dispose?.();releaseScene(this.effects.carry);this.ownedMount.clear();releaseScene(this.scene);this.renderer.dispose();if(this.qa)delete window.CANOPY_QA
 }
}
