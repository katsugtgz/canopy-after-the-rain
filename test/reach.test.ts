import {test,expect} from 'bun:test'
import {PerspectiveCamera,Vector3,Mesh,BoxGeometry} from 'three'
import type {World,Target,TargetId} from '../src/contracts'
import {defaultState} from '../src/actions'
import {Reach,Press} from '../src/reach'
const point=(id:TargetId,x:number,z=-1):Target=>({id,label:id,position:new Vector3(x,0,z),radius:.16})
const scenario=(...targets:Target[])=>{
 const camera=new PerspectiveCamera(65,1.75,.05,300)
 const world:World={spawn:{x:0,y:0,z:0,yaw:0},solids:[],targets,art:{},ground:()=>0,roof:()=>null}
 const state=defaultState(),ignore=new Set<string>(), r=new Reach()
 const shot=(target:Target)=>{const p=target.position.clone().project(camera);return r.pick(camera,world,state,ignore,p.x,p.y)}
 return {r,camera,world,state,ignore,shot}
}
test('direct picking is local to its pixel, never falls back to the object under the reticle',()=>{
 const left=point('stove',-.55),right=point('pan',.32),middle=point('plate',0)
 const {shot,r,camera,world,state,ignore}=scenario(left,right,middle)
 expect(r.pick(camera,world,state,ignore)).toBe(middle)
 expect(shot(left)).toBe(left);expect(shot(right)).toBe(right)
 expect(r.pick(camera,world,state,ignore,.84,-.47)).toBeNull()
 expect(r.pick(camera,world,state,ignore,-1.1,0)).toBeNull()
 left.position.z=-2
 expect(shot(left)).toBeNull()
})
test('distance, visibility and solid blockers are shared with center control',()=>{
 const a=point('egg',0),{world,shot,state,ignore}=scenario(a)
 expect(shot(a)).toBeNull();state.fridgeOpen=true;expect(shot(a)).toBe(a)
 state.hand='egg';expect(shot(a)).toBeNull();state.hand='empty';state.egg='served';expect(shot(a)).toBeNull();state.egg='none'
 world.solids.push({minX:-1,maxX:1,minY:-1,maxY:1,minZ:-.65,maxZ:-.56,id:'door'})
 expect(shot(a)).toBeNull();ignore.add('door');expect(shot(a)).toBe(a)
 const block=new Mesh(new BoxGeometry(.3,.3,.1));block.position.z=-.45;block.updateMatrixWorld();world.occluders=[block]
 expect(shot(a)).toBeNull()
 world.occluders=[];a.position.z=-1.8;state.seat='desk';expect(shot(a)).toBeNull()
 a.position.z=1;expect(shot(a)).toBeNull()
})
const down=(id=1,x=60,t=100)=>({pointerId:id,clientX:x,clientY:44,timeStamp:t,pointerType:'touch',button:0,buttons:1,isPrimary:id===1,type:'pointerdown'})
const up=(x=60,t=180)=>({...down(1,x,t),buttons:0,type:'pointerup'})
test('only an intentional single release on the same object can act',()=>{
 const p=new Press(),a=point('fan',0)
 p.begin(down(),a);expect(p.end(up(62),a)).toBe(a);expect(p.end(up(),a)).toBeNull()
 p.begin(down(),a);expect(p.end(up(),point('desk',0))).toBeNull()
 p.begin(down(),a);expect(p.end(up(60,612),a)).toBeNull()
 p.begin(down(),a);p.move(down(1,91));expect(p.end(up(),a)).toBeNull()
 p.begin(down(),a);p.begin(down(2),a);expect(p.end(up(),a)).toBeNull()
 p.begin(down(),a);p.cancel();expect(p.end(up(),a)).toBeNull()
 p.begin(down(),a);expect(p.end({...up(),type:'pointercancel'},a)).toBeNull()
 p.begin(down(),a);expect(p.end({...up(),type:'lostpointercapture'},a)).toBeNull()
 p.begin({...down(),button:2},a);expect(p.end(up(),a)).toBeNull()
 p.begin(down(),a);expect(p.end({...up(),buttons:2},a)).toBeNull()
 p.begin({...down(),pointerType:'mouse'},a);expect(p.end({...up(69),pointerType:'mouse'},a)).toBeNull()
})
test('a gesture never accepts a different action on the same station or an interrupted primary button',()=>{
 const a=point('pan',.1),p=new Press()
 p.begin(down(),a,'Watch the egg set')
 expect(p.end(up(),a,'Turn egg with spatula')).toBeNull()
 p.begin(down(),a)
 p.move({...down(),type:'pointermove',buttons:0})
 expect(p.end(up(),a)).toBeNull()
 p.begin(down(),a)
 expect(p.end({...up(),isPrimary:false},a)).toBeNull()
})
