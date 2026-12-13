import {expect,test} from 'bun:test'
import {Scene,Vector3} from 'three'
import {buildWorld} from '../src/world'
import {createAtmosphere} from '../src/atmosphere'
import {defaultState} from '../src/actions'
test('pendant switch travels; creek lights sleep in daylight, storms or reduced motion',()=>{
 const scene=new Scene(),world=buildWorld(scene),state=defaultState()
 const sky=createAtmosphere(scene,world,5)
 const frame={hour:22,dt:.2,elapsed:2,position:new Vector3(),weather:'clear' as const,quality:'Low' as const,noFlash:false,motion:1}
 const switchArm=scene.getObjectByName('Kitchen rocker')
 const swarm=scene.getObjectByName('Creek • fireflies')
 expect(switchArm).toBeDefined();expect(swarm).toBeDefined()
 world.tick?.(.25,state);const old=switchArm!.rotation.x
 state.insideLight=true;world.tick?.(.25,state)
 expect(Math.abs(switchArm!.rotation.x-old)).toBeGreaterThan(.12)
 sky.tick(frame);expect(swarm!.visible).toBe(true)
 sky.tick({...frame,hour:12});expect(swarm!.visible).toBe(false)
 sky.tick({...frame,motion:0});expect(swarm!.visible).toBe(false)
 for(let i=0;i<20;i++)sky.tick({...frame,weather:'storm'})
 expect(swarm!.visible).toBe(false)
 sky.dispose();world.dispose?.()
})
