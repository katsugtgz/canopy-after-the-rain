import * as T from 'three'
import type { Box, GameState,Target,World } from './contracts'
import { rand,readScene,support,walkSurvey } from './creation/scheme'
import type { SceneSpec } from './creation/scheme'
export type { SceneSpec } from './creation/scheme'
export function createGeneratedWorld(scene:T.Scene,input:SceneSpec):World{
 const s=readScene(JSON.stringify(input));if(walkSurvey(s).reachable<180)throw Error('The proposed route is obstructed.')
 const group=new T.Group();group.name='Generated / '+s.name;const r=rand(s.seed),material=(color:T.ColorRepresentation,rough=.79,metal=0)=>new T.MeshStandardMaterial({color,roughness:rough,metalness:metal})
 const pale=s.recipe.pale,soil=material(0x596143),bark=material(0x584e3c),wood=material(pale?0xbfa47d:0x85613e,.69),edge=material(0x3b3c34,.69),plaster=material(pale?0xd7cbb5:0xb59a76),roof=material(0x815e53,.67,.15),leaf=material(0x657c43,.61),stone=material(0x777463),silver=material(0xada49b,.32,.48),water=material(0x406b78,.23,.24),bulb=new T.MeshStandardMaterial({color:0xffe5a9,emissive:0xffc679,emissiveIntensity:1.4})
 const palette=s.recipe.photo?.palette;if(palette){const c=new T.Color(palette[0]);soil.color.lerp(c,.23);plaster.color.lerp(c,.23);leaf.color.lerp(c,.15)}
 wood.userData.wettable='sheltered';stone.userData.wettable='exposed'
 const geos=new Set<T.BufferGeometry>(),mats=new Set<T.Material>(),renderRoots:T.Object3D[]=[],solid:Box[]=[],targets:Target[]=[],lights:T.PointLight[]=[];const art:World['art']={}
 const matsAll=[soil,bark,wood,edge,plaster,roof,leaf,stone,silver,water,bulb];matsAll.forEach(m=>mats.add(m))
 const mesh=(g:T.BufferGeometry,m:T.Material,x:number,y:number,z:number,caster=true)=>{geos.add(g);mats.add(m);const obj=new T.Mesh(g,m);obj.position.set(x,y,z);obj.receiveShadow=true;obj.castShadow=caster;group.add(obj);return obj}
 const unit=new T.BoxGeometry(1,1,1),cyl=new T.CylinderGeometry(.39,.5,1,8),rock=new T.IcosahedronGeometry(1,0)
 const box=(m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number)=>{const a=mesh(unit,m,x,y,z);a.scale.set(w,h,d);return a}
 const tube=(m:T.Material,x:number,y:number,z:number,w:number,h:number)=>{const a=mesh(cyl,m,x,y,z);a.scale.set(w,h,w);return a}
 const height=(x:number,z:number)=>support(s,x,z)??0,f=s.floor
 // A usable route, an independent base and raised deck. Actual stair treads share the collision sampling.
 const terra=new T.PlaneGeometry(128,128,36,36);terra.rotateX(-Math.PI/2);const pa=terra.attributes.position;for(let i=0;i<pa.count;i++){const x=pa.getX(i),z=pa.getZ(i),d=Math.max(0,Math.hypot(x,z)-16);pa.setY(i,-.04+d*(.095+.09*Math.sin(x*.17+z*.09)))}terra.computeVertexNormals();mesh(terra,soil,0,0,0,false)
 const boardW=.24,nBoards=Math.max(1,Math.ceil(f.w/boardW));for(let i=0;i<nBoards;i++)box(wood,-f.w/2+(i+.5)*f.w/nBoards,f.rise-.06,0,f.w/nBoards-.008,.12,f.d)
 for(const z of [-f.d/2+.12,0,f.d/2-.12])box(bark,0,f.rise-.18,z,f.w,.22,.14)
 for(const x of [-f.w/2+.12,f.w/2-.12])for(const z of [-f.d/2+.12,f.d/2-.12])tube(bark,x,f.rise/2-.04,z,.25,f.rise)
 if(f.rise>.2){const n=Math.ceil(f.rise/.17);for(let i=0;i<n;i++){const z=f.d/2+(i+.5)*.31,top=height(f.rampX,z);box(wood,f.rampX,top-.05,z,f.rampW,.1,.31);for(const side of [-1,1])box(edge,f.rampX+side*(f.rampW/2-.07),top*.5-.04,z,.085,Math.max(.15,top),.13)}}
 const points:T.Vector3[]=[],rot:number[]=[],sc:number[]=[],colors:T.Color[]=[]
 const green=new T.Color(),leafGeo=new T.BufferGeometry();leafGeo.setAttribute('position',new T.Float32BufferAttribute([0,0,0,-.15,.17,.1,0,.11,.48,.14,.16,.11,0,-.035,.72],3));leafGeo.setIndex([0,1,2,0,2,3,1,4,2,2,4,3]);leafGeo.computeVertexNormals();geos.add(leafGeo);leaf.side=T.DoubleSide
 const addTree=(x:number,z:number,h:number,w:number)=>{const y=height(x,z),tr=tube(bark,x,y+h*.35,z,w,h*.7);tr.rotation.z=(r()-.5)*.09
  for(let b=0;b<5;b++){const a=b*2.399+r()*.45,yb=y+h*(.42+b*.075),len=.43+h*.095,at=new T.Vector3(x+Math.cos(a)*len,yb+.36,z+Math.sin(a)*len);const branch=tube(bark,x+Math.cos(a)*len/2,yb+.18,z+Math.sin(a)*len/2,.09+.012*b,Math.hypot(len,.36));branch.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(Math.cos(a)*len,.36,Math.sin(a)*len).normalize())
   for(let j=0;j<17;j++){const angle=j*2.399+a+r()*.3,rad=r()*.56;points.push(new T.Vector3(at.x+Math.cos(angle)*rad,at.y+r()*.34,at.z+Math.sin(angle)*rad));rot.push(angle);sc.push(.8+r()*.65);colors.push(green.setHSL(.224+r()*.065,.23+r()*.19,.23+r()*.14).clone())}}
 }
 const roofTop=f.rise+2.74
 if(s.recipe.shelter){const panel=box(roof,0,roofTop,0,f.w+1,.12,f.d+.85);panel.rotation.x=.025;renderRoots.push(panel);for(let x=-f.w/2;x<f.w/2+.1;x+=.8)box(edge,x,roofTop-.125,0,.08,.12,f.d+.72)}
 for(const o of s.objects){const y=height(o.x,o.z),{x,z,w,d,h}=o;if(o.solid)solid.push({minX:x-w/2,maxX:x+w/2,minY:y-.035,maxY:y+h,minZ:z-d/2,maxZ:z+d/2,id:o.kind})
 if(o.kind==='wall'){const a=box(plaster,x,y+h/2,z,w,h,d);renderRoots.push(a);box(wood,x,y+.13,z,w+.018,.08,d+.018);box(wood,x,y+h-.075,z,w+.027,.12,d+.027)}
 else if(o.kind==='post')renderRoots.push(box(edge,x,y+h/2,z,w,h,d))
 else if(o.kind==='tree')addTree(x,z,h,w)
 else if(o.kind==='rock'){const a=mesh(rock,stone,x,y+h*.25,z);a.scale.set(w*.56,h*.45,d*.60);a.rotation.y=r()*5}
 else if(o.kind==='desk'||o.kind==='bench'){const a=box(wood,x,y+h-.044,z,w,.088,d);for(const xx of [-1,1])for(const zz of [-1,1])box(edge,x+xx*(w/2-.11),y+(h-.075)/2,z+zz*(d/2-.085),.065,h-.075,.065)
 if(o.kind==='desk'){const a2=box(silver,x-.12,y+h+.023,z-.1,.38,.046,.27);a2.rotation.y=.08;box(edge,x-.12,y+h+.127,z-.225,.38,.202,.026).rotation.x=-.12}
 else{box(wood,x,y+h+.27,z-d/2+.03,w,.22,.04);targets.push({id:'chair',label:'Sit on bench',position:new T.Vector3(x,y+h+.22,z+.05),object:a,radius:1.6,seat:{x,y:y+.5,z,yaw:Math.PI,exitX:x,exitZ:z+.82}});art.chair=a}}
 else if(o.kind==='lamp'){tube(edge,x,y+h/2,z,.07,h);const b=mesh(new T.SphereGeometry(.115,12,8),bulb,x,y+h+.02,z);const cap=mesh(new T.ConeGeometry(.23,.14,12),wood,x,y+h+.14,z);b.name='Shade';cap.name='Timber shade';if(lights.length<2){const l=new T.PointLight(0xffbc81,7.5,5.8);l.position.copy(b.position);group.add(l);lights.push(l)}
 if(!art.deckLight){art.deckLight=b;targets.push({id:'deckLight',label:'Switch lamp',position:b.position.clone(),object:b,radius:1.7})}}
 else if(o.kind==='water'){const a=box(water,x,-.10,z,w,.1,d);a.receiveShadow=true}
 }
 // Concentric tree parallax and a distinct distant ridge behind the constructed reality, never a photo texture.
 for(let i=0;i<78;i++){const a=r()*2*Math.PI,rad=15+r()*35,x=Math.sin(a)*rad,z=Math.cos(a)*rad;if(s.recipe.water&&z<0&&Math.abs(x)<22)continue;addTree(x,z,3+r()*6,.31+r()*.6)}
 const lf=new T.InstancedMesh(leafGeo,leaf,points.length),dummy=new T.Object3D();for(let i=0;i<points.length;i++){dummy.position.copy(points[i]);dummy.rotation.set(.09,rot[i],.23*Math.sin(i));dummy.scale.setScalar(sc[i]);dummy.updateMatrix();lf.setMatrixAt(i,dummy.matrix);lf.setColorAt(i,colors[i])}lf.computeBoundingSphere();lf.receiveShadow=true;group.add(lf)
 const ridgeMat=material(0x54685a);mats.add(ridgeMat)
 // A continuous ring of hill silhouettes, beneath the sky from any yaw.
 const ring=new T.BufferGeometry(),verts:number[]=[],idx:number[]=[];for(let i=0;i<=72;i++){const a=i*Math.PI*2/72,radius=69+5*Math.sin(a*4+s.seed%7),hh=9+5.7*Math.sin(a*3)+3.4*Math.cos(a*8+.7);verts.push(Math.sin(a)*radius,-4,Math.cos(a)*radius,Math.sin(a)*radius,hh,Math.cos(a)*radius);if(i<72){const j=i*2;idx.push(j,j+2,j+1,j+1,j+2,j+3)}}ring.setAttribute('position',new T.Float32BufferAttribute(verts,3));ring.setIndex(idx);ring.computeVertexNormals();ridgeMat.side=T.DoubleSide;mesh(ring,ridgeMat,0,0,0,false)
 // Bake repeated static primitives into instanced draws, retaining original fitted proxies for picking.
 const renderedInstances:T.InstancedMesh[]=[];const clusters=new Map<string,T.Mesh[]>(),individual=new Set([...targets.map(v=>v.object),...Object.values(art)]);
 for(const obj of [...group.children]){if(!(obj instanceof T.Mesh)||obj instanceof T.InstancedMesh||individual.has(obj)||![unit,cyl,rock].includes(obj.geometry))continue;
  obj.updateMatrixWorld();const key=obj.geometry.uuid+':'+obj.material.uuid+':'+Number(obj.castShadow),arr=clusters.get(key)??[];arr.push(obj);clusters.set(key,arr)}
 for(const list of clusters.values()){if(list.length<3)continue;const first=list[0],inst=new T.InstancedMesh(first.geometry,first.material,list.length);inst.castShadow=first.castShadow;inst.receiveShadow=true;
  for(let i=0;i<list.length;i++){inst.setMatrixAt(i,list[i].matrix);group.remove(list[i])}inst.computeBoundingSphere();group.add(inst);renderedInstances.push(inst)}
 scene.add(group);let disposed=false
 return{spawn:{...s.spawn,y:height(s.spawn.x,s.spawn.z)},solids:solid,ground:(x,z)=>support(s,x,z),roof:(x,z)=>s.recipe.shelter&&Math.abs(x)<=f.w/2+.5&&Math.abs(z)<=f.d/2+.425?roofTop:null,targets,art,occluders:renderRoots,
 tick(_dt:number,state:GameState){for(const l of lights)l.visible=state.deckLight;bulb.emissiveIntensity=state.deckLight?1.4:.08},
 dispose(){if(disposed)return;disposed=true;group.removeFromParent();lf.dispose();for(const inst of renderedInstances)inst.dispose();for(const g of geos)g.dispose();for(const m of mats)m.dispose();for(const l of lights)l.dispose();group.clear()}}
}
