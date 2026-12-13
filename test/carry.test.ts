import {expect,test} from 'bun:test'
import {PerspectiveCamera,Vector3} from 'three'
import {GameplayVisual} from '../src/gameplay-visual'
import {verticalFov} from '../src/lens'
import {Actions} from '../src/actions'
test('held egg and mug stay inside portrait and landscape frames, including the long lens',()=>{
 const play=new Actions()
 play.action('fridge');play.tick(.3);play.action('egg')
 const fx=new GameplayVisual({targets:[],solids:[],spawn:{x:0,y:0,z:0,yaw:0},art:{},ground:()=>0,roof:()=>null})
 for(const aspect of [360/800,844/390,1366/768])for(const zoom of [1,5.2])for(const base of [55,68,86]){
  const fov=verticalFov(base,zoom),cam=new PerspectiveCamera(fov,aspect,.055,370)
  const {carryScale,mugX,mugY}=fx.tick(.03,play.state,zoom,1,aspect,fov)
  const egg=fx.carry.position
  for(const [x,y,z] of [[egg.x+.05*carryScale,egg.y-.07*carryScale,egg.z+.045*carryScale],[mugX+.09*carryScale,mugY-.018*carryScale,-.69+.06*carryScale]]){
   const p=new Vector3(x,y,z).project(cam)
   expect(p.x).toBeLessThan(.97);expect(p.y).toBeGreaterThan(-.94)
   expect(p.x).toBeGreaterThan(.1)
  }
 }
})
