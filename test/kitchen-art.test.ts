import {expect,test} from 'bun:test'
import {Scene} from 'three'
import {Studio} from '../src/flagship/studio'
import {kitchen} from '../src/flagship/kitchen'
import {Actions} from '../src/actions'
import type {TargetId} from '../src/contracts'

test('what is on the dripper matches the recipe, two pours separated by a dry pause',()=>{
 const scene=new Scene(),s=new Studio(scene,828),a=new Actions()
 kitchen(s);s.flush()
 let t=0
 const frame=(dt:number)=>{t+=dt;a.tick(dt);for(const run of s.updates)run(dt,a.state,t)}
 const use=(id:TargetId)=>{frame(.17);a.action(id);frame(.01)}
 const paper=scene.getObjectByName('Folded filter paper'),grounds=scene.getObjectByName('Coffee bed')
 expect(paper).toBeDefined();expect(grounds).toBeDefined()
 frame(.1);expect(paper!.visible).toBe(false);expect(grounds!.visible).toBe(false)
 use('filter');expect(paper!.visible).toBe(true);expect(grounds!.visible).toBe(false)
 use('filter');expect(grounds!.visible).toBe(true)
 use('tap');use('kettle');frame(6.1);use('brewer');frame(.7);expect(s.art.coffeeStream?.visible).toBe(true)
 frame(2.4);expect(s.art.coffeeStream?.visible).toBe(false)
 use('brewer');frame(.7);expect(s.art.coffeeStream?.visible).toBe(true)
 frame(5);expect(s.art.coffeeStream?.visible).toBe(false)
 use('mug');expect(grounds!.visible).toBe(false)
 frame(.5)
 const jet=scene.getObjectByName('Carafe to cup')!
 expect(jet.visible).toBe(true);expect(s.art.coffeeCarafe?.visible).toBe(true)
 scene.updateMatrixWorld()
 const mug=s.art.mug!,dx=jet.matrixWorld.elements[12]-mug.matrixWorld.elements[12],dz=jet.matrixWorld.elements[14]-mug.matrixWorld.elements[14]
 expect(Math.hypot(dx,dz)).toBeLessThan(.04)
 frame(1);expect(jet.visible).toBe(false)
})

test('turning off the hob during a flip stops cooking, not gravity or the spatula',()=>{
 const scene=new Scene(),s=new Studio(scene,828),a=new Actions()
 kitchen(s);s.flush()
 let t=0
 const frame=(dt:number)=>{t+=dt;a.tick(dt);for(const run of s.updates)run(dt,a.state,t)}
 const use=(id:TargetId)=>{frame(.17);a.action(id);frame(.01)}
 use('fridge');use('egg');use('pan');use('stove');frame(9.1);use('pan');use('stove');frame(1)
 expect(a.state.egg).toBe('turning');expect(a.state.heating).toBe(false)
 expect(s.art.eggLiquid!.rotation.z).toBeCloseTo(Math.PI,3)
 expect(s.art.eggLiquid!.position.y).toBeCloseTo(.028,3)
})
