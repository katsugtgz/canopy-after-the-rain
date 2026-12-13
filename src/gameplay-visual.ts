import * as T from 'three'
import type { GameState,Target,World } from './contracts'
const tint=0xe7d2b0
const localCarry=new T.Vector3(.29,-.27,-.70)
const foreground=.057
export class GameplayVisual {
 readonly group=new T.Group()
 readonly carry=new T.Group()
 private readonly egg=new T.Mesh(new T.SphereGeometry(foreground,18,12),new T.MeshStandardMaterial({color:tint,roughness:.57}))
 private readonly transfer=new T.Mesh(new T.SphereGeometry(.045,14,10),new T.MeshStandardMaterial({color:0xe9ad58,roughness:.28}))
 private readonly fragments:T.Mesh<T.SphereGeometry,T.MeshStandardMaterial>[]
 private from=new T.Vector3()
 private to=new T.Vector3()
 private next=new T.Vector3()
 private crack=0
 private sip=0
 private lastHand:GameState['hand']='empty'
 private lastEgg:GameState['egg']='none'
 private readonly pan?:Target
 constructor(world:World){
  this.pan=world.targets.find(t=>t.id==='pan')
  this.egg.scale.set(.79,1.22,.83)
  this.egg.rotation.z=-.27
  this.carry.add(this.egg);this.carry.position.copy(localCarry)
  const shellGeo=new T.SphereGeometry(.045,12,9,0,Math.PI*2,0,1.3)
  const shellMat=new T.MeshStandardMaterial({color:tint,metalness:0,roughness:.57,side:T.DoubleSide})
  this.fragments=[new T.Mesh(shellGeo,shellMat),new T.Mesh(shellGeo,shellMat)]
  this.group.add(this.transfer,...this.fragments)
  this.group.visible=false;this.carry.visible=false
 }
 tick(dt:number,state:GameState,zoom:number,motion:number,aspect=1.6,fov=68,lean=0){
  if(this.lastHand==='egg'&&state.hand==='empty'&&this.lastEgg==='none'&&state.egg==='raw'&&this.pan&&motion>0){
   this.egg.getWorldPosition(this.from)
   this.to.copy(this.pan.position);this.to.y+=.015;this.crack=.53
  }else if(this.lastHand!=='mug'||state.hand!=='mug')this.sip=0
  this.lastHand=state.hand;this.lastEgg=state.egg
  // Keep objects in the same unintrusive part of the frame even with a long lens.
  const half=.69*Math.tan(fov*Math.PI/360),width=half*aspect
  const xScale=Math.min(1/Math.max(1,zoom*.96),width*1.75,half*2.1)
  const sway=lean*.012*xScale
  this.carry.position.set(Math.min(.29/zoom,width*.57)+sway,-Math.min(.27/zoom,half*.605),localCarry.z)
  this.egg.scale.set(.79*xScale,1.22*xScale,.83*xScale);this.carry.visible=state.hand==='egg';this.carry.quaternion.identity()
  if(this.crack>0){
   this.crack-=dt;const p=Math.max(0,1-this.crack/.53)
   this.next.copy(this.from).lerp(this.to,p)
   this.next.y+=Math.sin(Math.PI*p)*.13
   this.transfer.position.copy(this.next);this.transfer.scale.set(1-.55*p,1+.7*p,1-.55*p)
   for(const [i,fragment] of this.fragments.entries()){
    const k=i===0?-1:1
    fragment.position.copy(this.next);fragment.position.x+=k*(.027+.20*p);fragment.position.z+=k*.04*p
    fragment.position.y+=.07+.11*p;fragment.rotation.set(-p*3,0,k*(.31+2*p))
   }
  }
  this.group.visible=this.crack>0
  if(this.sip>0)this.sip=Math.max(0,this.sip-dt)
  // Camera-relative state, never a movement or collision offset.
  return {cracking:this.crack>0,carryScale:xScale,mugX:Math.min(.32/zoom,width*.59)+sway,mugY:-Math.min(.30/zoom,half*.64),sipping:Math.sin((this.sip/.48)*Math.PI)*motion}
 }
 sipStarted(motion:number){if(motion>0)this.sip=.48}
}
