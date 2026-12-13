// Original, deterministic botanical plates. World data stays offline: bark, one
// compound shoot and two different small-leaf silhouettes in a single mip chain.
import * as T from 'three'
import {rng} from './studio'
const N=128,S=N*2
let pixels:Uint8Array<ArrayBuffer>|undefined
export function leafAtlas(){
 if(!pixels)pixels=plates()
 const map=new T.DataTexture(pixels,S,S,T.RGBAFormat)
 map.name='Canopy • bark, leaf shoot and two crown plates'
 map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
 map.anisotropy=2;map.needsUpdate=true
 return map
}
function plates(){
 const data=new Uint8Array(S*S*4),random=rng(72813)
 // Fringes have a green RGB even at zero alpha; mip filtering never mixes black.
 for(let i=0;i<data.length;i+=4){data[i]=185;data[i+1]=204;data[i+2]=169}
 let ox=0,oy=0
 const paint=(x:number,y:number,l:number,alpha=1,t=0)=>{
  if(x<2||x>=N-2||y<2||y>=N-2||alpha<=0)return
  const i=4*((y+oy)*S+x+ox),a=Math.min(1,alpha),b=Math.max(0,Math.min(255,l))
  data[i]=b*(.95+t*.045);data[i+1]=Math.min(255,b*(1.01+t*.006));data[i+2]=b*(.9+t*.045)
  data[i+3]=Math.max(data[i+3],Math.round(a*255))
 }
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const ridge=.5+.5*Math.sin(x*.38+1.5*Math.sin(y*.076+x*.07)+.5*Math.sin(y*.2))
  const i=4*(S*y+x),l=222+20*ridge+5*Math.cos(x*.91-y*.032)
  data[i]=l;data[i+1]=l;data[i+2]=l;data[i+3]=255
 }
 const stroke=(x:number,y:number,X:number,Y:number,w:number,l:number)=>{
  const dx=X-x,dy=Y-y,n=Math.max(1,Math.ceil(Math.hypot(dx,dy)*1.1))
  for(let k=0;k<=n;k++){
   const q=k/n,cx=x+q*dx,cy=y+q*dy
   for(let j=Math.floor(cy-w);j<=cy+w+1;j++)for(let i=Math.floor(cx-w);i<=cx+w+1;i++)
    paint(i,j,l,w+.5-Math.hypot(i-cx,j-cy))
  }
 }
 const leaf=(x:number,y:number,X:number,Y:number,width:number,tone:number,curl:number)=>{
  const dx=X-x,dy=Y-y,L=Math.hypot(dx,dy),bx=dx/L,by=dy/L
  const x0=Math.max(2,Math.floor(Math.min(x,X)-width-Math.abs(curl)-1)),x1=Math.min(N-2,Math.ceil(Math.max(x,X)+width+Math.abs(curl)+1))
  const y0=Math.max(2,Math.floor(Math.min(y,Y)-width-Math.abs(curl)-1)),y1=Math.min(N-2,Math.ceil(Math.max(y,Y)+width+Math.abs(curl)+1))
  for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
   const u=((i-x)*bx+(j-y)*by)/L;if(u<=0||u>=1)continue
   const bend=Math.sin(Math.PI*u),side=-(i-x)*by+(j-y)*bx-curl*bend
   const w=width*Math.pow(bend,.8)*(.85+.3*u)
   const alpha=w+.55-Math.abs(side)
   if(alpha<=0)continue
   const fold=(side>0?14:-6),mid=Math.max(0,1-Math.abs(side)*1.9),ribs=(Math.cos(u*42-Math.abs(side)*.61)>.72?5:0)
   paint(i,j,tone+fold+mid*26+ribs+u*7,alpha,u)
  }
 }
 // Moving foreground and mid-distance branchlets: tapered rows, vein and clear sky gaps.
 ox=N
 let previousX=64,previousY=4
 for(let j=1;j<=10;j++){
  const q=j/11,y=4+q*113,x=64+Math.sin(q*3.5)*4
  stroke(previousX,previousY,x,y,1.25-.6*q,195)
  for(const sign of [-1,1]){
   const r=14+Math.sin(Math.PI*(q*.84+.1))*36,tipY=y+12+7*(1-q)
   leaf(x,y+(sign===1?2:0),x+sign*r,tipY,4.6+3*Math.sin(Math.PI*q),163+j*5+sign*5,sign*(2+q*2))
  }
  previousX=x;previousY=y
 }
 leaf(previousX,previousY,63,124,4,216,1.2)
 // Draw overlapping leaf clusters rather than a circular alpha sprite. Distinct
 // lobes, sparse boundary leaves and a branched underside survive at silhouette.
 for(let kind=0;kind<2;kind++){
  ox=kind*N;oy=N
  const tips:Array<[number,number,number]>=[]
  for(let j=0;j<13;j++){
   const a=-.22+j*(Math.PI+.45)/12,rx=38+random()*9,l=22+random()*16
   const x=64+Math.cos(a)*rx,y=50+Math.sin(a)*l+(kind?Math.cos(a)*7:0)
   stroke(63,23,64+Math.cos(a)*16,42,1.85,109)
   stroke(64+Math.cos(a)*16,42,x,y,1.1,139)
   tips.push([x,y,.88+random()*.24])
  }
  // Shorter central lobes bridge the frame rather than leaving a ring of leaves.
  tips.push([54,59,1.04],[76,56,.94],[64,67,1.18],[64,44,1.07])
  for(const [cx,cy,k] of tips){
   for(let i=0;i<60;i++){
    const a=random()*Math.PI*2,r=Math.sqrt(random()),x=cx+Math.cos(a)*14*k*r,y=cy+Math.sin(a)*13*k*r
    const angle=a*.8+random()*2.4,L=(3.4+random()*4.5)*k
    leaf(x,y,x+Math.cos(angle)*L,y+Math.sin(angle)*L,1.5+random()*2.5,142+(y-30)*.76+random()*44,r-.45)
   }
  }
 }
 return data
}
