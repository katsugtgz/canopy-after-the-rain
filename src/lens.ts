export const MAX_ZOOM=5.2
const max=Math.log(MAX_ZOOM)
const clamp=(x:number,low:number,high:number)=>Math.min(high,Math.max(low,x))
export function verticalFov(base:number,m:number){return m===1?base:2*Math.atan(Math.tan(base*Math.PI/360)/m)*180/Math.PI}
export class Lens {
 private _log=0
 private latched=0
 private holds=new Set<'key'|'mouse'>()
 private manual=false
 velocity=0
 get magnification(){return Math.exp(this._log)}
 get active(){return this.holds.size>0}
 hold(input:'key'|'mouse',pressed:boolean){
  if(pressed){if(!this.holds.size)this.manual=false;this.holds.add(input)}
  else{this.holds.delete(input);if(!this.holds.size)this.manual=false}
 }
 clearHolds(){this.holds.clear();this.manual=false;this.velocity=0}
 reset(){this.latched=0;this.clearHolds()}
 wheel(delta:number){
  if(!Number.isFinite(delta))return
  const start=this.active&&!this.manual?this._log:this.latched
  this.latched=clamp(start+clamp(delta,-240,240)*.0026,0,max)
  if(this.active)this.manual=true
 }
 step(dt:number){
  const target=this.active&&!this.manual?max:this.latched
  const omega=target<this._log?15.6:11.5
  const d=clamp(dt,0,.12), y=this._log-target, speed=this.velocity
  const t=(speed+omega*y)*d, decay=Math.exp(-omega*d)
  this._log=clamp(target+(y+t)*decay,0,max)
  this.velocity=(speed-omega*t)*decay
  if(Math.abs(this._log-target)<.00006&&Math.abs(this.velocity)<.0018){this._log=target;this.velocity=0}
 }
}
