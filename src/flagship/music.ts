import * as T from 'three'
import {seatLoad} from './seat-load'
import {musicReadout} from './object-instruments'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {group,grid,pi,Studio,type P} from './studio'
const ink=0x23252a, slate=0x3b4047,silver=0xd6d7d1, teak=0xae7541,ivory=0xead9b4
function plant(s:Studio,g:T.Group,x:number,y:number,z:number){
 s.pot(g,s.glaze,0xd6d3bd,x,y,z,[[0,0],[.071,0],[.083,.133],[.079,.134],[.068,.12],[0,.117]],20)
 s.rod(g,s.mud,0x543420,[x,y+.116,z],[x,y+.125,z],.077)
 for(let i=0;i<11;i++){
  const a=2.4*i,k=.08+s.rand()*.11
  s.put(g,grid(5,2,(t,v)=>{const w=.029*(v*2-1)*Math.sin(pi*t);return [x+t*k*Math.cos(a)-w*Math.sin(a),y+.119+t*.18+.055*Math.sin(t*pi)-Math.abs(w),z+t*k*Math.sin(a)+w*Math.cos(a)]}),s.leaf,i%2?0x6c8d39:0x417247)
 }
}
const naturals=['C4','D4','E4','F4','G4','A4','B4','C5']
const sharps=['C#4','D#4','','F#4','G#4','A#4']
function keys(s:Studio,g:T.Group,x:number,z:number,playable=false){
 const y=.772
 s.box(g,s.steel,ink,x,y+.023,z,.522,.047,.238,.008)
 for(let i=0;i<15;i++){
  const x0=x-.218+i*.031
  if(!playable||!naturals[i])s.box(g,s.glaze,0xeeecdf,x0,y+.053,z-.049,.0295,.026,.124,.002)
  if(i<14&&[0,1,3,4,5].includes(i%7)&&(!playable||!sharps[i]))s.box(g,s.plain,ink,x0+.0155,y+.072,z-.019,.017,.022,.073,.002)
 }
 if(playable){
  // The playable octave moves independently, but only needs two GPU submissions.
  const bank=(keys:string[],sharp:boolean)=>{
   const notes=keys.map((note,slot)=>({note,slot,depth:0})).filter(key=>key.note)
   const geometry=sharp?new RoundedBoxGeometry(.017,.022,.073,1,.002):new RoundedBoxGeometry(.0295,.026,.124,1,.002)
   const material=new T.MeshStandardMaterial(sharp?{color:ink,roughness:.68}:{color:0xeeecdf,roughness:.24,metalness:.03,side:T.DoubleSide})
   const batch=new T.InstancedMesh(geometry,material,notes.length)
   batch.name=sharp?'Keybed / sharps':'Keybed / naturals'
   batch.receiveShadow=batch.castShadow=true
   batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
   const transform=new T.Matrix4()
   const place=(i:number)=>{
    const {slot,depth}=notes[i]
    batch.setMatrixAt(i,transform.makeTranslation(x-.218+(slot+(sharp?.5:0))*.031,y+(sharp?.072:.053)+depth,z-(sharp?.019:.049)))
   }
   for(let i=0;i<notes.length;i++)place(i)
   batch.computeBoundingSphere()
   batch.boundingSphere!.radius+=.01
   g.add(batch)
   return (dt:number)=>{
    const decay=Math.exp(-dt*52)
    let moved=false
    for(let i=0;i<notes.length;i++){
     const key=notes[i],target=s.notes.has(key.note)?-.009:0
     if(key.depth===target)continue
     const offset=(key.depth-target)*decay
     key.depth=Math.abs(offset)<1e-6?target:target+offset
     place(i)
     moved=true
    }
    if(moved)batch.instanceMatrix.needsUpdate=true
   }
  }
  const whites=bank(naturals,false),blacks=bank(sharps,true)
  const LEDs=new T.MeshBasicMaterial({color:0xffd28a})
  const light=new T.Mesh(new T.BoxGeometry(.09,.005,.009),LEDs)
  light.position.set(x+.141,y+.055,z+.023);g.add(light)
  s.updates.push((dt,state,t)=>{
   light.visible=state.instrument
   LEDs.color.set(s.notes.size?0xaefbd1:state.loop&&t%1.56<.19?0xff8c59:0xffd28a)
   whites(dt);blacks(dt)
  })
 }
 for(let i=0;i<7;i++){
  s.rod(g,s.steel,slate,[x-.199+i*.049,y+.047,z+.073],[x-.199+i*.049,y+.082,z+.073],.014)
  s.box(g,s.plain,ivory,x-.199+i*.049,y+.083,z+.069,.003,.003,.015)
 }
 for(let i=0;i<3;i++)s.box(g,s.glow,i===2?0xd2542e:0x4f9a83,x+.138+i*.033,y+.05,z+.06,.023,.011,.026)
}
function workstation(s:Studio){
 const g=group(s.root,'R10 • valley workstation'), x=2.39,z=-1.20
 for(let i=0;i<4;i++)s.box(g,s.wood,[0xae6b45,0xad6440,0x9d603c,0x975c3b][i],x,.7425,z-.303+i*.202,2.576,.055,.201,.006)
 for(const dx of [-1.184,1.184]){
  for(const dz of [-.329,.329])s.box(g,s.steel,0x3e3229,x+dx,.36,z+dz,.06,.72,.06,.005)
  s.box(g,s.steel,0x3e3229,x+dx,.177,z,.052,.053,.705,.005)
 }
 s.box(g,s.steel,ink,x,.665,z+.325,2.42,.088,.044)
 s.shadow(g,x,0,z,3.19,1.64)
 s.block('desk',x,.38,z,2.574,.764,.819)
 const chairX=2.41,chairZ=-2.027
 for(const a of [-1,1])for(const b of [-1,1])s.rod(g,s.steel,0x673f31,[chairX+a*.247,0,chairZ+b*.227],[chairX+a*.186,.438,chairZ+b*.174],.012)
 s.box(g,s.cloth,0xa86742,chairX,.428,chairZ,.485,.081,.407,.039)
 const edge=(t:number,h:number):P=>[chairX+(.202+.089*h)*Math.sin(t*1.81),.442+h*.453,chairZ-(.182+.109*h)*Math.cos(t*1.81)]
 for(const y of [0,1])s.line(g,s.steel,0x794531,Array.from({length:13},(_,i)=>edge(i/6-1,y)),.014)
 for(const direction of [-1,1])for(let k=-8;k<=8;k++){
  const from=Math.max(-1,k/6-.33),to=Math.min(1,k/6+.33)
  if(from>=to)continue
  const line:P[]=[]
  for(let j=0;j<4;j++){const t=from+(to-from)*j/3;line.push(edge(t,.5+direction*(t-k/6)/.66))}
  s.line(g,s.steel,0x874c32,line,.0065,5,4)
 }
 for(const k of [-1,1])s.rod(g,s.steel,0x6c412c,edge(k,0),edge(k,1),.014)
 s.shadow(g,chairX,.001,chairZ,.84,.82)
 s.block('desk',chairX,.38,chairZ,.53,.88,.492)
 s.target('desk','Sit at desk',[2.413,.848,-1.576],g,.399,{x:chairX,y:1.187,z:chairZ,yaw:pi,exitX:1.36,exitZ:-2.23})
 const lid=group(g,'Silver workstation',2.415,.779,-1.233)
 s.box(lid,s.silver,silver,0,0,0,.38,.017,.253,.007)
 s.box(lid,s.steel,0xafb4ad,0,.009,-.068,.143,.003,.062,.002)
 for(let j=0;j<5;j++)for(let i=0;i<15;i++)s.box(lid,s.plain,ink,(i-7)*.0224,.011,-.016+.024*j,.02,.004,.02)
 const display=group(lid,'Hinged display',0,.011,.118);display.rotation.x=.19
 s.box(display,s.silver,silver,0,.119,0,.379,.232,.011,.005)
 s.box(display,s.glaze,0x1e2b35,0,.117,-.006,.366,.213,.003)
 musicReadout(s,display)
 // Keep the rest of the seeded house/forest unchanged after retiring the 24 decorative meters.
 for(let i=0;i<48;i++)s.rand()
 keys(s,g,2.967,-1.354,true);keys(s,g,1.734,-1.153)
 s.target('keys','Instrument',[2.96,.83,-1.38],g,.244)
 const x0=2.151
 s.box(g,s.steel,slate,x0,.803,-1.376,.154,.067,.253,.008)
 for(let i=0;i<3;i++)for(let j=0;j<4;j++){
  const px=x0-.048+i*.045,pz=-1.451+.051*j
  if(j===0)s.box(g,s.glaze,i===0?0x87c8a8:0xbb5c3d,px,.838,pz,.038,.011,.033)
  else s.rod(g,s.steel,ink,[px,.836,pz],[px,.865,pz],.014)
 }
 s.target('loop','Sampler',[2.125,.851,-1.438],g,.136)
 for(const xx of [1.529,3.211]){
  s.box(g,s.steel,ink,xx,.912,-.95,.194,.283,.199,.024)
  for(const [h,r] of [[.873,.061],[.993,.029]]){
   s.ring(g,s.glaze,0x586268,xx,h,-1.049,r,.006).x=0
   s.rod(g,s.plain,0x293234,[xx,h,-1.047],[xx,h,-1.057],r,r*.42,21)
   s.ball(g,s.plain,0x131e22,[xx,h,-1.059],[r*.35,r*.35,r*.17])
  }
  s.box(g,s.steel,slate,xx,.889,-.849,.102,.135,.009,.004)
  s.ring(g,s.silver,silver,xx,.877,-.842,.015,.004).x=0
  s.line(g,s.plain,ink,[[xx,.877,-.838],[xx,.827,-.746],[xx-.02,.492,-.759],[xx-.163,.486,-.922],[xx-.14,.628,-.903]],.006)
 }
 s.box(g,s.glaze,0x494139,x,.633,-.91,1.682,.056,.056,.01)
 for(const [start,stop,col] of [[1.68,2.135,0xf0debe],[2.93,2.18,0xa64c2e],[3.079,2.568,0x307e75]]){
  s.line(g,s.matte,col,[[start,.798,start<2?-1.027:-1.23],[start-.054,.783,-1.083],[start-.169,.793,-1.017],[(start+stop)*.5,.77,-.831],[stop+.087,.788,-.901],[stop,.811,stop>2.4?-1.18:-1.247]],.0057,20)
 }
 s.line(g,s.plain,ivory,[[2.598,.793,-1.138],[2.789,.78,-1.128],[3.398,.777,-1.106],[3.701,.77,-1.149],[3.726,.537,-1.126],[3.612,.258,-1.163],[3.293,.297,-1.034],[3.1,.622,-.917]],.006,25)
 s.line(g,s.plain,ink,[[1.59,.63,-.915],[1.23,.36,-.878],[1.18,.025,-.901],[1.021,.013,-.456],[.72,.018,-.195],[.686,.034,-.069]],.007,24)
 plant(s,g,3.501,.771,-1.161)
 const phones=group(g,'Waxed canvas headphones',3.454,.778,-1.434)
 for(const j of [-1,1]){
  s.ball(phones,s.steel,slate,[j*.082,.049,0],[.031,.05,.053])
  s.ring(phones,s.plain,ink,j*.058,.049,0,.035,.013).set(0,pi/2,0)
 }
 s.line(phones,s.steel,ink,[[-.093,.047,0],[-.105,.036,.11],[-.061,.023,.159],[.061,.023,.159],[.105,.036,.11],[.093,.047,0]],.012)
 s.target('headphones','Headphones',[3.445,.836,-1.435],phones,.174)
 s.updates.push((_d,state)=>{phones.visible=!state.headphones})
}
function lounge(s:Studio){
 const g=group(s.root,'R12 • ochre bench and pass')
 s.box(g,s.wood,0x8c5a36,0,.518,-4.192,2.518,1.036,.648,.012)
 for(let j=0;j<10;j++)s.box(g,s.wood,[0xc99250,0xe6b573,0xd79f5f][j%3],-1.131+.251*j,.551,-3.855,.247,1.01,.047,.005)
 s.box(g,s.steel,ink,0,1.052,-4.162,2.641,.05,.82,.007)
 s.block('counter',0,.535,-4.162,2.648,1.081,.821);plant(s,g,.989,1.078,-4.036)
 s.box(g,s.cloth,0xac6b44,-.677,1.104,-4.175,.384,.05,.274,.014).y=.165
 s.rod(g,s.steel,ink,[-.572,1.14,-4.235],[-.719,1.14,-4.061],.007)
 s.box(g,s.wood,0x926538,0,.179,-3.336,2.12,.328,.827,.038)
 s.box(g,s.cloth,0xbf9236,0,.371,-3.293,2.11,.16,.748,.074)
 s.box(g,s.cloth,0xbf9236,0,.581,-3.608,2.088,.52,.236,.085).x=-.09
 for(let i=0;i<14;i++){
  const x=-.99+i*.151
  for(const dx of [0,.036]){
   const k=dx?.013:.033,col=dx?0x99723d:0xe7c679
   s.box(g,s.cloth,col,x+dx,.45,-3.203,k,.006,.513)
   s.box(g,s.cloth,col,x+dx,.393,-2.919,k,.083,.005)
   s.box(g,s.cloth,col,x+dx,.646,-3.482,k,.335,.007).x=-.09
  }
 }
 for(const d of [-1,1]){
  s.box(g,s.wood,0xb8804d,1.115*d,.279,-3.362,.144,.552,.841,.019)
  s.box(g,s.cloth,d<0?0x9a5e3c:0xe7d7b4,.62*d,.583,-3.244,.562,.285,.186,.087).set(-.209,.186*d,-.075*d)
 }
 s.shadow(g,0,0,-3.44,3.71,2.14);s.block('bench',0,.418,-3.316,2.35,.83,.825)
 const chair=group(g,'Sling',2.711,0,-3.919);chair.rotation.y=-.54
 for(const d of [-.33,.33]){
  s.rod(chair,s.wood,teak,[d,0,.346],[d,.687,-.232],.041,.041,6)
  s.rod(chair,s.wood,teak,[d,0,-.38],[d,.589,.256],.041,.041,6)
  s.rod(chair,s.wood,teak,[d,.375,-.13],[d,.999,-.363],.031)
  s.box(chair,s.wood,teak,d,.635,0,.089,.062,.707,.011).x=.132
 }
 s.rod(chair,s.wood,teak,[-.37,.417,.297],[.37,.417,.297],.038)
 s.rod(chair,s.wood,teak,[-.37,.941,-.346],[.37,.941,-.346],.032)
 const canvas=group(chair,'Canvas seat / load');seatLoad(s,canvas,'chair')
 s.put(canvas,grid(16,9,(a,b)=>[(b-.5)*.626,.422+.517*a*a-.167*Math.sin(a*pi)-.05*Math.sin(pi*b)*Math.sin(a*pi),.303-.648*Math.sin(a*pi*.5)]),s.cloth,0x2e514e)
 s.shadow(chair,0,0,0,1.65,1.35)
 s.block('chair',2.711,.465,-3.919,.783,.93,.788)
 s.target('chair','Sling chair',[2.7,.688,-3.852],chair,.399,{x:2.733,y:1.079,z:-4.011,yaw:2.563,exitX:2.524,exitZ:-3.078})
}
function hammock(s:Studio){
 const g=group(s.root,'R09 • woven sling',-3.019,0,-.879)
 const sling=s.mover('hammockCloth',0,.533,0,g)
 seatLoad(s,sling,'hammock')
 const arc=(a:number,b:number):P=>{
  const x=2*a-1,z=2*b-1,r=Math.pow(Math.sin(pi*a),.54)
  return [x*1.694,.61*x*x+.151*z*z*r+.009*Math.sin(z*16*pi)*r,.475*z*r]
 }
 const shades=[0xd39a18,0xe7b435,0x6a263d,0xa13f30,0xc76f24,0xdcb035,0x842a36,0x521932]
 for(let j=0;j<16;j++)s.put(sling,grid(29,2,(a,b)=>arc(a,(j+b)/16)),s.cloth,shades[j<8?j:15-j])
 for(const side of [-1,1]){
  const anchor:P=[side<0?-2.177:2.244,1.683,side<0?.311:.755]
  const end:P=[side*1.694,1.143,0]
  for(let j=0;j<11;j++){
   const edge=arc(side<0?.012:.988,j/10);edge[1]+=.533
   s.rod(g,s.cloth,j%2?0xc2a458:0x906525,edge,anchor,.0037)
  }
  s.rod(g,s.cloth,ivory,end,anchor,.009)
  s.ring(g,s.steel,slate,...anchor,.031,.008).x=0
 }
 s.shadow(g,0,0,0,3.971,1.441)
 s.block('hammock',-3.019,.89,-.879,3.583,.996,.91)
 s.target('hammock','Hammock',[-3.019,.72,-.937],sling,.528,{x:-3.763,y:1.206,z:-.865,yaw:-1.94,exitX:-2.857,exitZ:-1.986})
 s.box(g,s.wood,teak,-1.37,.347,-.978,.527,.691,.451,.018)
 s.box(g,s.steel,slate,-1.38,.711,-.978,.201,.041,.102,.009)
 for(let i=0;i<7;i++)s.box(g,s.glaze,ivory,-1.454+i*.023,.736,-.963,.02,.009,.046)
 for(let i=0;i<3;i++)s.rod(g,s.glaze,ink,[-1.416+i*.047,.727,-1.009],[-1.416+i*.047,.753,-1.009],.01)
 s.block('bedside',-4.389,.347,-1.857,.527,.69,.451)
}
export function furniture(s:Studio){workstation(s);lounge(s);hammock(s)}
