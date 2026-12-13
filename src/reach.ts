import * as T from 'three'
import type {Box,GameState,Target,World} from './contracts'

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

/** One selector for reticle, mouse and touch. Only the ray differs, never reach or occlusion. */
export class Reach {
 private readonly seen=new T.Vector3()
 private readonly delta=new T.Vector3()
 private readonly rayDir=new T.Vector3()
 private readonly ray=new T.Raycaster()
 pick(camera:T.PerspectiveCamera,world:World,state:GameState,ignore:ReadonlySet<string>,x=0,y=0){
  let result:Target|null=null,best=Infinity
  if(!Number.isFinite(x+y)||Math.abs(x)>1||Math.abs(y)>1)return null
  const origin=camera.position
  this.rayDir.set(x,y,.5).unproject(camera).sub(origin).normalize()
  for(const target of world.targets){
   if(target.id==='egg'&&(!state.fridgeOpen||state.hand==='egg'||state.egg!=='none'))continue
   this.delta.copy(target.position).sub(origin)
   const depth=this.delta.dot(this.rayDir), dist=this.delta.length()
   if(depth<.08||dist>(state.seat?1.75:1.96))continue
   const dev=Math.sqrt(Math.max(0,dist*dist-depth*depth))
   if(dev>(target.radius??.24))continue
   const cost=dev*2+dist*.14
   if(cost>=best)continue
   this.seen.copy(this.delta).normalize()
   let obstructed=false
   for(const box of world.solids){
    if(box.id&&(ignore.has(box.id)||box.id===target.id||(target.id==='fridge'&&box.id==='moving:fridgeDoor')||(target.id==='door'&&box.id==='moving:door')||(target.id==='egg'&&state.fridgeOpen&&box.id==='fridge')))continue
    if(hitsBox(origin,this.seen,box,dist-.15)){obstructed=true;break}
   }
   if(!obstructed&&world.occluders?.length){
    this.ray.set(origin,this.seen);this.ray.far=dist-.11
    obstructed=this.ray.intersectObjects(world.occluders,true).some(hit=>hit.object!==target.object)
   }
   if(!obstructed){best=cost;result=target}
  }
  return result
 }
}

type Gesture=Pick<PointerEvent,'pointerId'|'clientX'|'clientY'|'timeStamp'|'pointerType'|'button'|'buttons'|'isPrimary'|'type'>
/** A drag that returns to its origin is still a drag. A pinch has no surviving tap. */
export class Press {
 private hold:{target:Target,start:Gesture,intent:string}|null=null
 get active(){return !!this.hold}
 begin(e:Gesture,target:Target|null,intent=''){
  this.hold=!this.hold&&e.isPrimary&&e.button===0&&e.buttons===1&&target?{target,start:e,intent}:null
 }
 cancel(){this.hold=null}
 move(e:Gesture){
  const start=this.hold?.start
  if(!start)return
  if(!e.isPrimary||(e.type==='pointermove'&&e.buttons!==1)||e.pointerId!==start.pointerId||e.pointerType!==start.pointerType||e.buttons>1||
   e.timeStamp-start.timeStamp>440||Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)>(start.pointerType==='touch'?12:7))
   this.cancel()
 }
 end(e:Gesture,hit:Target|null,intent=''){
  this.move(e)
  const act=e.type==='pointerup'&&e.button===0&&e.buttons===0&&this.hold?.target===hit&&this.hold.intent===intent
  this.cancel()
  return act?hit:null
 }
}
