import {test,expect} from 'bun:test'
import {Mesh,MeshDepthMaterial,MeshStandardMaterial,RGBADepthPacking,Scene,Texture} from 'three'
import {buildWorld} from '../src/world'
import {Controller} from '../src/controller'
const scene=new Scene(), w=buildWorld(scene,828), c=new Controller(w), open=new Set(['door','fridgeDoor'])
test('player can stand, descend the full flight, enter dry undercroft and climb back, no jumping',()=>{
 const p=w.spawn
 expect(c.canStand(p.x,p.z,p.y)).toBe(0)
 let y=0
 for(let i=-10;i<=50;i++){let h=c.canStand(0,i*.1,y); expect(h,'z='+i).not.toBeNull(); y=h!}
 expect(y).toBeCloseTo(-2.8,2)
 for(let i=0;i<=21;i++) expect(c.canStand(-i*.1,5,y)).not.toBeNull()
 for(let i=50;i>=-28;i--) expect(c.canStand(-2.1,i*.1,y)).not.toBeNull()
 for(let i=50;i>=-10;i--){let h=c.canStand(0,i*.1,y);expect(h).not.toBeNull();y=h!}
 expect(y).toBe(0)
 expect(w.roof(-2,-2)).toBeGreaterThan(3)
 expect(w.roof(0,4)).toBe(null)
})
test('every station is approachable from spawn; each designated exit is safe',()=>{
 const q=[[w.spawn.x,w.spawn.z]], seen=new Set<string>(), near=new Set<string>()
 while(q.length){
  const [x,z]=q.pop()!, key=x.toFixed(2)+','+z.toFixed(2)
  if(seen.has(key))continue
  seen.add(key)
  if(z>0||c.canStand(x,z,0,open)!==0)continue
  for(const t of w.targets){const p=t.position;if(Math.hypot(x-p.x,z-p.z,1.62-p.y)<1.8)near.add(t.id)}
  q.push([x+.12,z],[x-.12,z],[x,z+.12],[x,z-.12])
 }
 expect(w.targets).toHaveLength(21)
 for(const t of w.targets){
  expect(near.has(t.id),t.id).toBe(true)
  if(t.seat)expect(c.canStand(t.seat.exitX,t.seat.exitZ,0), t.id).toEqual(0)
 }
 for(const name of ['fridgeDoor','door','eggLiquid','mugLiquid','fridgeLight','hammockCloth','fanBlades','steam','platedEgg','kettleSteam','coffeeCarafe','coffeeStream','insideLamp','deckLamp']) expect(w.art[name],name).toBeDefined()
})
test('closed timber pocket and rail are solid, open pocket has a continuous path',()=>{
 expect(c.canStand(-4.8,-3.5,0)).toBeNull()
 expect(c.canStand(-4.8,-3.5,0,open)).toBe(0)
 expect(c.canStand(-2,-.08,0)).toBeNull()
})
test('all mesh coordinates finite; static parts batched',()=>{
 let meshes=0, vertices=0
 scene.traverse(o=>{if(o.isMesh){meshes++;const p=o.geometry.attributes.position;vertices+=p.count;for(const n of p.array) if(!Number.isFinite(n))throw Error(o.name+' geometry')}})
 console.log({meshes,vertices});expect(meshes).toBeLessThan(450);expect(meshes).toBeGreaterThan(20)
})

test('mapped shadow casters own depth materials within their scene across quality changes',()=>{
 const q=new Scene(),other=buildWorld(q,828)
 const mapped=(root:Scene)=>{
  const result=new Map<Texture,Set<MeshDepthMaterial>>()
  root.traverse(obj=>{
   if(!(obj instanceof Mesh)||!obj.castShadow||!(obj.material instanceof MeshStandardMaterial)||!obj.material.map)return
   const map=obj.material.map, depth=obj.customDepthMaterial
   expect(depth).toBeInstanceOf(MeshDepthMaterial)
   expect(depth?.depthPacking).toBe(RGBADepthPacking)
   expect(depth?.map).toBe(map)
   const depths=result.get(map)??new Set();depths.add(depth as MeshDepthMaterial);result.set(map,depths)
  })
  return result
 }
 const first=mapped(scene),second=mapped(q)
 expect(first.size).toBeGreaterThan(1);expect(second.size).toBe(first.size)
 const previous=new Set([...first.values()].flatMap(v=>[...v]));let n=0
 for(const set of second.values()){
   expect(set.size).toBe(1)
   const [m]=set;expect(previous.has(m)).toBe(false)
   m.addEventListener('dispose',()=>n++)
 }
 other.dispose?.();expect(n).toBe(second.size)
})
