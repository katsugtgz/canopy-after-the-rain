import {expect,test} from 'bun:test'
import {Frustum,Matrix4,Mesh,PerspectiveCamera,Scene} from 'three'
import {buildWorld} from '../src/world'
test('full-detail entry, kitchen and desk retain the forest but skip most offscreen triangles',()=>{
 const scene=new Scene(),world=buildWorld(scene)
 const camera=new PerspectiveCamera(68,1.6,.055,370)
 scene.updateMatrixWorld(true)
 const views=[[-1.8,1.62,-3.2,-2.141,-.127],[-1.7,1.62,-5.1,0,-.51],[1.83,1.62,-5.2,0,-.44],[2.41,1.19,-2.02,Math.PI,-.12]]
 let rendered=0,total=0
 for(const [x,y,z,yaw,pitch] of views){
  camera.position.set(x,y,z);camera.rotation.set(pitch,yaw,0,'YXZ');camera.updateMatrixWorld()
  const frustum=new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  scene.traverseVisible(o=>{
   if(!(o instanceof Mesh))return
   const n=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1)
   total+=n
   if(!o.frustumCulled||frustum.intersectsObject(o))rendered+=n
  })
 }
 world.dispose?.()
 // The original scene held 577k triangles and issued ~428k across these four views.
 expect(total/views.length).toBeGreaterThan(560_000)
 expect(rendered/views.length).toBeLessThan(365_000)
})
