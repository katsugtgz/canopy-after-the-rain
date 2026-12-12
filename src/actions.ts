import type { GameState, TargetId } from './contracts'
export const defaultState=():GameState=>({fridgeOpen:false,doorOpen:false,insideLight:false,deckLight:true,fan:false,hand:'empty',egg:'none',eggProgress:0,heating:false,kettle:'empty',filtered:false,brew:'empty',brewProgress:0,mug:'empty',mugPlace:'counter',instrument:false,loop:false,headphones:false,seat:null,notice:'',noticeAge:0})
const SEATED_CONTROLS=new Set<TargetId>(['keys','loop','headphones','mug'])
export class Actions{
 readonly state=defaultState()
 private kettleTime=0
 private brewTime=0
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
   case 'pan':return s.hand==='egg'?'Crack egg into pan':'Inspect pan'
   case 'stove':return s.heating?'Switch cooktop off':'Switch cooktop on'
   case 'plate':return s.egg==='served'?'Clear plate for another breakfast':'Serve egg'
   case 'tap':return 'Fill kettle at tap'
   case 'kettle':return s.kettle==='filled'?'Heat kettle':s.kettle==='hot'?'Check hot kettle':'Check kettle'
   case 'filter':return s.filtered?'Check filter':'Set paper and grounds'
   case 'brewer':return s.brew==='ready'?'Pour coffee into mug':s.brew==='pouring'?'Check brewing coffee':'Pour kettle over filter'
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
   case 'rail':return 'Listen to the valley'
  }
 }
 action(id:TargetId,accepted=true){
  if(this.since-this.lastAct<.16)return false
  this.lastAct=this.since
  if(!accepted){this.say('There is not enough room.');return false}
  const s=this.state
  switch(id){
   case 'fridge':s.fridgeOpen=!s.fridgeOpen;this.say(s.fridgeOpen?'Cool light spills onto the floor.':'Refrigerator closed.','fridge');break
   case 'egg':
    if(!s.fridgeOpen||s.hand!=='empty'||s.egg!=='none'){this.say(s.fridgeOpen?'Free your hand and clear the pan first.':'Open the refrigerator first.');return false}
    s.hand='egg';this.say('Egg in hand.','take');break
   case 'pan':
    if(s.hand!=='egg'||s.egg!=='none'){this.say(s.egg==='raw'?'The egg is starting to set.':'A shallow black pan, still warm.');return false}
    s.hand='empty';s.egg='raw';s.eggProgress=0;this.say('Egg cracked into the pan.','crack');break
   case 'stove':s.heating=!s.heating;this.say(s.heating?'Cooktop warm.':'Cooktop off.','switch');break
   case 'plate':
    if(s.egg==='served'){s.egg='none';s.eggProgress=0;s.heating=false;this.say('Clean plate, ready for another breakfast.','place');break}
    if(s.egg!=='cooked'&&s.egg!=='burnt'){this.say('Let the egg set before serving.');return false}
    s.egg='served';s.heating=false;this.say('Breakfast is ready.','place');break
   case 'tap':
    if(s.kettle!=='empty'){this.say('The kettle already has water.');return false}
    s.kettle='filled';this.say('Kettle filled.','water');break
   case 'kettle':
    if(s.kettle!=='filled'){this.say(s.kettle==='hot'?'Water ready for the brewer.':s.kettle==='heating'?'The water is heating.':'Fill the kettle at the tap.');return false}
    s.kettle='heating';this.kettleTime=0;this.say('Kettle switched on.','switch');break
   case 'filter':
    if(s.filtered){this.say('The grounds are ready.');return false}
    s.filtered=true;this.say('Filter and grounds in place.','paper');break
   case 'brewer':
    if(s.brew==='ready')return this.pour()
    if(s.brew==='pouring'){this.say('Coffee is dripping through.');return false}
    if(s.kettle!=='hot'||!s.filtered){this.say('Prepare hot water and a filter first.');return false}
    s.brew='pouring';s.brewProgress=0;this.brewTime=0;s.kettle='empty';s.filtered=false;this.say('Pouring water over the grounds.','pour');break
   case 'mug':
    if(s.mugPlace==='desk')return this.mugAtDesk()
    if(s.hand==='mug'){s.hand='empty';s.mugPlace='counter';this.say('Mug rests on the counter.','place');break}
    if(s.brew==='ready'&&s.mug!=='full')return this.pour()
    if(s.hand!=='empty'){this.say('Your hands are full.');return false}
    s.hand='mug';s.mugPlace='carried';this.say(s.mug==='full'?'Warm mug. Press F to sip.':'Mug in hand.','take');break
   case 'desk':
    if(s.hand==='mug'){s.hand='empty';s.mugPlace='desk';this.say('Mug rests on the music desk.','place');break}
    s.seat='desk';this.say('Instrument and looper within reach.','sit');break
   case 'keys':
    s.instrument=!s.instrument;if(!s.instrument)s.loop=false;this.say(s.instrument?'Keys on. Play A S D F G H J K.':'Keys powered off.','switch');break
   case 'loop':s.instrument=true;s.loop=!s.loop;this.say(s.loop?'An original four-bar phrase begins.':'Loop stopped.','switch');break
   case 'headphones':s.headphones=!s.headphones;this.say(s.headphones?'Headphones on.':'Back to the room mix.','switch');break
   case 'hammock':case 'chair':s.seat=id;this.say('Rest a moment. Press E or Escape to stand.','sit');break
   case 'insideLight':s.insideLight=!s.insideLight;this.say(s.insideLight?'Kitchen light on.':'Kitchen light off.','switch');break
   case 'deckLight':s.deckLight=!s.deckLight;this.say(s.deckLight?'Deck lamp on.':'Deck lamp off.','switch');break
   case 'door':s.doorOpen=!s.doorOpen;this.say(s.doorOpen?'Sliding panel open.':'Sliding panel closed.','door');break
   case 'fan':s.fan=!s.fan;this.say(s.fan?'Fan turning.':'Fan coasting down.','switch');break
   case 'rail':this.say('Listen. The canopy is still dripping.');break
  }
  return true
 }
 private pour(){
  const s=this.state
  if(s.mugPlace==='desk'||s.mug==='full'){this.say(s.mugPlace==='desk'?'Bring the mug back from the desk.':'The mug is still full.');return false}
  s.mug='full';s.brew='empty';s.brewProgress=0;this.say('Fresh coffee fills the mug.','pour');return true
 }
 mugAtDesk(){
  if(this.state.mugPlace!=='desk'||this.state.hand!=='empty')return false
  this.state.mugPlace='carried';this.state.hand='mug';this.say(this.state.mug==='full'?'Warm mug. Press F to sip.':'Mug in hand.','take');return true
 }
 sip(){
  if(this.state.hand!=='mug'||this.state.mug!=='full')return false
  this.state.mug='drunk';this.say('Warm, a little bitter.','sip');return true
 }
 stand(){if(!this.state.seat)return false;this.state.seat=null;this.say('Back on your feet.','stand');return true}
 tick(dt:number){
  const s=this.state
  this.since+=dt;s.noticeAge=Math.max(0,s.noticeAge-dt)
  if(s.heating&&(s.egg==='raw'||s.egg==='cooked')) {
   s.eggProgress+=dt/20
   if(s.egg==='raw'&&s.eggProgress>=1){s.egg='cooked';this.say('The egg is set. Serve it when ready.','cooked')}
   if(s.eggProgress>=1.6){s.egg='burnt';s.heating=false;this.say('Cooktop protection switched off the heat.','switch')}
  }
  if(s.kettle==='heating'){
   this.kettleTime+=dt
   if(this.kettleTime>=7){s.kettle='hot';this.say('Kettle clicks off. Water is ready.','kettle')}
  }
  if(s.brew==='pouring'){
   this.brewTime+=dt;s.brewProgress=Math.min(1,this.brewTime/4.8)
   if(s.brewProgress>=1){s.brew='ready';this.say('Coffee is ready in the carafe.','brewed')}
  }
 }
}
