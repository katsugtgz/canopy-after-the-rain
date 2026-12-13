import type { Vector3 } from 'three'
import { BLOOM_END } from './kitchen-coffee'
import type { GameState,TargetId } from './contracts'

export const walks=[
 ['breakfast','Cook an egg','From fridge to plate · sunny or over-easy'],
 ['coffee','Brew a coffee','A quiet pour-over by the window'],
 ['music','Play the keys','Take a seat at the music desk'],
 ['hammock','Watch the trees','Find a still spot above the garden'],
 ['garden','Walk downstairs','Follow the steps into the rain'],
] as const
export type Walk=typeof walks[number][0]
type Step={id:TargetId|null;text:string;progress?:number}
export function nextStep(walk:Walk,s:GameState):Step {
 if(walk==='hammock'&&s.seat==='hammock')return {id:null,text:'At rest · look out over the garden'}
 if(walk==='music'&&s.seat==='desk')return s.instrument?{id:null,text:'Play a phrase · or start a loop'}:{id:'keys',text:'Power the keys'}
 if(s.seat)return {id:null,text:'Stand up to keep walking'}
 if(walk==='music')return {id:'desk',text:s.hand==='mug'?'Rest the mug on the desk':'Sit at the music desk'}
 if(walk==='hammock')return {id:'hammock',text:'Rest in the hammock'}
 if(walk==='garden')return {id:null,text:'Take the stairs to the garden'}
 if(walk==='breakfast'){
  switch(s.egg){
   case 'none':
    if(s.hand==='mug')return {id:'mug',text:'Put the mug down first'}
    if(s.hand==='egg')return {id:'pan',text:'Crack the egg into the pan'}
    return s.fridgeOpen?{id:'egg',text:'Take a fresh egg'}:{id:'fridge',text:'Open the refrigerator'}
   case 'turning':case 'raw':
    if(!s.heating)return {id:'stove',text:'Switch on the cooktop'}
    return {id:'pan',text:s.egg==='raw'?'Watch the white set':'Watch the second side',progress:s.eggProgress}
   case 'cooked':return {id:'plate',text:'Serve sunny-side up or turn in pan'}
   case 'overeasy':return {id:'plate',text:'Plate the over-easy egg'}
   case 'served':return {id:null,text:'Breakfast served · clear plate to repeat'}
   case 'burnt':return {id:'plate',text:'Discard the egg at the plate'}
  }
 }
 if(s.hand==='egg')return {id:'pan',text:'Put the egg in the pan first'}
 if(s.mug==='full')return s.hand==='mug'?{id:null,text:'Sip your coffee'}:{id:'mug',text:'Pick up the warm mug'}
 if(s.brew==='ready'&&s.mugPlace==='desk')return {id:'mug',text:'Fetch your mug from the desk'}
 if(s.brew==='ready')return {id:'brewer',text:'Pour coffee into the mug'}
 if(s.brew==='pouring')return {id:'brewer',text:'Let the last drops fall',progress:(s.brewProgress-BLOOM_END)/(1-BLOOM_END)}
 if(s.brew==='bloomed')return {id:'brewer',text:'Finish pouring at the carafe'}
 if(s.brew==='blooming')return {id:'brewer',text:'Let the grounds bloom',progress:s.brewProgress/BLOOM_END}
 if(s.mug==='drunk'&&s.kettle==='empty'&&!s.paper)return {id:'tap',text:'Coffee enjoyed · refill for another cup'}
 if(s.kettle==='empty')return {id:'tap',text:'Fill the kettle at the tap'}
 if(s.kettle==='filled')return {id:'kettle',text:'Heat the kettle'}
 if(!s.paper)return {id:'filter',text:'Fit paper in the dripper'}
 if(!s.filtered)return {id:'filter',text:'Add a scoop of grounds'}
 if(s.kettle==='heating')return {id:'kettle',text:'Listen for the click',progress:s.kettleProgress}
 return {id:'brewer',text:'Start the bloom at the carafe'}
}
export type Point=Pick<Vector3,'x'|'y'|'z'>
/** Player-local bearings. A waypoint can suggest a turn but cannot affect the camera or controller. */
export function wayfinding(eye:Point,p:Point,yaw:number,pitch:number,inReach:boolean){
 const x=p.x-eye.x,y=p.y-eye.y,z=p.z-eye.z
 const horizontal=Math.hypot(x,z)
 const turn=Math.round(Math.atan2(Math.cos(yaw)*x-Math.sin(yaw)*z,-Math.sin(yaw)*x-Math.cos(yaw)*z)*180/Math.PI)
 const tilt=Math.atan2(y,horizontal)-pitch
 const cue=inReach?'In reach':Math.abs(turn)>14?(turn>0?'Turn right':'Turn left'):Math.hypot(horizontal,y)>1.92?'Walk ahead':Math.abs(tilt)>.085?(tilt>0?'Look up':'Look down'):'Aim at the marker'
 return {turn,distance:Math.hypot(horizontal,y).toFixed(1)+' m',cue}
}
export function trailBend(eye:Point,goal:Walk,destination?:Point){
 if(goal==='garden'&&eye.y<-.95)return null
 const left=eye.x<0
 const lane=left?-1.86:1.74
 const marker=(x:number,z:number)=>({x,y:eye.y,z})
 if(goal==='garden'){
  if(eye.z<-2.54&&Math.abs(eye.x)<1.58)return marker(lane,-2.04)
  if(eye.z<-.9||Math.abs(eye.x)>.49)return marker(0,-.72)
  return {x:0,y:-1.18,z:4.52}
 }
 if(!destination||Math.hypot(eye.x-destination.x,eye.y-destination.y,eye.z-destination.z)<=1.96)return null
 if(eye.y<.95||eye.z>.3){
  if(eye.z<4.37&&Math.abs(eye.x)>.64)return marker(left?-1.5:1.7,5)
  if(Math.abs(eye.x)>.48||eye.z>5.3)return marker(0,4.94)
  return {x:0,y:1.62,z:-.68}
 }
 // The kitchen island separates the counter from the lounge. Guide around it, never through it.
 if(destination.z<-5&&eye.z> -4.92){
  if(Math.abs(eye.x)<1.65&&eye.z> -3.8)return marker(lane,-2.42)
  if(Math.abs(eye.x)>2.04&&eye.z>-4.6)return marker(lane,-3.22)
  return marker(lane,-5.26)
 }
 if(destination.z> -3&&eye.z< -2.7){
  if(Math.abs(eye.x)<1.63&&eye.z< -4.59)return marker(lane,-5.21)
  if(Math.abs(eye.x)>2.07&&eye.z< -4.42)return marker(lane,-5.19)
  return marker(lane,-2.22)
 }
 return null
}
