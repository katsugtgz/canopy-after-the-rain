/** Notes belong to all of their input sources, not just the last button. */
export class Keybed{
 private readonly held=new Map<string,string>()
 constructor(private readonly play:(note:string,on:boolean)=>void){}
 press(source:string,note:string){
  if(this.held.get(source)===note)return
  this.release(source)
  const sounding=this.active.includes(note)
  this.held.set(source,note)
  if(!sounding)this.play(note,true)
 }
 release(source:string){
  const note=this.held.get(source)
  if(!note)return
  this.held.delete(source)
  if(!this.active.includes(note))this.play(note,false)
 }
 get active(){return [...new Set(this.held.values())]}
 clear(){for(const key of this.held.keys())this.release(key)}
}
// Audio and cooking follow real active time. Physics retains its shorter
// substep cap: a slow GPU should not lead to runaway movement or burnt food.
export const recipeSeconds=(raw:number)=>Math.max(0,Math.min(.5,raw))
