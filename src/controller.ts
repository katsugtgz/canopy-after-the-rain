import type { Box, Pose, World } from './contracts'
export const RADIUS=.29, STANDING_EYE=1.62, BODY_HEIGHT=1.78, FOOT_INTERVAL=.73, STEP=1/120
const ease=(dt:number,sec:number)=>1-Math.exp(-dt/sec)
const limit=(n:number,l:number,h:number)=>Math.max(l,Math.min(h,n))
export const wrapHour=(h:number)=>((h%24)+24)%24
export const hourDelta=(a:number,b:number)=>((b-a+36)%24)-12
export function blocks(x:number,y:number,z:number,b:Box,r=RADIUS) {
 if(y+.085>=b.maxY||y+BODY_HEIGHT<=b.minY)return false
 const dx=x-limit(x,b.minX,b.maxX), dz=z-limit(z,b.minZ,b.maxZ)
 return dx*dx+dz*dz<r*r
}
export class Controller {
 pose:Pose
 previous:Pose
 lastSafe:Pose
 eye=STANDING_EYE
 footCount=0
 bobEnvelope=0
 phase=0
 speed=0
 readonly world:World
 private accumulator=0
 private velocityX=0
 private velocityZ=0
 private distance=0
 private visualFeet:number
 constructor(world:World,private readonly onFootstep?:(side:number)=>void) {
  this.world=world;this.pose={...world.spawn};this.previous={...world.spawn};this.lastSafe={...world.spawn};this.visualFeet=world.spawn.y
 }
 get pitch(){return this.pose.pitch??0}
 get y(){return this.visualFeet}
 aim(dx:number,dy:number) {
  this.pose.yaw=(this.pose.yaw+dx+Math.PI*3)%(Math.PI*2)-Math.PI
  this.pose.pitch=limit(this.pitch+dy,-1.5359,1.5359)
 }
 reset(p:Pose=this.world.spawn){
  Object.assign(this.pose,p,{pitch:p.pitch??0});Object.assign(this.previous,this.pose);Object.assign(this.lastSafe,this.pose)
  this.visualFeet=p.y;this.footCount=0;this.distance=0;this.phase=0;this.clear()
 }
 clear(){this.velocityX=0;this.velocityZ=0;this.accumulator=0;this.speed=0;this.bobEnvelope=0}
 canStand(x:number,z:number,nearY=this.pose.y,ignore?:Set<string>):number|null {
  const y=this.world.ground(x,z,nearY)
  if(y===null || !Number.isFinite(y) || Math.abs(y-nearY)>.36)return null
  for(const b of this.world.solids) if(!(b.id&&ignore?.has(b.id))&&blocks(x,y,z,b))return null
  return y
 }
 advance(dt:number,side:number,forward:number,brisk:boolean,ignore?:Set<string>){
  this.accumulator+=limit(dt,0,.10)
  const n=Math.max(1,Math.hypot(side,forward)), pace=brisk?3.28:2.1
  const cos=Math.cos(this.pose.yaw), sin=Math.sin(this.pose.yaw)
  const tx=(cos*side-sin*forward)/n*pace, tz=(-sin*side-cos*forward)/n*pace
  while(this.accumulator+1e-8>=STEP){
   this.accumulator-=STEP
   const p=this.pose, oldX=p.x,oldZ=p.z
   this.previous.x=oldX;this.previous.y=p.y;this.previous.z=oldZ
   this.velocityX+=(tx-this.velocityX)*ease(STEP,(tx||tz) ? .106 : .075)
   this.velocityZ+=(tz-this.velocityZ)*ease(STEP,(tx||tz) ? .106 : .075)
   const testX=p.x+this.velocityX*STEP, testZ=p.z+this.velocityZ*STEP
   const xFloor=this.canStand(testX,p.z,p.y,ignore)
   if(xFloor!==null){p.x=testX;p.y=xFloor}
   const zFloor=this.canStand(p.x,testZ,p.y,ignore)
   if(zFloor!==null){p.z=testZ;p.y=zFloor}
   const change=Math.hypot(p.x-oldX,p.z-oldZ)
   this.speed=change/STEP
   if(change>1e-5){this.distance+=change;this.phase=(this.distance/FOOT_INTERVAL)*Math.PI;Object.assign(this.lastSafe,p)}
   const feet=Math.floor(this.distance/FOOT_INTERVAL)
   if(feet>this.footCount){this.footCount=feet;this.onFootstep?.(feet%2)}
   this.bobEnvelope+=(limit(this.speed/2.1,0,1.25)-this.bobEnvelope)*ease(STEP,.048)
   this.visualFeet+=(p.y-this.visualFeet)*ease(STEP,.048)
  }
 }
 renderX(){return this.previous.x+(this.pose.x-this.previous.x)*limit(this.accumulator/STEP,0,1)}
 renderZ(){return this.previous.z+(this.pose.z-this.previous.z)*limit(this.accumulator/STEP,0,1)}
}
