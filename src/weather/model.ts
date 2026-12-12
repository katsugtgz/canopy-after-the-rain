import type { Weather } from '../contracts'
const limit=(v:number,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v))
export const clockWrap=(h:number)=>((h%24)+24)%24
export const smooth=(x:number)=>{const t=limit(x);return t*t*(3-2*t)}
export const seedNoise=(n:number)=>{const v=Math.sin(n*78.233+42.17)*43758.5453;return v-Math.floor(v)}
const controls:Record<Weather,[number,number,number,number]>={clear:[.09,0,.21,.07],broken:[.4,0,.35,.16],overcast:[.86,0,.43,.27],fog:[.5,0,.17,.83],drizzle:[.73,.27,.3,.38],downpour:[.94,.93,.74,.55],storm:[1,1,.97,.68],drying:[.39,0,.29,.26]}
export function weatherAt(w:Weather){const [cloud,rain,wind,fog]=controls[w];return {cloud,rain,wind,fog,wet:w==='drying'?.82:rain*.9,insideWet:w==='drying'?.08:rain*.06}}
export type WeatherState=ReturnType<typeof weatherAt>
export function transitionWeather(s:WeatherState,w:Weather,dt:number):WeatherState{const t=weatherAt(w),a=1-Math.exp(-limit(dt,0,.25)*1.2),d=limit(dt,0,.25),blend=(v:number,b:number)=>v+(b-v)*a, rain=blend(s.rain,t.rain)
 return {rain,cloud:blend(s.cloud,t.cloud),fog:blend(s.fog,t.fog),wind:blend(s.wind,t.wind),wet:limit(s.wet+d*(rain*.48*(1-s.wet)-(.005+.017*(1-t.cloud))*(1-rain)*s.wet)),insideWet:limit(s.insideWet+d*(rain*.025*(.11-s.insideWet)-.012*s.insideWet))}}
export function windAt(x:number,z:number,t:number,seed:number){const e=seed*.013+z*.042-x*.031;return (.48+.24*Math.sin(t*.61+e)+.16*Math.sin(t*.27+e*1.2)+.12*Math.sin(t*1.14+e*.4))}
export const dayPresets=[['Before dawn',4.5],['Subuh',5+5/60],['Sunrise',6.25],['After rain',9.5],['High sun',12.5],['Late afternoon',16.5],['Senja',17+35/60],['Last blue',18+20/60],['Night',22]] as const
export function sampleLight(h:number){const t=clockWrap(h),angle=(t-6)*Math.PI/12,e=Math.sin(angle),sun=smooth((e+.083)/.24),twilight=smooth((e+.43)/.53),gold=Math.exp(-Math.pow((e-.045)/.20,2))
 return {e,sun,twilight,gold,sky:smooth((e+.42)/1.0),bird:smooth((e+.02)/.28)*(1-smooth((e-.6)/.34)),insect:1-smooth((e+.21)/.56),direction:[-Math.cos(angle)*.75,e,Math.cos(angle)*.16+.61] as const}}
export function stormPulse(elapsed:number,seed:number,reduce:boolean){const t=((elapsed+seedNoise(seed)*18)%47+47)%47;return reduce?0:t>=31&&t<31.65?Math.exp(-(t-31)*9)*.58:0}
