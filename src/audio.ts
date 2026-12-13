import { kitchenSound } from './kitchen-sound'
import type { AudioFrame, GameAudio } from './contracts'
import { sampleLight, seedNoise, weatherAt, windAt } from './weather/model'
import type { Vector3 } from 'three'
type Bus='ambient'|'weather'|'foot'|'fx'|'music'
export function noteHz(name:string){const keys:Record<string,number>={a:60,w:61,s:62,e:63,d:64,f:65,t:66,g:67,y:68,h:69,u:70,j:71,k:72};const m=name.match(/^([A-G])([#b]?)(-?\d)$/i);let n=keys[name.toLowerCase()];if(m){const offsets:Record<string,number>={C:0,D:2,E:4,F:5,G:7,A:9,B:11};n=12*(+m[3]+1)+offsets[m[1].toUpperCase()]+(m[2]==='#'?1:m[2]==='b'?-1:0)}if(n===undefined&&/^\d+$/.test(name))n=Number(name);return Number.isFinite(n)?440*2**((Math.max(24,Math.min(96,n))-69)/12):null}
export function loopSteps(base:number){return [0,4,7,11,7,4,2,9,5,12,9,5,4,7,11,14].map(v=>440*2**((base+v-69)/12))}
type Voice={osc:OscillatorNode,env:GainNode};type Bed={gain:GainNode,filter:BiquadFilterNode,source:AudioBufferSourceNode}
export function createAudio():GameAudio{
 let c:AudioContext|null=null,master:GainNode|null=null,compress:DynamicsCompressorNode|null=null,noise:AudioBuffer|null=null
 const buses={} as Record<Bus,GainNode>,beds={} as Record<string,Bed>;const fixed:PannerNode[]=[];let speakers:PannerNode|null=null,atDesk:GainNode|null=null,phones:GainNode|null=null
 let held=new Map<string,Voice>(),all=new Set<OscillatorNode|AudioBufferSourceNode>(),musicEnabled=false,muted=false,paused=false,dead=false,ready:Promise<void>|null=null
 let previousListen=false,counter=1,nextBird=0,nextDrip=0,nextThunder=0,nextNote=0,step=0,tickAt=-1,desk=[3,.9,-1],stored={master:.74,weather:1,music:.73};const seq=loopSteps(57)
 const val=(a:AudioParam,v:number,t=.045)=>{if(c)a.setTargetAtTime(v,c.currentTime,t)}
 const mix=()=>{if(!c||!master)return;val(master.gain,muted||paused?0:stored.master*.67);val(buses.weather.gain,stored.weather);val(buses.music.gain,stored.music)}
 function panner(x:number,y:number,z:number,dest:AudioNode){const p=c!.createPanner();p.panningModel='equalpower';p.distanceModel='inverse';p.refDistance=1.6;p.maxDistance=65;p.rolloffFactor=.83
 if(p.positionX){p.positionX.value=x;p.positionY.value=y;p.positionZ.value=z}else p.setPosition(x,y,z);p.connect(dest);fixed.push(p);return p}
 function at(p:PannerNode,x:number,y:number,z:number){if(p.positionX){p.positionX.value=x;p.positionY.value=y;p.positionZ.value=z}else p.setPosition(x,y,z)}
 const eaves:PannerNode[]=[],trees:PannerNode[]=[]
 function startup(){const AC=globalThis.AudioContext??(globalThis as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;if(!AC)throw Error('Web Audio unavailable')
 c=new AC();const ctx=c;master=ctx.createGain();master.gain.value=0;compress=ctx.createDynamicsCompressor();compress.threshold.value=-13;compress.ratio.value=4;compress.knee.value=14;master.connect(compress);compress.connect(ctx.destination)
 for(const k of ['ambient','weather','foot','fx','music'] as Bus[]){buses[k]=ctx.createGain();buses[k].connect(master)}
 atDesk=ctx.createGain();phones=ctx.createGain();speakers=panner(desk[0],desk[1],desk[2],buses.music);atDesk.connect(speakers);phones.connect(buses.music);phones.gain.value=0
 for(const x of [-3.8,3.5]){
  eaves.push(panner(x,2.4,1.2,buses.weather))
  trees.push(panner(x*1.7,3.6,6.8,buses.ambient))
 }
 const len=ctx.sampleRate*4;noise=ctx.createBuffer(1,len,ctx.sampleRate);const a=noise.getChannelData(0);let prev=0;let u=73421;for(let i=0;i<len;i++){u=(Math.imul(u,1664525)+1013904223)>>>0;prev=.73*prev+.27*(u/4294967296*2-1);a[i]=prev*1.45}for(let i=0;i<512;i++){const j=len-512+i,t=i/512;a[j]=a[j]*(1-t)+a[i]*t}
 const bed=(name:string,type:BiquadFilterType,hz:number,dest:AudioNode)=>{const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=noise;s.loop=true;s.playbackRate.value=.75+seedNoise(name.length+counter++)*.43;f.type=type;f.frequency.value=hz;f.Q.value=.6;g.gain.value=0;s.connect(f);f.connect(g);g.connect(dest);s.start(0,(counter*.437)%3);beds[name]={source:s,filter:f,gain:g}}
 bed('canopy','lowpass',3100,buses.ambient);bed('wind','bandpass',820,buses.ambient);bed('leaves','highpass',2200,buses.weather);bed('roof','bandpass',1950,panner(0,3,0,buses.weather));bed('fan','lowpass',144,panner(-.615,2.615,-2.07,buses.fx));bed('pan','highpass',4900,panner(-1.459,1.004,-6.369,buses.fx));bed('brew','bandpass',700,panner(1.854,1.02,-6.264,buses.fx));bed('servo','bandpass',2050,buses.fx);mix()
 }
 function pulse(hz:number,endHz:number,duration:number,level:number,destination:AudioNode,type:OscillatorType='sine',start?:number){if(!c||all.size>52)return;const s=c.createOscillator(),g=c.createGain(),now=start??c.currentTime;s.type=type;s.frequency.setValueAtTime(hz,now);s.frequency.exponentialRampToValueAtTime(Math.max(18,endHz),now+duration);g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(Math.max(.001,level),now+.012);g.gain.exponentialRampToValueAtTime(.0001,now+duration);s.connect(g);g.connect(destination);all.add(s);s.onended=()=>{all.delete(s);s.disconnect();g.disconnect()};s.start(now);s.stop(now+duration+.03)}
 function grain(duration:number,hz:number,level:number,dest:AudioNode,start?:number){if(!c||!noise||all.size>52)return;const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain(),t=start??c.currentTime;s.buffer=noise;f.type='bandpass';f.frequency.value=hz;f.Q.value=.5;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.001,level),t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+duration);s.connect(f);f.connect(g);g.connect(dest);all.add(s);s.onended=()=>{all.delete(s);s.disconnect();f.disconnect();g.disconnect()};s.start(t,seedNoise(counter++)*2,duration+.04)}
 function playTone(f:number,on:boolean,key:string){if(!c||!atDesk||!phones)return;const existing=held.get(key);if(!on){if(existing){held.delete(key);val(existing.env.gain,.0001,.033);existing.osc.stop(c.currentTime+.22)}return}if(existing||held.size>=12)return
 const osc=c.createOscillator(),env=c.createGain(),t=c.currentTime;osc.type='triangle';osc.frequency.value=f;env.gain.value=.0001;env.gain.exponentialRampToValueAtTime(.175,t+.024);env.gain.setTargetAtTime(.085,t+.035,.32);osc.connect(env);env.connect(atDesk);env.connect(phones);all.add(osc);osc.onended=()=>{all.delete(osc);env.disconnect();osc.disconnect()};osc.start();held.set(key,{osc,env})
 }
 function release(){if(!c)return;for(const [k] of held)playTone(0,false,k);paused=true;mix();for(const b of Object.values(beds))val(b.gain.gain,0,.025);nextNote=0;tickAt=-1}
 return {
 async unlock(){if(dead)return;if(!c)startup();paused=false;mix();if(c!.state==='suspended'){ready??=c!.resume().finally(()=>{ready=null});await ready}},
 tick(f:AudioFrame){if(!c||dead||c.state!=='running'||paused)return;const t=c.currentTime;if(tickAt>=0&&t-tickAt<.035)return;tickAt=t;const now=sampleLight(f.hour),w=weatherAt(f.weather),wind=windAt(f.position.x,f.position.z,f.elapsed,317)*w.wind,s=f.sheltered
 const l=c.listener,px=f.position.x,py=f.position.y,pz=f.position.z;if(l.positionX){l.positionX.value=px;l.positionY.value=py;l.positionZ.value=pz;l.forwardX.value=-Math.sin(f.yaw);l.forwardY.value=0;l.forwardZ.value=-Math.cos(f.yaw);l.upX.value=0;l.upY.value=1;l.upZ.value=0}else{l.setPosition(px,py,pz);l.setOrientation(-Math.sin(f.yaw),0,-Math.cos(f.yaw),0,1,0)}
 // The rail moment brings the far trees forward. No new bus, no
 // rescheduling the room loop, and the player's volume choices remain intact.
 const listening=f.listen>0
 if(listening!==previousListen){
  previousListen=listening
  val(buses.ambient.gain,listening?1.38:1,.25)
  if(listening){
   nextBird=t+.24
   grain(.7,1150,.27,trees[1],t+.08)
   grain(.96,1650,.31,trees[0],t+.41)
  }
 }
 val(beds.canopy.gain.gain,(s?.043:.092)+now.insect*.014,.22);val(beds.canopy.filter.frequency,listening?4650:s?1400:3900,.2);val(beds.wind.gain.gain,(.028+wind*.19)*(s&&!listening?.52:1),.3);val(beds.wind.filter.frequency,375+wind*1250,.31)
 val(beds.leaves.gain.gain,w.rain*(s?.13:.36),.32);val(beds.roof.gain.gain,w.rain*(s?.95:.38),.32);val(beds.fan.gain.gain,f.fan?.65:0,.6);val(beds.pan.gain.gain,f.frying?.65:0,.25);val(beds.brew.gain.gain,f.brewing?.46:0,.2);val(beds.servo.gain.gain,Math.min(.078,Math.abs(f.zoomVelocity)*.034),.055);val(atDesk!.gain,f.headphones?0:listening?.28:1,.18);val(phones!.gain,f.headphones?(listening?.20:.72):0,.18)
 if(t>=nextBird){
  nextBird=t+3+seedNoise(counter++)*12
  const x=seedNoise(counter++),tree=trees[x<.5?0:1]
  if(now.bird>.22&&w.rain<.6){
   pulse(2150+x*700,3400+x*500,.14,.067,tree)
   pulse(2880,2170,.23,.052,tree,'sine',t+.2)
  }else if(now.insect>.3&&w.rain<.6){
   for(let i=0;i<3;i++)pulse(4630+x*580,4530+x*550,.08,.021,tree,'sine',t+i*.105)
  }
 }
 if(t>=nextDrip){
  nextDrip=t+.58+seedNoise(counter++)*3
  if(w.rain>.1||f.weather==='drying'){
   const x=seedNoise(counter++),eave=eaves[x<.5?0:1]
   pulse(1250+x*920,590,.085,.089,eave)
   grain(.15,2640,.063,eave,t+.028)
  }
 }
 if(f.weather==='storm'){if(nextThunder===0)nextThunder=t+14;if(t>nextThunder){grain(1.8,125,.42,buses.weather);pulse(71,36,1.6,.13,buses.weather);nextThunder=t+31+seedNoise(counter++)*12}}else nextThunder=0
 musicEnabled=f.loop;if(musicEnabled){if(nextNote<t-.4)nextNote=t+.03;let guard=0;while(nextNote<t+.09&&guard++<3){const hz=seq[step++%seq.length];pulse(hz,hz,.39,.105,f.headphones?phones!:atDesk!,'triangle',nextNote);nextNote+=.39}}else{nextNote=0;step=0}
 },footstep(side,surface,position){
  if(!c||paused)return
  const u=seedNoise(counter++),wood=surface==='wood'
  const tread=wood&&position&&position.y<1.55&&position.y> -1.1
  pulse((wood?138:81)+u*30,wood?60:43,.12,wood?.25:.18,buses.foot)
  grain(.11+u*.08,(wood?800:1400)+(side>0?154:0)+u*420,wood?.3:.5,buses.foot)
  if(tread)pulse(284+u*14,214,.19,.054,buses.foot,'sine',c.currentTime+.019)
  if(!wood)grain(.14,2210+u*490,.19,buses.foot,c.currentTime+.043)
 },
 event(name){if(!c||paused)return;const h=name.toLowerCase();if(kitchenSound(h,c.currentTime,buses.fx,grain,pulse))return;if(/tap|pour|kettle|coffee|brew/.test(h))grain(.36,1850,.32,buses.fx);else if(/door|fridge|chair|hammock/.test(h)){grain(.23,370,.28,buses.fx);pulse(143,68,.12,.11,buses.fx)}else if(/egg|plate|mug/.test(h))pulse(1250,870,.17,.09,buses.fx);else pulse(740,310,.065,.064,buses.fx)},
 note(name,on){if(!c||paused)return;const hz=noteHz(name);if(hz)playTone(hz,on,name.toLowerCase())},
 setLoop(on){musicEnabled=on;if(!on){nextNote=0;step=0}},setMuted(on){muted=on;mix()},setVolume(bus,value){stored[bus]=Math.max(0,Math.min(1,Number.isFinite(value)?value:0));mix()},
 setMusicPosition(pos:Vector3){desk=[pos.x,pos.y,pos.z];if(speakers)at(speakers,...desk as [number,number,number])},release,
 dispose(){if(dead)return;dead=true;release();for(const a of all){try{a.stop()}catch{}a.disconnect()}all.clear();held.clear();for(const b of Object.values(beds)){try{b.source.stop()}catch{} b.source.disconnect();b.gain.disconnect();b.filter.disconnect()}for(const p of fixed)p.disconnect();for(const b of Object.values(buses))b.disconnect();atDesk?.disconnect();phones?.disconnect();master?.disconnect();compress?.disconnect();if(c&&c.state!=='closed')void c.close().catch(()=>{});c=null}
 }
}
