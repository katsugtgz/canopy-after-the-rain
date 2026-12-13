/** A finger keeps the side where it landed, including during crossed drags.
 * A pinch owns both fingertips until release. Never let the remaining finger
 * inherit a stale joystick origin or send an abrupt change of view. */
type Finger={x:number;y:number;startX:number;startY:number;walk:boolean;pinching:boolean}
export class TouchDeck {
 private readonly fingers=new Map<number,Finger>()
 start(id:number,x:number,y:number,width:number){
  const walk=x<width*.46
  const mate=this.find(walk)
  if(mate)mate.pinching=true
  this.fingers.set(id,{x,y,startX:x,startY:y,walk,pinching:!!mate})
 }
 private find(walk:boolean,skip?:Finger){
  for(const t of this.fingers.values())if(t!==skip&&t.walk===walk)return t
 }
 move(id:number,x:number,y:number){
  const finger=this.fingers.get(id)
  let lookX=0,lookY=0,pinch=0
  if(finger){
   if(finger.pinching){
    const other=this.find(finger.walk,finger)
    if(other)pinch=Math.hypot(x-other.x,y-other.y)-Math.hypot(finger.x-other.x,finger.y-other.y)
   }else if(!finger.walk){
    lookX=x-finger.x;lookY=y-finger.y
   }
   finger.x=x;finger.y=y
  }
  return {lookX,lookY,pinch}
 }
 get stick(){
  const t=this.find(true)
  if(!t||t.pinching)return null
  const dx=t.x-t.startX,dy=t.y-t.startY,r=Math.max(1,Math.hypot(dx,dy)/45)
  return {x:t.startX,y:t.startY,dx:dx/r,dy:dy/r}
 }
 walk(){
  const t=this.find(true)
  if(!t||t.pinching)return {side:0,forward:0}
  const dx=t.x-t.startX,dy=t.startY-t.y,d=Math.hypot(dx,dy)
  if(d<=6)return {side:0,forward:0}
  const gain=Math.min(1,(d-6)/39)/d
  return {side:dx*gain,forward:dy*gain}
 }
 end(id:number){this.fingers.delete(id)}
 clear(){this.fingers.clear()}
}
