import {test,expect} from 'bun:test'
import {DirectionalLight,FogExp2,Scene,Vector3} from 'three'
import {createAtmosphere} from '../src/atmosphere'
import {buildWorld} from '../src/world'

test('the same clear house wakes from a cool, luminous valley into low warm sunlight',()=>{
 const scene=new Scene(),world=buildWorld(scene)
 const sky=createAtmosphere(scene,world,39641)
 const sun=scene.children.flatMap(o=>o.children).find(o=>o instanceof DirectionalLight) as DirectionalLight
 const frame={dt:.1,hour:5+5/60,weather:'clear' as const,elapsed:0,position:new Vector3(-1.8,1.62,-3.2),quality:'Balanced' as const,noFlash:true,motion:0}
 sky.tick(frame)
 const fog=scene.fog as FogExp2
 expect(fog.color.b).toBeGreaterThan(fog.color.r*3)
 expect(fog.density).toBeGreaterThan(.02)
 expect(sun.position.y).toBeGreaterThan(0)
 expect(sun.color.b).toBeGreaterThan(3*sun.color.r)
 const blue=sun.intensity
 expect(blue).toBeGreaterThan(.6)
 sky.tick({...frame,hour:6.25})
 expect(sun.color.r).toBeGreaterThan(2*sun.color.b)
 expect(sun.intensity).toBeGreaterThan(blue)
 expect(sun.position.y/sun.position.length()).toBeLessThan(.6)
 expect(fog.density).toBeLessThan(.04)
 sky.dispose();world.dispose?.()
 expect(scene.fog).toBeNull()
})

test('light shafts follow the open deck, weather and comfort; no house fixtures float in created worlds',()=>{
 const scene=new Scene(),world=buildWorld(scene)
 const sky=createAtmosphere(scene,world,39641)
 const frame={dt:.25,hour:6.25,weather:'clear' as const,elapsed:0,position:new Vector3(-1.8,1.62,-3.2),quality:'Balanced' as const,noFlash:true,motion:1}
 sky.tick(frame)
 const shafts=scene.getObjectByName('Valley • filtered beams'),film=scene.getObjectByName('Lens • falloff'),dust=scene.getObjectByName('Valley • dust')
 expect(shafts?.visible).toBe(true);expect(dust?.visible).toBe(true)
 expect(film?.visible).toBe(true)
 sky.tick({...frame,motion:0})
 expect(dust?.visible).toBe(false);expect(scene.userData.foliageMotion).toBe(0)
 expect(shafts?.visible).toBe(true)
 sky.tick({...frame,hour:22})
 expect(shafts?.visible).toBe(false)
 for(let i=0;i<24;i++)sky.tick({...frame,weather:'storm'})
 expect(shafts?.visible).toBe(false)
 expect(dust?.visible).toBe(false)
 sky.dispose()
 expect(scene.getObjectByName('Lens • falloff')).toBeUndefined()
 const fresh=createAtmosphere(scene,{...world,art:{},targets:[]},7)
 fresh.tick(frame)
 expect(scene.getObjectByName('Valley • filtered beams')).toBeUndefined()
 fresh.dispose();world.dispose?.()
})
