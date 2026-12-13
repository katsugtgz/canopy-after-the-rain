import type { GameState, TargetId } from './contracts'

type Say = (text:string, sound?:string)=>void
export const SET_SECONDS=9, TURN_SECONDS=3, SCORCH_SECONDS=28
export function eggPrompt(s:GameState,id:TargetId) {
 if(id==='pan'){
  if(s.hand==='egg') return 'Crack egg into pan'
  if(s.egg==='cooked') return 'Turn egg with spatula'
  if(s.egg==='raw') return s.heating?'Watch the egg set':'Check cold pan'
  if(s.egg==='turning') return 'Check second side'
  if(s.egg==='overeasy') return 'Check finished egg'
  return 'Inspect pan'
 }
 if(id==='plate'){
  if(s.egg==='served') return 'Clear plate for another breakfast'
  if(s.egg==='burnt') return 'Discard scorched egg'
  if(s.egg==='overeasy')return 'Serve over-easy egg'
  if(s.egg==='cooked')return 'Serve sunny-side egg'
  return 'Check breakfast plate'
 }
 return ''
}
export function useEgg(s:GameState,id:'pan'|'plate',say:Say){
 if(id==='pan'){
  if(s.egg==='cooked'){
   s.egg='turning';s.eggStyle='over-easy';s.eggProgress=0
   say(s.heating?'Egg turned. Let the second side set.':'Egg turned. Switch heat on to finish.','spatula');return true
  }
  if(s.egg==='none'&&s.hand==='egg'){
   s.hand='empty';s.egg='raw';s.eggStyle='sunny';s.eggProgress=0
   say(s.heating?'Shell cracked. Watch the white spread.':'Egg cracked. Switch on the cooktop beside the pan.','crack');return true
  }
  const hint=s.egg==='raw'?(s.heating?'The white is setting around the yolk.':'Switch on the cooktop beside the pan.'):s.egg==='turning'?'Let the second side set over heat.':s.egg==='overeasy'?'Slide the egg onto the plate to your right.':s.egg==='burnt'?'Discard the scorched egg at the plate.':s.egg==='served'?'Clear the breakfast plate for another egg.':'Take an egg from the open refrigerator.'
  say(hint);return false
 }
 if(s.egg==='burnt'||s.egg==='served'){
  const burnt=s.egg==='burnt';s.egg='none';s.eggProgress=0;s.heating=false;s.eggStyle='sunny'
  say(burnt?'Scorched egg discarded. Pan is clear; take a fresh egg.':'Clean plate, ready for another breakfast.','plate');return true
 }
 if(s.egg!=='cooked'&&s.egg!=='overeasy'){
  say(s.egg==='none'?'Open the refrigerator and take an egg.':!s.heating?'Switch the heat back on to finish.':'Let the white set before serving.');return false
 }
 s.egg='served';s.heating=false
 say(s.eggStyle==='sunny'?'Breakfast served: sunny-side up, yolk intact.':'Breakfast served: over-easy, golden at the edges.','plate');return true
}
export function heatEgg(s:GameState,dt:number,say:Say){
 if(!s.heating||s.egg==='none'||s.egg==='served'||s.egg==='burnt')return
 // Progress is relative to the current side. Time only accrues while heat is on.
 const turn=s.egg==='turning'||s.egg==='overeasy',seconds=turn?TURN_SECONDS:SET_SECONDS
 s.eggProgress+=dt/seconds
 if(s.eggProgress*seconds>=SCORCH_SECONDS){
  s.egg='burnt';s.heating=false;say('Egg scorched. Heat cut off; discard it at the plate.','switch')
 }else if(s.egg==='raw'&&s.eggProgress>=1){
  s.egg='cooked';say('White set. Turn or serve now, or switch off the heat to hold.','cooked')
 }else if(s.egg==='turning'&&s.eggProgress>=1){
  s.egg='overeasy';say('Second side set. Slide the egg onto the plate.','cooked')
 }
}
