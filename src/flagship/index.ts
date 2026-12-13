import * as T from 'three'
import type { World } from '../contracts'
import { Studio } from './studio'
import { ground,land } from './terrain'
import { buildHouse,roof } from './architecture'
import { forest } from './forest'
import { kitchen } from './kitchen'
import { furniture } from './music'

export function buildWorld(scene:T.Scene,seed=39641):World{
 const s=new Studio(scene,seed)
 buildHouse(s);kitchen(s);furniture(s);land(s);forest(s)
 s.flush()
 let time=0
 return {
  art:s.art,solids:s.solids,targets:s.targets,ground,roof,
  spawn:{x:-1.8,y:0,z:-3.2,yaw:-2.141,pitch:-.127},
  key(note,on){if(on)s.notes.add(note);else s.notes.delete(note)},
  tick(dt,state){time+=dt;for(const update of s.updates)update(dt,state,time)},
  dispose(){
   const depths=new Set<T.Material>()
   s.root.traverse(obj=>{if(obj instanceof T.Mesh&&obj.customDepthMaterial)depths.add(obj.customDepthMaterial)})
   for(const depth of depths)depth.dispose()
   s.updates.length=0
  }
 }
}
