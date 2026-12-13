import {expect,test} from 'bun:test'
import {Frustum,InstancedMesh,Matrix4,Mesh,PerspectiveCamera,Scene} from 'three'
import {defaultState} from '../src/actions'
import {buildWorld} from '../src/world'

test('the 13 playable keys depress independently in two batches; full-detail entry stays under 100 scene submissions',()=>{
 const scene=new Scene(),world=buildWorld(scene),camera=new PerspectiveCamera(68,1.6,.055,370)
 const {x,y,z,yaw,pitch}=world.spawn
 camera.position.set(x,y+1.62,z);camera.rotation.set(pitch??0,yaw,0,'YXZ')
 camera.updateMatrixWorld();scene.updateMatrixWorld(true)
 let count=0
 const frustum=new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
 scene.traverseVisible(o=>{if(o instanceof Mesh&&(!o.frustumCulled||frustum.intersectsObject(o)))count++})
 expect(count).toBeLessThan(100)
 const naturals=scene.getObjectByName('Keybed / naturals') as InstancedMesh
 const sharps=scene.getObjectByName('Keybed / sharps') as InstancedMesh
 expect(naturals.count+sharps.count).toBe(13)
 const height=(mesh:InstancedMesh,index:number)=>{
  const mat=new Matrix4();mesh.getMatrixAt(index,mat);return mat.elements[13]
 }
 const start=height(naturals,3),sharpHeight=height(sharps,2)
 world.key?.('F4',true);world.key?.('F#4',true);world.tick?.(.17,defaultState())
 expect(height(naturals,3)).toBeLessThan(start-.008)
 expect(height(naturals,4)).toBeCloseTo(start,6)
 expect(height(sharps,2)).toBeLessThan(sharpHeight-.008)
 world.key?.('F4',false);world.tick?.(.22,defaultState())
 expect(height(naturals,3)).toBeCloseTo(start,5)
 expect(height(sharps,2)).toBeLessThan(sharpHeight-.008)
 world.dispose?.()
})
