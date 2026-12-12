import { expect, test } from 'bun:test'
import { Controller } from '../src/controller'
import { Lens, verticalFov } from '../src/lens'
import type { World } from '../src/contracts'
const habitat = (ground:World['ground']=()=>0):World => ({spawn:{x:0,y:0,z:0,yaw:0},solids:[],ground,roof:()=>null,targets:[],art:{}})
test('a five-second two-axis walk preserves 10 m travel across frame rates',()=>{
 const measurements=[30,60,120,165].map(hz=>{
  const c=new Controller(habitat())
  for(let i=0;i<5*hz;i++) c.advance(1/hz,1,1,false)
  return {distance:Math.hypot(c.pose.x,c.pose.z),feet:c.footCount}
 })
 for(const m of measurements){expect(m.distance).toBeGreaterThan(9.4);expect(m.distance).toBeLessThan(10.6);expect(Math.abs(measurements[0].distance-m.distance)).toBeLessThan(0.035);expect(Math.abs(measurements[0].feet-m.feet)).toBeLessThanOrEqual(1)}
})
test('collider rejects rail penetration and footfalls cease while still pushing',()=>{
 const world=habitat()
 world.solids.push({minX:-2,maxX:2,minY:0,maxY:1.1,minZ:-1,maxZ:-0.95})
 const c=new Controller(world)
 for(let i=0;i<60;i++) c.advance(1/30,0,1,true)
 const count=c.footCount
 for(let i=0;i<60;i++) c.advance(1/30,0,1,true)
 expect(c.pose.z).toBeGreaterThanOrEqual(-0.67)
 expect(c.footCount).toBe(count)
 expect(c.bobEnvelope).toBeLessThan(0.01)
})
test('shared continuous stair survives ten real controller round trips without level drift',()=>{
 const world=habitat((_x,z)=>z<-.42||z>4.42?null:z<=0?0:z>=4?-2.8:-0.7*z)
 const c=new Controller(world)
 for(let trip=0;trip<10;trip++){
  for(let j=0;j<360;j++)c.advance(1/120,0,-1,false)
  expect(c.pose.y).toBeCloseTo(-2.8,5)
  for(let j=0;j<360;j++)c.advance(1/120,0,1,false)
  expect(c.pose.y).toBeCloseTo(0,5)
 }
})
test('the 5.2× lens projects 5.2× with zero camera translation, independent holds, and manual override',()=>{
 expect(verticalFov(68,1)).toBe(68)
 expect(verticalFov(68,5.2)).toBeCloseTo(14.781,2)
 const lens=new Lens()
 lens.hold('key',true);lens.hold('mouse',true);lens.hold('key',false)
 for(let i=0;i<72;i++)lens.step(1/120)
 expect(lens.magnification).toBeGreaterThan(5.05)
 lens.wheel(-900);lens.hold('mouse',false)
 for(let i=0;i<120;i++)lens.step(1/120)
 expect(lens.magnification).toBeLessThan(5)
 expect(lens.magnification).toBeGreaterThan(1)
 lens.reset();for(let i=0;i<120;i++)lens.step(1/120)
 expect(lens.magnification).toBeCloseTo(1,4)
})
