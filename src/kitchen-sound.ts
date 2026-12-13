// Original, short procedural Foley. No audio files, downloads or extra audio context.
type Grain=(seconds:number,hz:number,level:number,to:AudioNode,start?:number)=>void
type Tone=(hz:number,endHz:number,seconds:number,level:number,to:AudioNode,type?:OscillatorType,start?:number)=>void
export function kitchenSound(name:string,t:number,out:AudioNode,grain:Grain,tone:Tone):boolean{
 switch(name){
  case 'crack':
   grain(.045,2900,.43,out,t);grain(.055,3900,.32,out,t+.065);tone(370,124,.096,.095,out,'sine',t+.13);break
  case 'spatula':
   grain(.14,1710,.28,out,t);tone(970,383,.086,.05,out,'triangle',t+.09);grain(.105,4990,.26,out,t+.13);break
  case 'plate':tone(1280,1120,.13,.055,out);tone(1860,1720,.08,.027,out,'sine',t+.03);break
  case 'paper':grain(.15,2840,.23,out);grain(.08,3580,.13,out,t+.13);break
  case 'scoop':grain(.21,1160,.36,out);tone(886,540,.073,.047,out,'triangle',t+.15);break
  case 'water':grain(.36,2680,.34,out);grain(.32,1820,.29,out,t+.25);break
  case 'place':tone(720,436,.092,.08,out);grain(.045,630,.12,out,t+.025);break
  case 'sip':grain(.25,1090,.21,out);tone(213,147,.09,.049,out,'sine',t+.18);break
  case 'bloom':grain(.26,1620,.31,out);tone(840,510,.052,.04,out,'sine',t+.18);break
  case 'drip':tone(740,388,.073,.055,out);tone(820,490,.061,.031,out,'sine',t+.17);break
  case 'kettle':grain(.045,2360,.31,out);tone(1280,720,.054,.055,out);break
  case 'cooked':grain(.14,3760,.22,out);break
  default:return false
 }
 return true
}
