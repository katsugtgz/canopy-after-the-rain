type Delta=readonly [number,number]
type Mode='drag'|'pending'|'locked'|'unavailable'

/** One gesture owns the camera. A lock can arrive after blur, so late browser
 * grants are rejected rather than being allowed to revive an old session. */
export class MouseLook {
 private sequence=0
 private phase:Mode='drag'
 private anchor:{id:number;x:number;y:number}|null=null
 private prime=false

 get mode(){return this.phase}
 request(){
  if(this.phase==='pending'||this.phase==='locked')return null
  this.anchor=null
  this.phase='pending'
  return ++this.sequence
 }
 deny(ticket:number|null){
  if(ticket===this.sequence&&this.phase==='pending')this.reject()
 }
 reject(){
  if(this.phase==='pending'){this.phase='unavailable';this.anchor=null}
 }
 changed(locked:boolean){
  if(!locked){
   if(this.phase==='locked')this.release()
   return true
  }
  if(this.phase==='locked')return true
  if(this.phase!=='pending')return false
  this.phase='locked'
  this.prime=true
  return true
 }
 release(){
  this.anchor=null
  this.prime=false
  this.phase='drag'
 }
 start(id:number,x:number,y:number){
  if(this.phase==='drag'||this.phase==='unavailable')this.anchor={id,x,y}
 }
 drag(id:number,x:number,y:number):Delta|null{
  const a=this.anchor
  if(!a||a.id!==id)return null
  const result:Delta=[x-a.x,y-a.y]
  a.x=x;a.y=y
  return result
 }
 end(id:number){if(this.anchor?.id===id)this.anchor=null}
 relative(dx:number,dy:number):Delta|null{
  if(this.phase!=='locked')return null
  if(this.prime){if(dx||dy)this.prime=false;return null}
  return [dx,dy]
 }
}
