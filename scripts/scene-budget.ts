import * as T from 'three'
import {buildWorld} from '../src/world'
const timings:number[]=[],metrics:unknown[]=[]
const poses=[[-1.8,1.62,-3.2,-2.141,-.127],[-1.7,1.62,-5.1,0,-.51],[1.83,1.62,-5.2,0,-.44],[2.41,1.19,-2.02,Math.PI,-.12],[0,-1.18,6,0,.31]]
for(let i=0;i<8;i++){
 const scene=new T.Scene(),start=performance.now()
 const w=buildWorld(scene)
 scene.updateMatrixWorld(true)
 timings.push(performance.now()-start)
 if(i===7){
  for(const [x,y,z,yaw,pitch] of poses) {
   const c=new T.PerspectiveCamera(68,1.6,.055,370)
   c.position.set(x,y,z);c.rotation.set(pitch,yaw,0,'YXZ');c.updateMatrixWorld()
   const frustum = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse))
   let submitted=0,total=0,submittedCalls=0
   scene.traverseVisible(o=>{
    if(o instanceof T.Mesh){
     const n=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1)
     total+=n
     if(!o.frustumCulled||frustum.intersectsObject(o)){submitted+=n;submittedCalls++}
    }
   })
   metrics.push({x,y,z,submitted,total,submittedCalls})
  }
 }
 w.dispose?.();scene.clear();Bun.gc(true)
}
console.log(JSON.stringify({timings,constructionMedian:timings.slice(1).sort((a,b)=>a-b)[3],metrics},null,2))
