import type { GameState, TargetId } from './contracts'
import { SET_SECONDS, TURN_SECONDS, SCORCH_SECONDS } from './kitchen-egg'
import { BOIL, BLOOM, DRAIN, BLOOM_END, coffeePourActive } from './kitchen-coffee'

// Show a clock only while inspecting its station. All readings use simulation
// progress, so pausing the game or cutting the heat freezes the right timer.
export type StationCue={line:string;fraction:number;warn?:boolean}
const portion=(n:number)=>Math.round(Math.max(0,Math.min(1,n))*100)/100
const seconds=(n:number)=>Math.max(1,Math.ceil(n-1e-6))+'s'
const clock=(name:string,f:number,duration:number):StationCue=>({
 line:name+' · '+seconds((1-f)*duration),fraction:portion(f)
})
export function stationCue(s:GameState,id?:TargetId):StationCue|null{
 if(id==='pan'||id==='plate'||id==='stove'){
  if(s.egg==='none'||s.egg==='served'||s.egg==='burnt')return null
  const ready=s.egg==='cooked'||s.egg==='overeasy'
  const flipped=s.egg==='turning'||s.egg==='overeasy'
  const duration=flipped?TURN_SECONDS:SET_SECONDS
  if(!s.heating)return {line:ready?'Heat off · ready':'Heat off',fraction:portion(s.eggProgress)}
  if(!ready)return clock(flipped?'Second side':'Setting',s.eggProgress,duration)
  const left=SCORCH_SECONDS-duration*s.eggProgress
  return {line:seconds(left)+' before scorching',fraction:portion(left/(SCORCH_SECONDS-duration)),warn:left<=6}
 }
 if((id==='kettle'||id==='tap')&&s.kettle==='heating')return clock('Heating',s.kettleProgress,BOIL)
 if(id==='filter'||id==='brewer'){
  if(s.brew==='blooming')return clock('Bloom',s.brewProgress/BLOOM_END,BLOOM)
  if(s.brew==='pouring')return clock(coffeePourActive(s)?'Pouring':'Draining',(s.brewProgress-BLOOM_END)/(1-BLOOM_END),DRAIN)
 }
 if(id==='rail'&&s.listen>0)return {line:'Valley · '+seconds(s.listen),fraction:portion(s.listen/8)}
 return null
}
