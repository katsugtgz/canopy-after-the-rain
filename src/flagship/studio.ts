import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { ArtKey,Box,GameState,Seat,Target,TargetId,World } from '../contracts'

export type P=[number,number,number]
type Ink=number|string|T.Color
export const V=(a:P)=>new T.Vector3(...a)
export const pi=Math.PI, tau=pi*2
export function rng(seed:number){
 let n=seed|0
 return ()=>{n=(Math.imul(n,1664525)+1013904223)|0;return (n>>>0)/4294967296}
}
export function mat(roughness=.68,metalness=0,settings:T.MeshStandardMaterialParameters={}){
 return new T.MeshStandardMaterial({roughness,metalness,vertexColors:true,...settings})
}
// Samples are immutable and seed-independent; texture state and GPU handles
// remain world-owned. Re-entering the house need not regenerate 410k texels.
type Grain='wood'|'weave'|'steel'|'soil'
const samples=new Map<Grain,Uint8Array>()
function grain(kind:Grain){
 const w=kind==='weave'?128:512,h=kind==='weave'?128:256
 let raw=samples.get(kind)
 if(!raw){raw=makeSamples(kind,w,h);samples.set(kind,raw)}
 const tex=new T.DataTexture(raw,w,h,T.RGBAFormat)
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;tex.minFilter=T.LinearMipMapLinearFilter;tex.magFilter=T.LinearFilter;tex.anisotropy=4;tex.needsUpdate=true
 return tex
}
function makeSamples(kind:Grain,w:number,h:number){
 const raw=new Uint8Array(w*h*4),rand=rng(42178)
 const grainAt=new Float32Array(h).map(()=>rand())
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
  const u=x/w,v=y/h,t=Math.sin(u*tau),s=Math.sin(v*tau),q=v*46+t*.45+Math.cos(3*u*tau+v*tau)*.19
  const r=Math.hypot((u-.66)*5,(v-.54)*9)
  const line=y+2.4*t+1.2*Math.sin(v*3*tau+u*tau)+Math.exp(-r*r)*Math.sin(v*tau*2)*13
  const knot=Math.exp(-r*3)
  const k=kind==='wood'?204+16*Math.sin(q+Math.sin(v*4*tau)*1.5)+9*Math.sin(line*.7)+28*grainAt[(Math.floor(line)+h)%h]+(rand()-.5)*18+knot*(58*Math.sin(r*63)-78)
   :kind==='weave'?154+40*Math.sin(x*pi*.5)*Math.cos(y*pi/4)+40*Math.sin(y*pi*.5)*Math.cos(x*pi/4)+rand()*42
   :kind==='steel'?199+40*grainAt[y]+rand()*11
   :158+12*s+17*t+18*Math.sin(7*v*tau+t*3)+67*rand()
  const value=Math.max(30,Math.min(k,255))
  raw[i]=raw[i+1]=raw[i+2]=value;raw[i+3]=255
 }
 return raw
}
export function group(parent:T.Object3D,name:string,x=0,y=0,z=0){
 const g=new T.Group();g.name=name;g.position.set(x,y,z);parent.add(g);return g
}
export function grid(rows:number,cols:number,fn:(a:number,b:number)=>P){
 const xyz:number[]=[],uv:number[]=[],ix:number[]=[]
 for(let r=0;r<=rows;r++)for(let c=0;c<=cols;c++){
  const a=r/rows,b=c/cols;xyz.push(...fn(a,b));uv.push(a,b)
  const i=r*(cols+1)+c,j=i+cols+1
  if(c<cols&&r<rows)ix.push(i,j,i+1,i+1,j,j+1)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals()
 return g
}
type Part={g:T.BufferGeometry; tint:T.Color; p:T.Vector3; rot:T.Euler; size:T.Vector3}
const up=new T.Vector3(0,1,0)
export class Studio{
 readonly boards=grain('wood')
 readonly textile=grain('weave')
 readonly metal=grain('steel')
 readonly soilTex=grain('soil')
 readonly wood=mat(.6,0,{map:this.boards,bumpMap:this.boards,bumpScale:.002})
 readonly wet=mat(.43,.09,{map:this.boards,bumpMap:this.boards,bumpScale:.0016})
 readonly steel=mat(.36,.41)
 readonly silver=mat(.31,.44,{map:this.metal})
 readonly cloth=mat(.9,0,{map:this.textile,side:T.DoubleSide})
 readonly plain=mat()
 readonly glass=mat(.13,.1,{transparent:true,depthWrite:false,opacity:.12,side:T.DoubleSide})
 readonly glaze=mat(.24,.03,{side:T.DoubleSide})
 readonly matte=mat(.62,0,{side:T.DoubleSide})
 readonly leaf=mat(.46,.02,{side:T.DoubleSide})
 readonly drop=mat(.12,.28,{transparent:true,depthWrite:false,opacity:.48})
 readonly mud=mat(.85,0,{map:this.soilTex})
 readonly glow=mat(.5,0,{emissive:0xffca87,emissiveIntensity:.38})
 readonly ao:T.MeshBasicMaterial
 readonly root:T.Group
 readonly art:World['art']={}
 readonly notes=new Set<string>()
 readonly solids:Box[]=[]
 readonly targets:Target[]=[]
 readonly updates:((dt:number,s:GameState,t:number)=>void)[]=[]
 readonly rand:()=>number
 readonly batches=new Map<T.Object3D,Map<T.Material,Part[]>>()
 readonly deformDepth=new Map<T.Material,T.MeshDepthMaterial>()
 private readonly mappedDepth=new Map<T.Texture,T.MeshDepthMaterial>()
 constructor(readonly scene:T.Scene,seed:number){
  this.rand=rng(seed);this.root=group(scene,'Paviliun • lereng selatan')
  this.wet.userData.wettable='exposed';this.leaf.userData.wettable='foliage';this.mud.userData.wettable='soil'
  this.textile.repeat.set(6,5);this.metal.repeat.set(2,4);this.soilTex.repeat.set(13,16)
  const shadow=new Uint8Array(64*64*4)
  for(let i=0;i<4096;i++)shadow[4*i+3]=Math.round(150*Math.pow(Math.max(0,1-((i%64-31.5)/32)**2-((Math.floor(i/64)-31.5)/32)**2),2))
  const map=new T.DataTexture(shadow,64,64);map.needsUpdate=true;map.magFilter=T.LinearFilter
  this.ao=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,vertexColors:true,polygonOffset:true,polygonOffsetFactor:-1})
 }
 block(id:string,x:number,y:number,z:number,w:number,h:number,d:number){
  this.solids.push({id,minX:x-w/2,maxX:x+w/2,minY:y-h/2,maxY:y+h/2,minZ:z-d/2,maxZ:z+d/2})
 }
 target(id:TargetId,label:string,p:P,object:T.Object3D,radius=.22,seat?:Seat){
  this.art[id]=object;this.targets.push({id,label,position:V(p),object,radius,seat})
 }
 mover(id:ArtKey,x=0,y=0,z=0,parent:T.Object3D=this.root){const m=group(parent,id,x,y,z);this.art[id]=m;return m}
 put(parent:T.Object3D,g:T.BufferGeometry,m:T.Material,color:Ink,p:P=[0,0,0],size:P=[1,1,1]){
  const o={g,tint:new T.Color(color),p:V(p),rot:new T.Euler(),size:V(size)}
  if(!this.batches.has(parent))this.batches.set(parent,new Map())
  const bucket=this.batches.get(parent)!
  if(!bucket.has(m))bucket.set(m,[])
  bucket.get(m)!.push(o)
  return o.rot
 }
 box(parent:T.Object3D,m:T.Material,color:Ink,x:number,y:number,z:number,w:number,h:number,d:number,bevel=0){
  const g=bevel?new RoundedBoxGeometry(w,h,d,1,bevel):new T.BoxGeometry(w,h,d)
  if(m===this.wood||m===this.wet){
   const p=g.getAttribute('position'),uv=g.getAttribute('uv'),normal=g.getAttribute('normal'),a=this.rand(),b=this.rand()
   for(let i=0;i<p.count;i++){
    const X=p.getX(i),Y=p.getY(i),Z=p.getZ(i)
    const along=h>=w&&h>=d?Y:w>=d?X:Z
    const cross=h>=w&&h>=d?(Math.abs(normal.getX(i))>.5?Z:X):(Math.abs(normal.getY(i))>.5?(w>=d?Z:X):Y)
    uv.setXY(i,a+along/2.26,b+cross/.54)
   }
  }
  return this.put(parent,g,m,color,[x,y,z])
 }
 rod(parent:T.Object3D,m:T.Material,color:Ink,a:P,b:P,r:number,r2=r,n=10){
  const end=V(b),start=V(a),axis=end.clone().sub(start)
  const middle=start.lerp(end,.5).toArray() as P
  const rot=this.put(parent,new T.CylinderGeometry(r2,r,axis.length(),n),m,color,middle)
  rot.setFromQuaternion(new T.Quaternion().setFromUnitVectors(up,axis.normalize()));return rot
 }
 pot(parent:T.Object3D,m:T.Material,color:Ink,x:number,y:number,z:number,profile:number[][],segments=32){
  return this.put(parent,new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),segments),m,color,[x,y,z])
 }
 ball(parent:T.Object3D,m:T.Material,color:Ink,p:P,size:P,n=12){
  return this.put(parent,new T.SphereGeometry(1,n,Math.max(4,n>>1)),m,color,p,size)
 }
 ring(parent:T.Object3D,m:T.Material,color:Ink,x:number,y:number,z:number,r:number,t:number,n=28){
  const a=this.put(parent,new T.TorusGeometry(r,t,6,n),m,color,[x,y,z]);a.x=pi/2;return a
 }
 line(parent:T.Object3D,m:T.Material,color:Ink,pts:P[],r:number,n=15,sides=6){
  return this.put(parent,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(V)),n,r,sides,false),m,color)
 }
 shadow(parent:T.Object3D,x:number,y:number,z:number,w:number,d:number){
  this.put(parent,new T.PlaneGeometry(w,d),this.ao,0xffffff,[x,y+.001,z]).x=-pi/2
 }
 // Draw-call budget: one indexed mesh per spatial section x material, preserving articulated pivots.
 flush(){
  const v=new T.Vector3(),n=new T.Vector3(),q=new T.Quaternion()
  for(const [parent,batch] of this.batches)for(const [m,parts] of batch){
   const len=parts.reduce((t,a)=>t+a.g.getAttribute('position').count,0),pos=new Float32Array(len*3),normal=new Float32Array(len*3),rgb=new Float32Array(len*3),uv=new Float32Array(len*2)
   const Index=len<65535?Uint16Array:Uint32Array
   const indices=new Index(parts.reduce((n,p)=>n+(p.g.index?.count??p.g.attributes.position.count),0))
   let offset=0,cur=0
   for(const {g,tint,p,rot,size} of parts){
    const P=g.getAttribute('position'),N=g.getAttribute('normal'),U=g.getAttribute('uv'),C=g.getAttribute('color'),ix=g.getIndex()
    q.setFromEuler(rot)
    for(let j=0;j<P.count;j++){
     const i=offset+j
     v.fromBufferAttribute(P,j).multiply(size).applyQuaternion(q).add(p).toArray(pos,i*3)
     n.fromBufferAttribute(N,j).divide(size).normalize().applyQuaternion(q).toArray(normal,i*3)
     rgb[3*i]=tint.r*(C?C.getX(j):1);rgb[3*i+1]=tint.g*(C?C.getY(j):1);rgb[3*i+2]=tint.b*(C?C.getZ(j):1)
     if(U){uv[2*i]=U.getX(j);uv[2*i+1]=U.getY(j)}
    }
    for(let j=0;j<(ix?.count??P.count);j++)indices[cur++]=offset+(ix?ix.getX(j):j)
    offset+=P.count
   }
   const mesh=new T.BufferGeometry()
   mesh.setAttribute('position',new T.BufferAttribute(pos,3));mesh.setAttribute('normal',new T.BufferAttribute(normal,3))
   mesh.setAttribute('color',new T.BufferAttribute(rgb,3));mesh.setAttribute('uv',new T.BufferAttribute(uv,2));mesh.setIndex(new T.BufferAttribute(indices,1))
   const obj=new T.Mesh(mesh,m);obj.name=parent.name+' / '+m.type
   obj.castShadow=!m.transparent&&m!==this.mud;obj.receiveShadow=!m.transparent
   if(obj.castShadow&&m instanceof T.MeshStandardMaterial&&m.map){
    // The default Three shadow material can retain its last map across scenes
    // when shadows are toggled. Never bind a world texture to that shared owner.
    let depth=this.mappedDepth.get(m.map)
    if(!depth){depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:m.map});this.mappedDepth.set(m.map,depth)}
    obj.customDepthMaterial=depth
   }
   const custom=this.deformDepth.get(m)
   if(custom){
    if(obj.castShadow)obj.customDepthMaterial=custom
    mesh.computeBoundingSphere()
    if(mesh.boundingSphere)mesh.boundingSphere.radius+=.4
   }
   parent.add(obj)
  }
  this.batches.clear()
 }
}
