import * as T from 'three'
import type { Box, Target, World } from './contracts'
export function blockout(scene:T.Scene):World{
 const land=new T.Mesh(new T.BoxGeometry(56,.3,56),new T.MeshStandardMaterial({color:0x2e4930}));land.position.y=-2.95;land.receiveShadow=true;scene.add(land)
 const deck=new T.MeshStandardMaterial({color:0x75492f,roughness:.58})
 const roofM=new T.MeshStandardMaterial({color:0x544e3d})
 const post=new T.MeshStandardMaterial({color:0x333432})
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material)=>{
  const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;scene.add(o);return o
 }
 for(let i=0;i<26;i++)box(-4.98+(i+.5)*.39,-.10,-3, .383,.2,6,deck)
 box(0,3.05,-3,11,.16,7.1,roofM)
 const solids:Box[]=[]
 for(const x of [-4.9,4.9])for(const z of [-5.8,-.18]){
  box(x,.03,z,.18,5.8,.18,post)
  solids.push({minX:x-.09,maxX:x+.09,minY:-2.8,maxY:3,minZ:z-.09,maxZ:z+.09})
 }
 for(let i=0;i<16;i++)box(0,-(i+.4)*.175-.14,i*.285+.15,1.32,.13,.271,deck)
 const mat=new T.MeshStandardMaterial({color:0xb0bbbf,metalness:.55,roughness:.32})
 box(-3.4,.87,-4.65,.83,1.74,.7,mat)
 box(.3,.44,-4.6,4.3,.88,.72,deck);box(3.0,.36,-1.6,1.45,.72,.7,deck)
 const target=(id:Target['id'],label:string,x:number,y:number,z:number):Target=>({id,label,position:new T.Vector3(x,y,z)})
 const targets=[target('fridge','Refrigerator',-3.4,1.30,-4.25),target('egg','Egg carton',-3.22,1.05,-4.2),target('pan','Pan',-.85,.9,-4.22),target('stove','Cooktop',-.34,.91,-4.22),target('plate','Plate',.15,.92,-4.22),target('tap','Tap',.65,1.1,-4.22),target('kettle','Kettle',1.2,1.07,-4.22),target('filter','Filter',1.58,1.2,-4.22),target('brewer','Brewer',2.02,1.09,-4.22),target('mug','Mug',2.25,.95,-4.22),target('desk','Desk',3,.76,-1.6),target('rail','Valley',2,1,-.1)]
 const mug=new T.Mesh(new T.CylinderGeometry(.07,.055,.115,20),new T.MeshStandardMaterial({color:0xb78f65,roughness:.35}));mug.position.set(2.25,.94,-4.22);scene.add(mug)
 solids.push({minX:-5,maxX:-.64,minY:0,maxY:1,minZ:-.07,maxZ:.08},{minX:.64,maxX:5,minY:0,maxY:1,minZ:-.07,maxZ:.08})
 return {spawn:{x:-.1,y:0,z:-2.2,yaw:.25,pitch:-.04},solids,ground(x,z,y=0){
  if(Math.abs(x)<.67&&z>=0&&z<4.56)return -2.8*z/4.56
  if(x>=-5&&x<=5&&z>=-6&&z<0&&y>-.75)return 0
  if(Math.abs(x)<13&&z<17&&z>-9&&y<-.75)return -2.8
  return null
 },roof(x,z){return Math.abs(x)<5.3&&z<.45&&z>-6.5?3:null},targets,art:{mug}}
}
