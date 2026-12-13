import type { GameState } from './contracts'

type CoffeeTarget='tap'|'kettle'|'filter'|'brewer'
type Say=(text:string,sound?:string)=>void
export const BOIL=6,BLOOM=3,DRAIN=5,BLOOM_END=.16
// The spiral finishes before the filter drains. Animation and the physical
// instruments consume this same phase boundary; neither advances the recipe.
export const SECOND_POUR_END=.86
export function coffeePourActive(s:Pick<GameState,'brew'|'brewProgress'>){
 return (s.brew==='blooming'&&s.brewProgress<.09)||(s.brew==='pouring'&&s.brewProgress<SECOND_POUR_END)
}
export function coffeePrompt(s:GameState,id:CoffeeTarget):string{
 if(id==='tap')return s.kettle==='empty'&&s.brew==='empty'?'Fill kettle at tap':'Check kettle water'
 if(id==='kettle')return s.kettle==='filled'?'Heat kettle':s.kettle==='hot'?'Check hot kettle':'Check kettle'
 if(id==='filter')return s.brew!=='empty'?'Check dripper':!s.paper?'Fit paper filter':!s.filtered?'Scoop coffee grounds':'Check prepared filter'
 switch(s.brew){
  case 'blooming':return 'Watch grounds bloom'
  case 'bloomed':return 'Finish the pour'
  case 'pouring':return 'Check brewing coffee'
  case 'ready':return 'Pour coffee into mug'
  default:return 'Start coffee bloom'
 }
}
export function useCoffee(s:GameState,id:CoffeeTarget,say:Say,serve:()=>boolean){
 switch(id){
  case 'tap':
   if(s.kettle!=='empty'||s.brew!=='empty'){say(s.brew!=='empty'?'Finish this batch before refilling the kettle.':'The kettle already has water.');return false}
   s.kettle='filled';say('Kettle filled. Set it heating at its base.','water');return true
  case 'kettle':
   if(s.kettle!=='filled'){say(s.kettle==='hot'?'Hot water is ready for the dripper.':s.kettle==='heating'?'Listen for the kettle to click.':'Fill the kettle at the tap.');return false}
   s.kettle='heating';s.kettleProgress=0;say('Kettle on. Fit paper and scoop grounds while it heats.','switch');return true
  case 'filter':
   if(s.brew!=='empty'){say('The dripper is in use. Finish this batch first.');return false}
   if(!s.paper){s.paper=true;say('Paper fitted. Scoop grounds into the empty cone.','paper');return true}
   if(s.filtered){say('Grounds are ready. Start the bloom at the carafe.');return false}
   s.filtered=true;say('One scoop of grounds. Start the bloom at the carafe when the kettle clicks.','scoop');return true
  case 'brewer':
   switch(s.brew){
    case 'ready':return serve()
    case 'blooming':say('Let the wetted grounds swell before the second pour.');return false
    case 'bloomed':s.kettle='empty';s.kettleProgress=0;s.brew='pouring';say('Spiral pour. Watch the coffee drip into the carafe.','pour');return true
    case 'pouring':say('Coffee is still draining through the cone.');return false
    default:
     if(!s.filtered){say(s.paper?'Add a scoop of coffee grounds first.':'Fit filter paper, then add coffee grounds.');return false}
     if(s.kettle!=='hot'){say('Heat water in the kettle before blooming the grounds.');return false}
     s.brew='blooming';s.brewProgress=0;say('First pour. Let the grounds bloom.','bloom');return true
   }
 }
}
export function heatCoffee(s:GameState,dt:number,say:Say){
 if(s.kettle==='heating'){
  s.kettleProgress=Math.min(1,s.kettleProgress+dt/BOIL)
  if(s.kettleProgress>=1){s.kettle='hot';say('Kettle clicks off. Water is ready.','kettle')}
 }
 if(s.brew==='blooming'){
  s.brewProgress=Math.min(BLOOM_END,s.brewProgress+dt*BLOOM_END/BLOOM)
  if(s.brewProgress>=BLOOM_END){s.brew='bloomed';say('Grounds bloomed. Finish the pour at the carafe.','drip')}
 }else if(s.brew==='pouring'){
  s.brewProgress=Math.min(1,s.brewProgress+dt*(1-BLOOM_END)/DRAIN)
  if(s.brewProgress>=1){s.brew='ready';say('Coffee is ready in the carafe.','brewed')}
 }
}
