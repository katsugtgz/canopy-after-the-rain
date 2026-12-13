import { coffeePrompt, useCoffee, heatCoffee } from './kitchen-coffee'
import { eggPrompt, useEgg, heatEgg } from './kitchen-egg'
import type { GameState, TargetId } from './contracts'
export const defaultState=():GameState=>({fridgeOpen:false,doorOpen:false,insideLight:false,deckLight:true,fan:false,listen:0,hand:'empty',egg:'none',eggStyle:'sunny',eggProgress:0,heating:false,kettle:'empty',kettleProgress:0,paper:false,filtered:false,brew:'empty',brewProgress:0,mug:'empty',mugPlace:'counter',instrument:false,loop:false,headphones:false,seat:null,notice:'',noticeAge:0})
const SEATED_CONTROLS=new Set<TargetId>(['keys','loop','headphones','mug'])
export class Actions{
 readonly state=defaultState()
 private readonly voice=(text:string,sound?:string)=>this.say(text,sound)
 private readonly serveCoffee=()=>this.pour()
 private lastAct=-Infinity
 private since=0
 constructor(private readonly onEvent?:(type:string)=>void){}
 say(label:string,type?:string){this.state.notice=label;this.state.noticeAge=3;if(type)this.onEvent?.(type)}
 willStand(id:TargetId|undefined){return Boolean(this.state.seat&&(!id||!SEATED_CONTROLS.has(id)))}
 prompt(id:TargetId|undefined) {
  if(this.willStand(id))return 'Stand up'
  if(!id)return ''
  const s=this.state
  switch(id) {
   case 'fridge':return s.fridgeOpen?'Close refrigerator':'Open refrigerator'
   case 'egg':return s.fridgeOpen?'Take an egg':''
   case 'pan':case 'plate':return eggPrompt(s,id)
   case 'stove':return s.heating?'Switch cooktop off':'Switch cooktop on'
   case 'tap':case 'kettle':case 'filter':case 'brewer':return coffeePrompt(s,id)
   case 'mug':return s.hand==='mug'?'Set mug down':s.mugPlace==='desk'?'Take mug from desk':s.brew==='ready'&&s.mug!=='full'?'Pour into mug':'Take mug'
   case 'desk':return s.hand==='mug'?'Put mug on desk':'Sit at music desk'
   case 'keys':return s.instrument?'Power instrument off':'Power instrument on'
   case 'loop':return s.loop?'Stop original loop':'Play original loop'
   case 'headphones':return s.headphones?'Take headphones off':'Put headphones on'
   case 'hammock':return 'Recline in hammock'
   case 'chair':return 'Sit in sling chair'
   case 'insideLight':return s.insideLight?'Switch kitchen light off':'Switch kitchen light on'
   case 'deckLight':return s.deckLight?'Switch deck light off':'Switch deck light on'
   case 'door':return s.doorOpen?'Close sliding panel':'Open sliding panel'
   case 'fan':return s.fan?'Switch fan off':'Switch fan on'
   case 'rail':return s.listen?'Return to the room mix':'Listen to the valley'
  }
 }
 action(id:TargetId,accepted=true){
  if(this.since-this.lastAct<.16)return false
  this.lastAct=this.since
  if(!accepted){this.say('There is not enough room.');return false}
  const s=this.state
  if(id!=='rail')s.listen=0
  switch(id){
   case 'fridge':s.fridgeOpen=!s.fridgeOpen;this.say(s.fridgeOpen?'Cool light spills onto the floor.':'Refrigerator closed.','fridge');break
   case 'egg':
    if(!s.fridgeOpen||s.hand!=='empty'||s.egg!=='none'){this.say(s.fridgeOpen?'Free your hand and clear the pan first.':'Open the refrigerator first.');return false}
    s.hand='egg';this.say('Egg in hand.','take');break
   case 'pan':case 'plate':return useEgg(s,id,this.voice)
   case 'stove':s.heating=!s.heating;this.say(s.heating?'Cooktop warm.':'Cooktop off.','switch');break
   case 'tap':case 'kettle':case 'filter':case 'brewer':return useCoffee(s,id,this.voice,this.serveCoffee)
   case 'mug':
    if(s.mugPlace==='desk')return this.mugAtDesk()
    if(s.hand==='mug'){s.hand='empty';s.mugPlace='counter';this.say('Mug rests on the counter.','place');break}
    if(s.brew==='ready'&&s.mug!=='full')return this.pour()
    if(s.hand!=='empty'){this.say('Your hands are full.');return false}
    s.hand='mug';s.mugPlace='carried';this.say(s.mug==='full'?'Warm mug in hand. Take a sip.':'Mug in hand.','take');break
   case 'desk':
    if(s.hand==='mug'){s.hand='empty';s.mugPlace='desk';this.say('Mug rests on the music desk.','place');break}
    s.seat='desk';this.say('Instrument and looper within reach.','sit');break
   case 'keys':
    s.instrument=!s.instrument;if(!s.instrument)s.loop=false;this.say(s.instrument?'Keys on. Play A S D F G H J K.':'Keys powered off.','switch');break
   case 'loop':s.instrument=true;s.loop=!s.loop;this.say(s.loop?'An original four-bar phrase begins.':'Loop stopped.','switch');break
   case 'headphones':s.headphones=!s.headphones;this.say(s.headphones?'Headphones on.':'Back to the room mix.','switch');break
   case 'hammock':case 'chair':s.seat=id;this.say('Rest a moment. Stand whenever you are ready.','sit');break
   case 'insideLight':s.insideLight=!s.insideLight;this.say(s.insideLight?'Kitchen light on.':'Kitchen light off.','switch');break
   case 'deckLight':s.deckLight=!s.deckLight;this.say(s.deckLight?'Deck lamp on.':'Deck lamp off.','switch');break
   case 'door':s.doorOpen=!s.doorOpen;this.say(s.doorOpen?'Sliding panel open.':'Sliding panel closed.','door');break
   case 'fan':s.fan=!s.fan;this.say(s.fan?'Fan turning.':'Fan coasting down.','switch');break
   case 'rail':
    s.listen=s.listen?0:8
    this.say(s.listen?'Listen for the rustle across the valley.':'Back to the room mix.')
    break
  }
  return true
 }
 private pour(){
  const s=this.state
  if(s.mugPlace==='desk'||s.mug==='full'){this.say(s.mugPlace==='desk'?'Bring the mug back from the desk.':'The mug is still full.');return false}
  s.mug='full';s.paper=false;s.filtered=false;s.brew='empty';s.brewProgress=0;this.say('Fresh coffee fills the mug.','pour');return true
 }
 mugAtDesk(){
  if(this.state.mugPlace!=='desk'||this.state.hand!=='empty')return false
  this.state.mugPlace='carried';this.state.hand='mug';this.say(this.state.mug==='full'?'Warm mug in hand. Take a sip.':'Mug in hand.','take');return true
 }
 sip(){
  if(this.state.hand!=='mug'||this.state.mug!=='full')return false
  this.state.mug='drunk';this.say('Warm, a little bitter.','sip');return true
 }
 stand(){if(!this.state.seat)return false;this.state.seat=null;this.say('Back on your feet.','stand');return true}
 tick(dt:number){
  const s=this.state
  this.since+=dt;s.listen=Math.max(0,s.listen-dt);s.noticeAge=Math.max(0,s.noticeAge-dt)
  heatEgg(s,dt,this.voice)
  heatCoffee(s,dt,this.voice)
 }
}
