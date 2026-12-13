import {expect,test} from 'bun:test'
import * as T from 'three'
import {Studio} from '../src/flagship/studio'
import {kitchen} from '../src/flagship/kitchen'
import {furniture} from '../src/flagship/music'
import {buildHouse} from '../src/flagship/architecture'
import {Actions} from '../src/actions'
import type {TargetId} from '../src/contracts'
function fixture(make:(s:Studio)=>void){
 const scene=new T.Scene(),s=new Studio(scene,828),a=new Actions();make(s);s.flush()
 let t=0
 const frame=(dt:number)=>{t+=dt;a.tick(dt);for(const run of s.updates)run(dt,a.state,t)}
 const use=(id:TargetId)=>{frame(.17);a.action(id);frame(.01)}
 const get=(name:string)=>{const o=scene.getObjectByName(name);expect(o).toBeDefined();return o!}
 return {a,s,use,get,frame}
}
test('gooseneck: actual water and boil progress drive two independent mechanical instruments',()=>{
 const f=fixture(kitchen),level=f.get('Sight glass / water'),needle=f.get('Boil dial / needle');f.frame(.1);const cold=needle.rotation.z
 expect(level.visible).toBe(false);f.use('tap');expect(level.visible).toBe(true);expect(needle.rotation.z).toBeCloseTo(cold)
 f.use('kettle');f.frame(2);const warming=needle.rotation.z;f.frame(6);expect(Math.abs(warming-cold)).toBeGreaterThan(.5);expect(Math.abs(needle.rotation.z-warming)).toBeGreaterThan(.5)
 f.use('filter');f.use('filter');f.use('brewer');f.frame(3);f.use('brewer');f.frame(5);expect(level.visible).toBe(false)
})
test('cooktop: residual warmth remains readable after power off but the egg stops cooking',()=>{
 const f=fixture(kitchen),warm=f.get('Hot surface / telltale'),power=f.get('Cooktop / power');f.frame(.1);expect(warm.visible).toBe(false)
 f.use('fridge');f.use('egg');f.use('pan');f.use('stove');f.frame(2.4);expect(warm.visible).toBe(true);expect(power.visible).toBe(true)
 f.use('stove');const progress=f.a.state.eggProgress;f.frame(.6);expect(warm.visible).toBe(true);expect(power.visible).toBe(false)
 f.frame(24);expect(warm.visible).toBe(false);expect(f.a.state.eggProgress).toBe(progress)
})
test('music glass changes on arming, actual note press, transport on/off and headphones; idle does not upload',()=>{
 const f=fixture(furniture),display=f.get('Studio / live monitor') as T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>,map=display.material.map! as T.DataTexture
 const image=()=>Uint8Array.from(map.image.data as Uint8Array)
 f.frame(.1);const idle=image(),version=map.version;f.frame(1);expect(map.version).toBe(version)
 f.use('keys');expect(image()).not.toEqual(idle);const armed=image();f.s.notes.add('C4');f.frame(.2);expect(image()).not.toEqual(armed)
 f.s.notes.clear();f.frame(.1);expect(image()).toEqual(armed);f.use('loop');const looping=image();expect(looping).not.toEqual(armed)
 f.use('headphones');expect(image()).not.toEqual(looping);f.use('keys');f.use('headphones');expect(image()).toEqual(idle)
})
test('sliding door: target follows actual physical grip for full travel',()=>{
 const f=fixture(buildHouse),door=f.s.art.door!,target=f.s.targets.find(t=>t.id==='door')!
 for(const offset of [0,.53,1.06]){door.position.x=-4.78+offset;f.frame(.02);expect(target.position.distanceTo(door.localToWorld(new T.Vector3(-.448,1.08,.075)))).toBeLessThan(.035)}
})
test('body weight depresses both actual seat fabrics, fixes the seams, and relaxes on standing',()=>{
 const f=fixture(furniture);f.frame(.1)
 for(const [id,name] of [['chair','Canvas seat / load'],['hammock','hammockCloth']] as const){
  const surface=f.get(name).children.find(o=>o instanceof T.Mesh) as T.Mesh
  const morph=surface.geometry.morphAttributes.position?.[0]
  expect(morph).toBeDefined();expect(surface.morphTargetInfluences![0]).toBe(0)
  const deltas=Array.from({length:morph.count},(_,i)=>morph.getY(i))
  expect(Math.min(...deltas)).toBeLessThan(-.065);expect(Math.max(...deltas)).toBeCloseTo(0,4)
  f.use(id);f.frame(.8);expect(surface.morphTargetInfluences![0]).toBeGreaterThan(.96)
  f.a.stand();f.frame(1);expect(surface.morphTargetInfluences![0]).toBeLessThan(.01)
 }
})

test('brew scale distinguishes the next pour from the passive drain, through to serving',()=>{
 const f=fixture(kitchen),screen=f.get('Scale / brew status') as T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>,map=screen.material.map as T.DataTexture
 // Read the actual LCD, not its input state. The status glyphs used below
 // are sampled at dot centres so changes in decorative meter pixels cannot fake a label.
 const glyphs:Record<string,string>={A:'010101111101101',B:'110101110101110',D:'110101101101110',E:'111100110100111',I:'111010010010111',L:'100100100100111',M:'101111111101101',N:'101111111111101',O:'010101101101010',P:'110101110100100',R:'110101110101101',S:'011100010001110',T:'111010010010010',U:'101101101101111',W:'101101111111101',Y:'101101010010010',' ':'000000000000000'}
 const label=(expected:string)=>{
  const {width,height,data}=map.image,buffer=data as Uint8Array
  for(let n=0;n<expected.length;n++){
   let word=''
   for(let y=0;y<5;y++)for(let x=0;x<3;x++){
    const column=3+n*8+x*2,row=2+y*2
    word+=buffer[((height-1-row)*width+column)*4]>128?'1':'0'
   }
   expect(word,expected+' letter '+(n+1)).toBe(glyphs[expected[n]])
  }
 }
 f.frame(.02);label('IDLE');const idle=map.version;f.frame(1);expect(map.version).toBe(idle)
 f.use('tap');f.use('kettle');f.use('filter');label('PAPER');f.use('filter');label('SET')
 f.frame(7);f.use('brewer');label('BLOOM');f.frame(3.1);label('POUR NOW')
 f.use('brewer');label('POUR');const progress=f.a.state.brewProgress
 expect(f.a.prompt('brewer')).toBe('Check brewing coffee');f.frame(.5);expect(f.a.state.brewProgress).toBeGreaterThan(progress)
 const level=f.get('Sight glass / water');expect(level.visible).toBe(true);const first=level.scale.y
 f.frame(.7);expect(level.scale.y).toBeLessThan(first);expect(level.scale.y).toBeGreaterThan(0)
 f.frame(3.2);expect(f.a.state.brew).toBe('pouring');label('DRAIN');expect(level.visible).toBe(false)
 expect(f.get('coffeeStream').visible).toBe(false);f.frame(1);label('READY');f.use('brewer');label('IDLE')
})
