import * as T from 'three'
import {Studio,group,type P,grid,tau,pi} from './studio'
import {Surface,terrainY,flex} from './terrain'
const {sin,cos,sqrt,max,pow}=Math
const bark=0x6a513a
const between=(a:P,b:P,t:number):P=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]
function broadleaf(s:Studio,g:T.Group,c:P,d:number,k:number,droop:number,detail:boolean,hue:number){
 const dx=cos(d),dz=sin(d),wrinkle=s.rand()*.036,ridge=s.rand()*.07
 const blade=(t:number,v:number):P=>{
  const sign=v*2-1,sag=sin(t*pi),w=(.162+wrinkle*sin(4.1*pi*t))*(.58+.675*t)*pow(max(0,sag),.656)*sign
  const curving=t*t*ridge,ripple=.012*sin(t*24)*sign
  return [c[0]+k*(dx*t-dz*(w+curving)),c[1]+k*(.237*sin(t*2.35)-droop*t*t-.28*Math.abs(w)+ripple+.027*w*cos(12*t)),c[2]+k*(dz*t+dx*(w+curving))]
 }
 const geo=grid(detail?16:8,detail?6:2,blade),uv=geo.getAttribute('uv'),C=new Float32Array(uv.count*3)
 for(let i=0;i<uv.count;i++){
  const t=uv.getX(i),v=uv.getY(i)
  const r=.62+.34*t+.057*sin(t*73+Math.abs(v-.5)*5)+.17*(v===.5?1:0)
  C[i*3]=r*(.84+.27*t);C[i*3+1]=r;C[i*3+2]=r
 }
 geo.setAttribute('color',new T.BufferAttribute(C,3));s.put(g,geo,s.leaf,hue)
 if(!detail)return
 const rib=Array.from({length:9},(_,i)=>blade(i*.116,.5))
 s.line(g,s.leaf,0x9ba838,rib,.0028*k,11,4)
 for(let i=1;i<8;i++)for(const side of [-1,1]){
  const t=.099*i
  s.line(g,s.leaf,0x799040,[blade(t,.5),blade(t+.079,.5+.243*side),blade(t+.161,.5+.435*side)],.0009*k,3,3)
 }
 for(let i=0;i<8;i++){
  const t=.13+s.rand()*.8,u=i%3===0?s.rand():i%2?.986:.016,p=blade(t,u),r=(.003+s.rand()**2*.009)*k
  p[1]+=.29*r;s.ball(g,s.drop,0xcff4ec,p,[r,.8*r,r],7)
  s.ball(g,s.glaze,0xedf8fb,[p[0]+.23*r,p[1]+.64*r,p[2]],[r*.27,r*.127,r*.27],5)
 }
}
function rosette(s:Studio,g:T.Group,base:P,tip:P,k:number,bright=false,detail=false){
 const q=between(base,tip,.63),p=between(q,tip,.554);q[0]-=.13*k;p[2]+=.11*k
 s.line(g,s.wood,bark,[base,q,p,tip],.038*k,11,7)
 for(let i=0;i<14;i++){
  const up=i>10,leafSize=k*(.53+s.rand()*.36)*(up?.73:1)
  const hue=(bright?[0x9ca93b,0xc0c645,0x818f32,0x9da536]:[0x4e7933,0x56853a,0x789347,0x3e6e41])[i%4]
  broadleaf(s,g,tip,2.398*i+.57,leafSize,.023+.42*s.rand()+(up?-.318:.088),detail&&i<10,hue)
 }
}
function palm(s:Studio,g:T.Group,x:number,y:number,z:number,k:number,fern:boolean){
 const b:P=[x,y,z]
 for(let j=0;j<9;j++){
  const a=j*tau/9+.42,L=(.82+s.rand()*.39)*k,dx=cos(a),dz=sin(a),rise=.69+s.rand()*.76
  const spine=(t:number):P=>[x+dx*t*L,y+(rise*t-.72*t*t)*L,z+dz*t*L]
  s.line(g,s.leaf,0x77943b,[b,spine(.31),spine(.65),spine(1)],k*.005,10,4)
  const count=fern?10:18
  for(let i=1;i<=count;i++)for(const sign of [-1,1]){
   const t=.096+i*.875/count,root=spine(t)
   const width=(.096+.157*sin(t*pi))*(1-t*.6),length=fern?.069:.168
   const geom=grid(3,2,(u,v)=>{
    const tip=width*u*sign,depth=length*u+(v-.5)*.057*sin(u*pi)
    return [root[0]+L*(dx*depth-dz*tip),root[1]+L*(.068*sin(.84*pi*u)-.05*u*u-.019*Math.abs(v-.5)),root[2]+L*(dz*depth+dx*tip)]
   })
   s.put(g,geom,s.leaf,new T.Color(fern?0x629132:0x477635).multiplyScalar(.63+t*.43+s.rand()*.2))
  }
 }
}
function garden(s:Studio){
 const g=group(s.root,'R01 / R11 • wet frangipani')
 const trunk:P=[1.29,-2.843,1.094],joint:P=[1.092,.172,1.18]
 s.line(g,s.wood,bark,[trunk,[1.55,-1.93,1.15],[1.30,-1.2,1.266],joint],.082,13,9)
 s.block('frangipani',1.36,-1.47,1.12,.224,2.88,.23)
 rosette(s,g,joint,[.318,2.278,1.71],1.068)
 rosette(s,g,joint,[1.427,1.908,1.336],1.231)
 rosette(s,g,joint,[2.11,1.088,1.392],.852,true)
 rosette(s,g,[2.92,-2.89,2.34],[2.643,.501,2.907],1.41,true)
 rosette(s,g,[2.636,-1.41,2.608],[3.029,.191,3.096],1.239,true)
 rosette(s,g,[2.621,-2.828,3.248],[2.092,-1.35,3.894],1.097,true,true)
 const view=group(s.root,'West crown • rail height')
 const start:P=[5.986,terrainY(5.986,-2.34)-.15,-2.34],fork:P=[5.907,.424,-2.34]
 s.line(view,s.wood,bark,[start,[5.53,-1.396,-1.984],fork],.09)
 rosette(s,view,fork,[5.119,1.421,-2.037],1.039,false,true)
 rosette(s,view,fork,[5.693,1.716,-1.531],.89)
 rosette(s,view,fork,[6.14,.966,-2.994],1.335,true)
 const palmBase=group(s.root,'R11 • divided palm and understory')
 palm(s,palmBase,-2.878,-.531,2.368,1.926,false)
 s.line(palmBase,s.wood,bark,[[-2.71,-2.98,2.54],[-2.813,-1.92,2.45],[-2.878,-.531,2.368]],.11)
 s.block('palm',-2.813,-1.704,2.45,.457,2.35,.54)
 for(const [x,z,k] of [[-1.65,1.39,1.36],[1.528,2.083,1.493],[-4.37,1.91,1.11],[3.61,.539,1.76],[5.79,-.5,1.56],[-2.1,7.32,.98],[-5.92,6.826,1.416],[-7.4,-.87,1.61],[-2.2,-8.6,1.683],[2.048,-8.477,1.4]]){
  const ground=terrainY(x,z)
  palm(s,palmBase,x,ground-.02,z,k,true)
 }
 for(const [x,z] of [[-5.78,1.18],[5.351,3.071],[-6.95,2.277],[2.67,6.895],[-.808,-10.611]]){
  const y=terrainY(x,z)
  rosette(s,view,[x,y-.06,z],[x+.258,y+2.58,z+.126],1.18)
 }
}
// Branch sections and asymmetric lobes share a single indexed, wind-weighted canopy per distance sector.
function branch(m:Surface,a:P,b:P,r:number,k:number,color:T.Color,n=7){
 const dir=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
 const v=new T.Vector3(0,0,1).cross(dir).normalize(),u=dir.clone().cross(v)
 const base=m.weight.length
 for(let j=0;j<n;j++){
  const alpha=j*tau/n,X=v.x*cos(alpha)+u.x*sin(alpha),Y=v.y*cos(alpha)+u.y*sin(alpha),Z=v.z*cos(alpha)+u.z*sin(alpha),shade=.68+.24*cos(alpha+.16)+.19*(j%2)
  const i=m.vertex([a[0]+r*X,a[1]+r*Y,a[2]+r*Z],color,0,shade)
  m.vertex([b[0]+k*X,b[1]+k*Y,b[2]+k*Z],color,k<.055?.128:0,shade)
  const t=j+1===n?base:i+2;m.ix.push(i,t,i+1,t,t+1,i+1)
 }
}
function fringe(m:Surface,p:P,x:number,z:number,r:number,spread:number,c:T.Color,wp:number,shade:number){
 const [px,py,pz]=p,w=.16*r
 const i=m.vertex(p,c,wp*.75,.48*shade)
 m.vertex([px+x*r*.48-z*w,py+spread*r*.57+r*.076,pz+z*r*.48+x*w],c,wp*.93,shade)
 m.vertex([px+x*r*.48+z*w,py+spread*r*.57,pz+z*r*.48-x*w],c,wp*.93,shade)
 m.vertex([px+x*r,py+spread*r-r*.086,pz+z*r],c,wp,1.21*shade)
 m.ix.push(i,i+1,i+2,i+1,i+3,i+2)
}
function crown(s:Studio,m:Surface,p:P,r:number,h:number,c:T.Color,lod:number){
 const [x,y,z]=p,n=lod===0?12:lod===1?9:6,layers=lod===0?4:lod===1?3:2,rand=s.rand
 const center=m.vertex([x,y-h*.76,z],c,.075,.42),lift=.73+rand()*.41
 const a0=rand()*tau,dy=.39*rand()+.69
 for(let j=0;j<layers;j++){
  const t=(j+1)/(layers+1),pitch=t*pi
  for(let i=0;i<n;i++){
   const a=a0+i*tau/n+.21*rand(),rad=r*sin(pitch)*(.733+.449*rand())
   const px=x+rad*cos(a),pz=z+rad*sin(a)*dy,py=y+h*(-cos(pitch)*lift+.24*rand()-.11)
   const k=m.vertex([px,py,pz],c,.58*t,.245+.87*t+.33*rand()),b=i<n-1?k+1:k+1-n
   if(j===0)m.ix.push(center,k,b)
   else m.ix.push(k-n,k,b,b,b-n,k-n)
  }
 }
 const top=m.vertex([x+.126*r,y+h*lift,z],c,.65,1.05)
 for(let i=0;i<n;i++)m.ix.push(top,top-n+(i+1)%n,top-n+i)
 if(lod>1)return
 const count=lod===0?57:11
 for(let j=0;j<count;j++){
  const a=tau*rand(),dx=cos(a),dz=sin(a),alt=rand()*2-.69,l=cos(alt)*r*(.78+rand()*.29)
  const base:P=[x+l*dx,y+sin(alt)*h*lift,z+l*dz*dy]
  const m0=lod===0?4:3
  for(let b=0;b<m0;b++){
   const heading=a+(rand()-.5)*2.85
   fringe(m,base,cos(heading),sin(heading),(.14+rand()*.244)*r,.53*rand()-.29,c,.76+rand()*.56,.56+alt*.19+rand()*.71)
  }
 }
}
const species=[0x25472b,0x324b2d,0x5e7735,0x285133,0x325a39,0x5c7836,0x4f6933,0x7b863d,0x354c2c,0x405a2a,0x677742]
function tree(s:Studio,m:Surface,x:number,z:number,h:number,r:number,lod:number){
 const y=terrainY(x,z)-.23,rand=s.rand,p:P=[x,y,z]
 const stone=new T.Color([0x635438,0x62553f,0x453b2b,0x8c8055][Math.floor(rand()*4)]),c=new T.Color(species[Math.floor(rand()*species.length)])
 const drift=rand()*1.64-.82,foot:P=[x+drift*.47,y+h*.16,z-.173],fork:P=[x+drift,y+h*.53,z+.23]
 branch(m,p,foot,h*.024,h*.016,stone);branch(m,foot,fork,h*.017,h*.011,stone)
 if(lod===0)s.block('trunk',x+drift*.22,y+.972,z-.08,h*.044,2.1,h*.044)
 const a0=rand()*tau,n=lod===0?7:4
 for(let i=0;i<n;i++){
  const a=a0+i*2.4,k=r*(.36+rand()*.54),tip:P=[fork[0]+k*cos(a),y+h*(.62+i/n*.35),fork[2]+sin(a)*k]
  const bend:P=[fork[0]+k*.44*cos(a),tip[1]-(.05+.145*rand())*h,fork[2]+k*.64*sin(a)]
  branch(m,fork,bend,h*.009,h*.006,stone,5);branch(m,bend,tip,h*.006,h*.002,stone,5)
  const variant=c.clone().multiplyScalar(.73+rand()*.59)
  crown(s,m,tip,r*(.45+rand()*.476),(.24+rand()*.36)*r,variant,lod)
  if(!lod)for(let j=0;j<4;j++){
   const direction=a+j*1.635,dx=cos(direction),dz=sin(direction)
   const e:P=[tip[0]+r*.57*dx,tip[1]+.19*r,tip[2]+r*.56*dz]
   branch(m,bend,e,.024,.009,stone,4)
   for(let o=0;o<8;o++)fringe(m,e,cos(o),sin(o),.22+rand()*.25,.44*rand(),variant,1,.73+rand()*.54)
  }
 }
}
export function forest(s:Studio){
 garden(s)
 const close=new Surface(),rand=s.rand
 // Keep the northern ribbon window open to the bend of the valley; lower crowns disclose its depth.
 for(const [x,z,h,r] of [[8.68,4.26,11.86,2.18],[-8.24,3.81,13.94,2.44],[7.62,-7.49,11.93,2.06],[-9.33,-5.24,13.41,2.07],[-4.65,-11.75,12.72,2.4],[.19,-10.95,11.61,1.35],[4.36,-12.81,11.91,1.72],[-10.91,7.09,7.91,4.27],[8.94,9.16,8.36,3.45],[2.39,11.19,7.71,3.95],[-4.82,12.65,7.48,3.51],[11.04,-1.72,12.8,3.14],[-11.52,-1.938,8.85,3.21],[-9.6,-11.72,10.39,4.35]]){
  tree(s,close,x,z,h,r,0)
 }
 flex(s,close.geometry(),close.weight,'Coppice • buttress and shelter')
 const vines=group(s.root,'Trailing epiphytes')
 for(const [x,z] of [[8.12,3.974],[7.316,-7.056],[-8.614,3.398],[-4.71,-11.369]]){
  for(let i=0;i<6;i++){
   const l=1.6+rand()*3.4,X=x+.81*rand(),Z=z+.92*rand()
   s.line(vines,s.wood,0x494324,[[X,3.521,Z],[X-.24,3.52-l*.5,Z+.24],[X+.136,3.52-l,Z+.23]],.012,12,4)
  }
 }
 for(let sector=0;sector<8;sector++){
  const mid=new Surface(),far=new Surface()
  for(let i=0;i<27;i++){
   const r=13+sqrt(rand())*31,a=tau*(sector+rand())/8,x=r*cos(a),z=r*sin(a)
   if(z< -11&&Math.abs(x)<12+r*.20)continue
   if(x>10&&z>0&&z< x*.74)continue
   tree(s,mid,x,z,6.21+rand()*10,2.53+3.19*rand(),1)
  }
  for(let i=0;i<688;i++){
   const r=40+pow(rand(),1.36)*176,a=tau*(sector+rand())/8,x=r*cos(a),z=r*sin(a)
   if(sin(.151*x+z*.012)+sin(.131*z)>.98)continue
   const k=1.56+rand()*4.56
   crown(s,far,[x,terrainY(x,z)+k*.28,z],k,.816*k,new T.Color(species[i%species.length]).multiplyScalar(.66+.47*rand()),2)
  }
  const nearby=flex(s,mid.geometry(),mid.weight,'Orchard • middle '+sector)
  nearby.castShadow=false
  const distant=new T.Mesh(far.geometry(),s.matte);distant.name='Rainforest / ridge '+sector;s.root.add(distant)
 }
}
