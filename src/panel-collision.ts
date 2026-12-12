import {Euler,Matrix4,Quaternion,Vector3} from 'three'
import type {Object3D} from 'three'
import type {Box,Pose} from './contracts'
import {blocks} from './controller'

/** A few thin transformed boxes, not a door-wide AABB that blocks empty space. */
export class PanelCollider{
 private readonly source:{center:Vector3;extent:Vector3}[]=[]
 readonly boxes:Box[]=[]
 private readonly inverse=new Matrix4()
 private readonly relative=new Matrix4()
 private readonly point=new Vector3()
 private readonly matrix=new Matrix4()
 private readonly translate=new Vector3()
 private readonly rotate=new Euler()
 private readonly quaternion=new Quaternion()
 private readonly home:Vector3
 private readonly angles:Euler
 private readonly scratch:Box={minX:0,maxX:0,minY:0,maxY:0,minZ:0,maxZ:0}
 constructor(readonly object:Object3D,readonly template:Box,readonly mode:'swing'|'slide',readonly travel:number){
  object.updateWorldMatrix(true,false)
  this.inverse.copy(object.matrixWorld).invert()
  this.home=object.position.clone();this.angles=object.rotation.clone()
  for(let i=0;i<6;i++){
   const dx=(template.maxX-template.minX)/6,a=template.minX+i*dx
   this.source.push({center:new Vector3(a+dx/2,(template.minY+template.maxY)/2,(template.minZ+template.maxZ)/2),extent:new Vector3(dx/2,(template.maxY-template.minY)/2,(template.maxZ-template.minZ)/2)})
   this.boxes.push({...template,id:'moving:'+template.id})
  }
  this.update()
 }
 private transform(i:number,box:Box){
  const {center,extent}=this.source[i], e=this.relative.elements
  const {x,y,z}=this.point.copy(center).applyMatrix4(this.relative)
  const dx=Math.abs(e[0])*extent.x+Math.abs(e[4])*extent.y+Math.abs(e[8])*extent.z
  const dy=Math.abs(e[1])*extent.x+Math.abs(e[5])*extent.y+Math.abs(e[9])*extent.z
  const dz=Math.abs(e[2])*extent.x+Math.abs(e[6])*extent.y+Math.abs(e[10])*extent.z
  box.minX=x-dx;box.maxX=x+dx;box.minY=y-dy;box.maxY=y+dy;box.minZ=z-dz;box.maxZ=z+dz
 }
 update(){
  this.object.updateWorldMatrix(true,false)
  this.relative.multiplyMatrices(this.object.matrixWorld,this.inverse)
  this.boxes.forEach((box,i)=>this.transform(i,box))
 }
 overlaps(pose:Pose){return this.boxes.some(box=>blocks(pose.x,pose.y,pose.z,box))}
 wouldCloseOnto(pose:Pose){
  if(this.object.parent)this.object.parent.updateWorldMatrix(true,false)
  const current=this.mode==='swing'?(this.object.rotation.y-this.angles.y):(this.object.position.x-this.home.x)
  for(let k=0;k<=12;k++){
   const offset=(1-k/12)*current
   this.translate.copy(this.home);this.rotate.copy(this.angles)
   if(this.mode==='slide')this.translate.x+=offset
   else this.rotate.y+=offset
   this.matrix.compose(this.translate,this.quaternion.setFromEuler(this.rotate),this.object.scale)
   if(this.object.parent)this.matrix.premultiply(this.object.parent.matrixWorld)
   this.relative.multiplyMatrices(this.matrix,this.inverse)
   for(let i=0;i<this.boxes.length;i++){
    this.transform(i,this.scratch)
    if(blocks(pose.x,pose.y,pose.z,this.scratch))return true
   }
  }
  return false
 }
}
