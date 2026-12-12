export const DEFAULT_KEYS={forward:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD',interact:'KeyE',zoom:'KeyC'} as const
export type Binding=keyof typeof DEFAULT_KEYS
export type Keys=Record<Binding,string>
export const PRIMARY_KEYS:ReadonlyArray<Binding>=['forward','back','left','right','interact','zoom']
export const BIND_LABEL:Record<Binding,string>={forward:'Walk forward',back:'Walk back',left:'Step left',right:'Step right',interact:'Interact',zoom:'Hold lens'}
// Escape, menu keys, sip, camera overlays and alternate arrows stay available.
const system=new Set(['KeyF','KeyG','KeyH','KeyM','KeyP','KeyR','KeyT','KeyV'])
const musician=new Set(['KeyA','KeyW','KeyS','KeyD','KeyY','KeyU','KeyJ','KeyK'])
export const keyName=(code:string)=>code.replace(/^Key/,'')
export const canBind=(id:Binding,code:string)=>/^Key[A-Z]$/.test(code)&&!system.has(code)&&(!(id==='interact'||id==='zoom')||!musician.has(code))
export const KEY_CHOICES=Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ',c=>'Key'+c)
export function remap(keys:Keys,id:Binding,code:string):Keys{
 if(keys[id]===code||!canBind(id,code))return keys
 const previous=PRIMARY_KEYS.find(action=>keys[action]===code)
 if(previous&&!canBind(previous,keys[id]))return keys
 return {...keys,...(previous?{[previous]:keys[id]}:{}),[id]:code}
}
export function movement(held:ReadonlySet<string>,keys:Keys){
 const has=(a:string,b:string)=>Number(held.has(a)||held.has(b))
 return {side:has(keys.right,'ArrowRight')-has(keys.left,'ArrowLeft'),forward:has(keys.forward,'ArrowUp')-has(keys.back,'ArrowDown'),brisk:held.has('ShiftLeft')||held.has('ShiftRight')}
}
export const isMovement=(keys:Keys,code:string)=>code===keys.forward||code===keys.back||code===keys.left||code===keys.right||['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight'].includes(code)
