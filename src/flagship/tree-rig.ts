import * as T from 'three'
import type {Studio,P} from './studio'
import {Surface} from './terrain'
import {leafAtlas} from './leaf-atlas'

// One atlas and one wind/depth program per world. Each distance sector can
// still be culled independently; branches and leaves do not add draw calls.
export class TreeSurface extends Surface{
 private uvs:number[]=[]
 private radial:number[]=[]
 override vertex(p:P,c:T.Color,w:number,shade=1){
  this.uvs.push(.24,.24);return super.vertex(p,c,w,shade)
 }
 tile(i:number,id:number,u:number,v:number){
  // Half-texel gutter, including around the high-coverage plate at LOD.
  this.uvs[i*2]=((id&1)+.02+u*.96)*.5
  this.uvs[i*2+1]=((id>>1)+.02+v*.96)*.5
 }
 crownNormal(i:number,x:number,y:number,z:number){this.radial.push(i,x,y,z)}
 override geometry(){
  const allRounded=this.radial.length===4*this.weight.length
  const g=allRounded?new T.BufferGeometry():super.geometry()
  if(allRounded){
   g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
   g.setAttribute('color',new T.Float32BufferAttribute(this.ink,3));g.setIndex(this.ix)
   g.setAttribute('normal',new T.BufferAttribute(new Float32Array(this.weight.length*3),3))
  }
  const n=g.getAttribute('normal')
  for(let j=0;j<this.radial.length;j+=4)n.setXYZ(this.radial[j],this.radial[j+1],this.radial[j+2],this.radial[j+3])
  g.setAttribute('uv',new T.Float32BufferAttribute(this.uvs,2))
  g.setAttribute('flex',new T.Float32BufferAttribute(this.weight,1))
  return g
 }
}
function deform(m:T.Material,clock:{value:number},wind:{value:number},garden=false,veins=false){
 m.customProgramCacheKey=()=>veins?'garden-venation-3':garden?'garden-wind-2':'branch-wind-3'
 m.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{leafClock:clock,leafAir:wind})
  shader.vertexShader='uniform float leafClock,leafAir;\n'+(garden?'':'attribute float flex;\n')+shader.vertexShader
  if(!garden&&m instanceof T.MeshStandardMaterial){
   // The atlas planes already have volume normals. Reversing those on their
   // far side reveals the crossing dark rectangles when backlit.
   shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
    '#include <normal_fragment_begin>\nif(vMapUv.y>.5)normal*=faceDirection;')
  }
  if(veins){
   shader.vertexShader='varying vec2 bladeCoords;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nbladeCoords=uv;')
   shader.fragmentShader='varying vec2 bladeCoords;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    if(bladeCoords.y>=0.){
     float side=abs(bladeCoords.y*2.-1.),t=pow(max(bladeCoords.x,.0001),.74);
     float mid=1.-smoothstep(.004,.046+fwidth(side),side);
     float phase=t*17.-side*(.40+.40*t)-.075*sin(side*6.);
     float veinDistance=abs(fract(phase+.5)-.5),aa=max(.019,fwidth(phase));
     float ribs=(1.-smoothstep(.006,.036+aa*.45,veinDistance))*(1.-smoothstep(.095,.55,aa))*(1.-side*.82);
     float tissue=sin(t*47.+side*8.)*cos(t*29.-side*14.);
     diffuseColor.rgb*=.88+.11*(1.-side)+.07*tissue+.15*ribs;
     diffuseColor.rgb+=vec3(.024,.034,.010)*(mid*.9+ribs*.4);
    }`)
  }
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>', `
   vec3 transformed=vec3(position);
   float w=${garden?'uv.x':'flex'};
   float phase=position.x*.31+position.z*.23;
   float swell=.67*sin(leafClock*.86+phase)+.33*sin(leafClock*.51+phase*1.37);
   float tips=sin(leafClock*3.65+phase*3.2+position.y*1.9);
   transformed.xz+=vec2(.18,.073)*leafAir*w*swell;
   transformed.y+=leafAir*w*(.036*tips*w+.013*swell);
  `)
 }
}
export function treeRig(s:Studio){
 const clock={value:0},wind={value:0},map=leafAtlas()
 const material=new T.MeshStandardMaterial({map,alphaTest:.28,side:T.DoubleSide,vertexColors:true,roughness:.81})
 const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map,alphaTest:material.alphaTest,side:T.DoubleSide})
 deform(material,clock,wind);deform(depth,clock,wind)
 s.updates.push((_dt,_state,t)=>{
  clock.value=t;wind.value=(.36+1.18*(s.scene.userData.wind??.21))*(s.scene.userData.foliageMotion??1)
 })
 const gardenDepth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
 deform(gardenDepth,clock,wind,true)
 const localMats=new Map<T.Material,T.Material>()
 return {
  // For the close garden, leaves/veins/dew share an anchor phase. Local,
  // non-textured materials carry flex in UV.x, transferred by Studio.flush.
  forGarden(source:T.Material):T.Material{
   let m=localMats.get(source)
   if(!m){m=source.clone();m.name='Garden • '+(source.name||source.type);deform(m,clock,wind,true,source===s.leaf);s.deformDepth.set(m,gardenDepth);localMats.set(source,m)}
   return m
  },
  mesh(surface:TreeSurface,name:string,shadow:boolean){
   const mesh=new T.Mesh(surface.geometry(),material);mesh.name=name;mesh.castShadow=shadow;mesh.receiveShadow=true
   mesh.customDepthMaterial=depth
   mesh.geometry.computeBoundingSphere()
   if(mesh.geometry.boundingSphere)mesh.geometry.boundingSphere.radius+=.5
   s.root.add(mesh);return mesh
  }
 }
}
