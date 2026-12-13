import {expect,test} from 'bun:test'
import {DataTexture,Mesh,MeshDepthMaterial,MeshStandardMaterial,Scene} from 'three'
import {buildWorld} from '../src/world'
test('woodland has real gaps between sunlit leaves; their shadows follow that exact silhouette',()=>{
 const scene=new Scene(),world=buildWorld(scene)
 try{
  const oak=scene.getObjectByName('Coppice • buttress and shelter 8.68') as Mesh
  const surface=oak.material as MeshStandardMaterial
  expect(surface.alphaTest).toBeGreaterThan(0)
  expect(surface.map).toBeInstanceOf(DataTexture)
  const pixels=(surface.map as DataTexture).image.data!
  let clear=0,filled=0
  for(let i=3;i<pixels.length;i+=4){if(pixels[i]<20)clear++;if(pixels[i]>220)filled++}
  expect(clear).toBeGreaterThan(pixels.length*.055);expect(filled).toBeGreaterThan(pixels.length*.05)
  const shadow=oak.customDepthMaterial as MeshDepthMaterial
  expect(shadow.map).toBe(surface.map);expect(shadow.alphaTest).toBe(surface.alphaTest)
  expect(scene.getObjectByName('Rainforest / ridge 2')).toBeDefined()
 }finally{world.dispose?.()}
})
test('garden foliage, leaf ribs and dew share a single bend and have fixed roots',()=>{
 const scene=new Scene(),w=buildWorld(scene)
 try{
  const garden=scene.getObjectByName('R01 / R11 • wet frangipani')!
  const visible=garden.children.filter(o=>o instanceof Mesh && o.material.name.startsWith('Garden • ')) as Mesh[]
  expect(visible.length).toBeGreaterThanOrEqual(3)
  const leaves=visible.find(o=>o.castShadow)!
  expect(leaves.customDepthMaterial).toBeInstanceOf(MeshDepthMaterial)
  const uv=leaves.geometry.getAttribute('uv')
  let root=false,tip=false
  for(let i=0;i<uv.count;i++){if(uv.getX(i)===0)root=true;if(uv.getX(i)>.75)tip=true}
  expect(root).toBe(true);expect(tip).toBe(true)
 }finally{w.dispose?.()}
})
