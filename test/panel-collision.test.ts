import {test,expect} from 'bun:test'
import {Group} from 'three'
import {PanelCollider} from '../src/panel-collision'
import {blocks} from '../src/controller'

test('a moving refrigerator edge collides where it is, not across its former opening',()=>{
 const door=new Group()
 const collider=new PanelCollider(door,{id:'fridgeDoor',minX:0,maxX:.8,minY:.5,maxY:1.73,minZ:-.035,maxZ:.035},'swing',-Math.PI/2)
 const hit=(x:number,z:number)=>collider.boxes.some(box=>blocks(x,0,z,box))
 expect(hit(.64,0)).toBe(true)
 door.rotation.y=-Math.PI/2;collider.update()
 expect(hit(.64,0)).toBe(false)
 expect(hit(0,.68)).toBe(true)
 expect(collider.wouldCloseOnto({x:.52,z:.58,y:0,yaw:0})).toBe(true)
 expect(collider.wouldCloseOnto({x:1.2,z:1.25,y:0,yaw:0})).toBe(false)
})
test('closing a translated pocket panel rejects the occupied opening',()=>{
 const door=new Group();door.position.set(1,0,4)
 const collider=new PanelCollider(door,{id:'door',minX:.45,maxX:1.55,minY:0,maxY:2.35,minZ:3.97,maxZ:4.03},'slide',1.05)
 door.position.x+=1.05;collider.update()
 expect(collider.boxes.some(box=>blocks(.89,0,4,box))).toBe(false)
 expect(collider.wouldCloseOnto({x:.89,z:4,y:0,yaw:0})).toBe(true)
})
