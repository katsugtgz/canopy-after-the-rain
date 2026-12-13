import type { Object3D, Vector3 } from 'three'
export type Weather = 'clear'|'broken'|'overcast'|'fog'|'drizzle'|'downpour'|'storm'|'drying'
export type Quality = 'Cinematic'|'Balanced'|'High Refresh'|'Low'
export type TargetId = 'fridge'|'egg'|'pan'|'stove'|'plate'|'tap'|'kettle'|'filter'|'brewer'|'mug'|'desk'|'keys'|'loop'|'headphones'|'hammock'|'chair'|'insideLight'|'deckLight'|'door'|'fan'|'rail'
export type ArtKey = TargetId|'fridgeLight'|'eggLiquid'|'mugLiquid'|'coffeeStream'|'steam'|'hammockCloth'|'fridgeDoor'|'fanBlades'|'kettleSteam'|'coffeeCarafe'|'platedEgg'|'insideLamp'|'deckLamp'
export type Box = {minX:number,maxX:number,minY:number,maxY:number,minZ:number,maxZ:number,id?:string}
export type Pose = {x:number,y:number,z:number,yaw:number,pitch?:number}
export type Seat = {x:number,y:number,z:number,yaw:number,exitX:number,exitZ:number}
export type Target = {id:TargetId,label:string,position:Vector3,object?:Object3D,radius?:number,seat?:Seat}
export type World = {
  spawn:Pose,solids:Box[],ground(x:number,z:number,footY?:number):number|null,
  roof(x:number,z:number):number|null, targets:Target[],
  art:Partial<Record<ArtKey,Object3D>>, occluders?:Object3D[],
  key?(note:string,on:boolean):void,tick?(dt:number,state:GameState):void, dispose?():void
}
export type GameState = {
  fridgeOpen:boolean, doorOpen:boolean, insideLight:boolean, deckLight:boolean, fan:boolean, listen:number,
  hand:'empty'|'egg'|'mug', egg:'none'|'raw'|'cooked'|'turning'|'overeasy'|'burnt'|'served', eggStyle:'sunny'|'over-easy', eggProgress:number, heating:boolean,
  kettle:'empty'|'filled'|'heating'|'hot', kettleProgress:number, paper:boolean, filtered:boolean, brew:'empty'|'blooming'|'bloomed'|'pouring'|'ready', brewProgress:number,
  mug:'empty'|'full'|'drunk', mugPlace:'counter'|'carried'|'desk', instrument:boolean, loop:boolean,
  headphones:boolean, seat:'desk'|'hammock'|'chair'|null, notice:string, noticeAge:number,
}
export type AtmosFrame = {dt:number,elapsed:number,hour:number,weather:Weather,quality:Quality,noFlash:boolean,motion?:number,position:Vector3}
export type Atmosphere = {tick(frame:AtmosFrame):void,dispose():void}
export type AudioFrame = AtmosFrame & {yaw:number,sheltered:boolean,listen:number,zoomVelocity:number,loop:boolean,headphones:boolean,fan:boolean,frying:boolean,brewing:boolean}
export type GameAudio = {
  unlock():Promise<void>,tick(frame:AudioFrame):void,footstep(side:number,surface:'wood'|'soil',position?:Vector3):void,
  event(name:string):void,note(note:string,on:boolean):void,setLoop(on:boolean):void,setMuted(on:boolean):void,
  release():void,dispose():void,setMusicPosition?(position:Vector3):void,setVolume?(bus:'master'|'weather'|'music',value:number):void
}
