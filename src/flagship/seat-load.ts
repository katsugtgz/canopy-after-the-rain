import * as T from 'three'
import type {Studio} from './studio'

// Morph the fabric only, never the frame. The baked target fixes both anchors;
// normal and depth/morph paths stay in Three, without new draws or per-frame
// buffer writes. Returning to the same seat reuses the buffer.
export function seatLoad(s:Studio,fabric:T.Group,id:'chair'|'hammock'){
 let seat:T.Mesh|undefined,weight=0
 s.updates.push((dt,state)=>{
  if(!seat){
   seat=fabric.children.find((obj):obj is T.Mesh=>obj instanceof T.Mesh)
   if(!seat)return
   const geo=seat.geometry as T.BufferGeometry,pos=geo.getAttribute('position')
   const changes=new Float32Array(pos.count*3),norm=new Float32Array(pos.count*3)
   const pressed=geo.clone(),lower=pressed.getAttribute('position')
   for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i)
    // Sling-chair depth follows its curved panel; sewing rows at both fixed bars don't slide.
    const ax=id==='hammock'?Math.max(0,1-(x/1.694)**2):Math.max(0,1-(x/.313)**2)
    const az=id==='hammock'?Math.max(.35,1-.60*(z/.475)**2):Math.max(0,Math.sin(Math.PI*(.303-z)/.648))
    const dy=-(id==='hammock'?.188:.117)*ax*az
    changes[3*i+1]=dy;lower.setY(i,pos.getY(i)+dy)
   }
   pressed.computeVertexNormals()
   const n=geo.getAttribute('normal'),pn=pressed.getAttribute('normal')
   for(let i=0;i<pos.count;i++){
    norm[3*i]=pn.getX(i)-n.getX(i);norm[3*i+1]=pn.getY(i)-n.getY(i);norm[3*i+2]=pn.getZ(i)-n.getZ(i)
   }
   geo.morphTargetsRelative=true;geo.morphAttributes.position=[new T.BufferAttribute(changes,3)]
   geo.morphAttributes.normal=[new T.BufferAttribute(norm,3)]
   geo.computeBoundingSphere();pressed.dispose();seat.updateMorphTargets()
  }
  const goal=Number(state.seat===id)
  if(weight===goal)return
  weight+=(goal-weight)*(1-Math.exp(-dt*8))
  if(Math.abs(goal-weight)<.0004)weight=goal
  seat.morphTargetInfluences![0]=weight
 })
}
