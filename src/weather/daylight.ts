import * as T from 'three'
import {clockWrap,smooth,type WeatherState} from './model'

// Times are local scene hours, not wall-clock or geographical claims. Our
// open pavilion faces the valley rather than the reference house's blinds.
type Key = readonly [
 hour:number,sky:number,rim:number,mist:number,density:number,skyBounce:number,
 soil:number,hemi:number,direct:number,intensity:number,azimuth:number,elevation:number,
 shaft:number,vignette:number
]
const keys:readonly Key[]=[
 [0,0x020713,0x132641,0x1c3156,.021,0x617799,0x46404a,.55,0x94b3ee,.30, -32,59,0,.52],
 [4.25,0x091631,0x1a4694,0x2b5091,.033,0x5276c5,0x33313b,.69,0x4575dc,.56, -29,12,.012,.45],
 [5+5/60,0x0f2557,0x356ee0,0x4172bb,.024,0x7ba2e8,0x46405b,1.13,0x548eff,1.16,-21,18,.082,.41],
 [5.55,0x193969,0x93b5ee,0x6892c7,.023,0x94b0ea,0x393745,1.13,0x8eaeff,1.48,-19,20,.10,.37],
 [5.9,0x285284,0xdb9b72,0xdba47f,.021,0xb4c3e4,0x544135,1.18,0xffb970,1.94,-18,21,.15,.34],
 [6.25,0x4c739c,0xffd18c,0xf2ba79,.018,0xc6d0df,0x5d493a,1.27,0xffcf7d,2.94,-16,24,.165,.32],
 [8.25,0x467cb8,0xffe1ae,0xe1c59d,.016,0xd9eaff,0x645543,1.52,0xffe1ae,2.9,-11,39,.071,.27],
 [12,0x487fbe,0xd9e8fd,0xa4c3df,.012,0xd8e9ff,0x615642,1.84,0xfff3de,3.07,24,68,0,.22],
 [15,0x5482b4,0xc9d6ee,0x9fb3ce,.014,0xdce1ed,0x665847,1.6,0xffe5c4,2.76,62,45,.04,.26],
 [17+35/60,0x252a57,0xf98242,0xc68467,.02,0x9da8cd,0x633d35,1.07,0xff9f5a,2.42,74,22,.16,.38],
 [18+20/60,0x141b4e,0xb07083,0x844e72,.029,0x727ccc,0x382e44,.91,0xad8bc0,.82,80,12,.032,.42],
 [19,0x101631,0x403860,0x384772,.024,0x646d9d,0x383441,.83,0x7392e1,.44,76,9,0,.44],
 [24,0x020713,0x132641,0x1c3156,.021,0x617799,0x46404a,.55,0x94b3ee,.30, -32,59,0,.52],
]
const polar=Math.PI/180
const overcast=new T.Color(0x879aaa)
const haze=new T.Color(0x99b0c4)
const neutral=new T.Color(0xd7e5ff)
type SkyPatch={topC:{value:T.Color},horizonC:{value:T.Color},sunDir:{value:T.Vector3},day:{value:number},gold:{value:number}}

// One scratch colour per world, no gradient texture upload and no additional
// directional lights or shadow maps when changing the time or weather.
export function daylight(sky:SkyPatch,fog:T.FogExp2,sun:T.DirectionalLight,hemi:T.HemisphereLight){
 const scratch=new T.Color()
 let a=keys[0],b=keys[1],s=0
 const mix=(i:number)=>a[i]+(b[i]-a[i])*s
 function tint(out:T.Color,i:number){return out.setHex(a[i]).lerp(scratch.setHex(b[i]),s)}
 const state={shaft:0,vignette:0}
 return (hour:number,w:WeatherState,flash:number)=>{
  const h=clockWrap(hour)
  let n=1;while(n<keys.length-1&&h>keys[n][0])n++
  a=keys[n-1];b=keys[n]
  s=smooth((h-a[0])/(b[0]-a[0]))
  const flat=smooth((w.cloud-.13)/.83),skyDay=smooth((h-5.35)/1.1)*(1-smooth((h-17.5)/1.1))
  const elev=mix(11)*polar,az=mix(10)*polar,r=Math.cos(elev)
  tint(sky.topC.value,1).lerp(overcast,flat*(.08+.54*skyDay))
  tint(sky.horizonC.value,2).lerp(haze,flat*(.17+.56*skyDay))
  sky.sunDir.value.set(Math.sin(az)*r,Math.sin(elev),Math.cos(az)*r)
  sky.day.value=skyDay*(1-flat*.85)
  sky.gold.value=mix(12)*sky.day.value*2.6
  tint(fog.color,3).lerp(haze,flat*(.15+.65*skyDay))
  fog.density=mix(4)+w.fog*.020
  tint(hemi.color,5).lerp(neutral,.18*flat)
  tint(hemi.groundColor,6)
  hemi.intensity=mix(7)+flash*.74
  sun.position.copy(sky.sunDir.value).multiplyScalar(34)
  tint(sun.color,8).lerp(neutral,.55*flat)
  sun.intensity=mix(9)*(1-.86*flat)+flash*1.6
  // Let one side fade completely before the opposite opening takes over.
  const open=1-smooth((h-8.25)/1.75)+smooth((h-14)/1.8)
  state.shaft=mix(12)*open*(1-flat)*(1-smooth((w.rain-.01)/.32))
  state.vignette=mix(13)
  return state
 }
}
