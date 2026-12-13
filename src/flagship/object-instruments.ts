import {coffeePourActive,SECOND_POUR_END,BLOOM_END} from '../kitchen-coffee'
import * as T from 'three'
import {group,Studio} from './studio'

// In-world instruments report the existing simulation, never a made-up temperature,
// input signal amplitude, or coffee mass. Their labels are physical pixels: no DOM,
// external fonts, canvas allocations or texture uploads on idle frames.
const alphabet:Record<string,string>={
 A:'010101111101101',B:'110101110101110',C:'011100100100011',D:'110101101101110',E:'111100110100111',F:'111100110100100',G:'011100101101011',H:'101101111101101',I:'111010010010111',J:'001001001101010',K:'101101110101101',L:'100100100100111',M:'101111111101101',N:'101111111111101',O:'010101101101010',P:'110101110100100',Q:'010101101111011',R:'110101110101101',S:'011100010001110',T:'111010010010010',U:'101101101101111',V:'101101101101010',W:'101101111111101',X:'101101010101101',Y:'101101010010010',Z:'111001010100111',
}
function display(parent:T.Object3D,name:string,width:number,height:number,w:number,h:number){
 const pixels=new Uint8Array(w*h*4),map=new T.DataTexture(pixels,w,h)
 map.colorSpace=T.SRGBColorSpace;map.minFilter=map.magFilter=T.NearestFilter;map.needsUpdate=true
 const surface=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map,toneMapped:false}));surface.name=name;parent.add(surface)
 const rect=(x:number,y:number,dx:number,dy:number,hex:number)=>{
  for(let j=Math.max(0,y);j<Math.min(h,y+dy);j++)for(let i=Math.max(0,x);i<Math.min(w,x+dx);i++){
   const at=((h-1-j)*w+i)*4;pixels[at]=hex>>16;pixels[at+1]=hex>>8&255;pixels[at+2]=hex&255;pixels[at+3]=255
  }
 }
 const text=(label:string,x:number,y:number,ink:number,scale=1)=>{
  for(const ch of label){const g=alphabet[ch]
   if(g)for(let i=0;i<15;i++)if(g[i]==='1')rect(x+(i%3)*scale,y+Math.floor(i/3)*scale,scale,scale,ink)
   x+=4*scale
  }
 }
 return {surface,rect,text,clear:(color:number)=>rect(0,0,w,h,color),upload:()=>{map.needsUpdate=true}}
}

export function kettleInstruments(s:Studio,kettle:T.Group){
 const x=.008,y=.093,z=.111
 s.rod(kettle,s.silver,0xaf8954,[x,y,z-.013],[x,y,z+.006],.047,.047,38)
 s.rod(kettle,s.glaze,0xf5e4ae,[x,y,z+.006],[x,y,z+.008],.041,.041,38)
 for(let i=0;i<9;i++){
  const a=(-1.22+i*.305),r=.033,outer=.038
  s.rod(kettle,s.plain,i<6?0x3d5150:0xb34834,[x+Math.sin(a)*r,y+Math.cos(a)*r,z+.01],[x+Math.sin(a)*outer,y+Math.cos(a)*outer,z+.01],.0019,.0014,5)
 }
 const needle=group(kettle,'Boil dial / needle',x,y,z+.012)
 s.box(needle,s.plain,0x883b2b,0,.012,0,.0035,.043,.0024)
 s.rod(kettle,s.steel,0x4b4338,[x,y,z+.012],[x,y,z+.016],.0042,.0042,10)
 // White graduations and turquoise meniscus stay readable as the gooseneck tips.
 const sight=group(kettle,'Sight glass',-.065,.045,.084);sight.rotation.y=-.54
 s.box(sight,s.steel,0x62503a,0,.032,0,.026,.087,.011,.004)
 s.box(sight,s.glaze,0x273637,0,.032,.007,.015,.071,.004,.002)
 const water=group(sight,'Sight glass / water',0,0,.011)
 s.box(water,s.glaze,0x70dbcb,0,.032,0,.011,.064,.003)
 for(const h of [.006,.035,.064])s.box(sight,s.glaze,0xe7d9ae,.010,h,.009,.006,.0018,.004)
 s.updates.push((_dt,v)=>{
  // The recipe relinquishes the kettle at the start of its last pour, not at
  // the instant the water disappears from its glass. Follow the visible stream.
  const level=v.brew==='pouring'?.72*Math.max(0,(SECOND_POUR_END-v.brewProgress)/(SECOND_POUR_END-BLOOM_END)):
   v.kettle==='empty'?0:v.brew==='bloomed'?.72:v.brew==='blooming'?1-.28*Math.min(1,v.brewProgress/BLOOM_END):1
  water.visible=level>.001;water.scale.y=level
  const warm=v.kettle==='hot'?1:v.kettle==='heating'?v.kettleProgress:0
  needle.rotation.z=1.22-2.44*warm
 })
}

export function hobInstruments(s:Studio,p:T.Group,coil:T.Mesh<T.TorusGeometry,T.MeshStandardMaterial>){
 const panel=group(p,'Bakelite stove badge',-.026,.029,.201)
 s.box(panel,s.steel,0x343c3b,0,0,0,.184,.008,.061,.008)
 // IEC-style power and heat-wave glyphs are independently meaningful without color.
 s.ring(panel,s.glaze,0xb5b9aa,-.053,.004,0,.014,.0018,20)
 s.box(panel,s.glaze,0xe1e4c9,-.053,.007,-.010,.003,.002,.014)
 for(const x of [.027,.04,.053])s.line(panel,s.glaze,0xe4c995,[[x,.006,.011],[x-.002,.006,.007],[x+.002,.006,.002],[x,.006,-.003]],.0012,5,4)
 const lamp=(x:number,name:string,ink:number)=>{
  const lens=new T.Mesh(new T.CircleGeometry(.009,16),new T.MeshBasicMaterial({color:ink,toneMapped:false}))
  lens.name=name;lens.position.set(x,.007,.0005);lens.rotation.x=-Math.PI/2;panel.add(lens);return lens
 }
 const power=lamp(-.026,'Cooktop / power',0xe7eab6),hot=lamp(.071,'Hot surface / telltale',0xffa341)
 let warmth=0
 s.updates.push((dt,v)=>{
  warmth+=(Number(v.heating)-warmth)*(1-Math.exp(-dt*(v.heating?2.7:.25)))
  power.visible=v.heating;hot.visible=warmth>.10
  coil.visible=warmth>.15;coil.material.emissiveIntensity=warmth*1.9
 })
}

export function brewerReadout(s:Studio,filter:T.Group){
 const face=group(filter,'Scale / brew timer',0,.015,.129)
 face.rotation.x=-1.13;s.box(face,s.steel,0x383e3b,0,0,0,.209,.069,.02,.005)
 const lcd=display(face,'Scale / brew status',.183,.049,68,19);lcd.surface.position.z=.011
 let last=''
 s.updates.push((_dt,v)=>{
  const label=v.brew==='blooming'?'BLOOM':v.brew==='bloomed'?'POUR NOW':v.brew==='pouring'?(coffeePourActive(v)?'POUR':'DRAIN'):v.brew==='ready'?'READY':v.filtered?'SET':v.paper?'PAPER':'IDLE'
  const bars=Math.min(12,Math.floor(v.brewProgress*12)),key=label+bars
  if(last===key)return;last=key;lcd.clear(0x192b27);lcd.text(label,3,2,0xd0eab5,2)
  for(let i=0;i<12;i++)lcd.rect(3+i*5,15,4,2,i<bars?0xeab978:0x3a5148)
  lcd.upload()
 })
}

const pitches=['C4','C#4','D4','D#4','E4','F4','F#4','G4','G#4','A4','A#4','B4','C5']
export function musicReadout(s:Studio,hinge:T.Group){
 const lcd=display(hinge,'Studio / live monitor',.35,.197,112,62)
 lcd.surface.rotation.y=Math.PI;lcd.surface.position.set(0,.117,-.009)
 let prev=-1,age=0,previousLoop=false
 const dark=0x102124,mint=0x9edbc4,muted=0x446569,sand=0xf4bf7d
 s.updates.push((dt,v)=>{
  if(v.loop)age=previousLoop?age+dt:0;else age=0
  previousLoop=v.loop
  let notes=0
  if(v.instrument&&s.notes.size)for(let i=0;i<pitches.length;i++)if(s.notes.has(pitches[i]))notes|=1<<i
  const phase=v.loop?Math.floor(age/.39)%8:0
  const key=(((notes*8+phase)*2+Number(v.instrument))*2+Number(v.loop))*2+Number(v.headphones)
  if(prev===key)return;prev=key
  lcd.clear(dark);lcd.rect(0,0,112,12,0x294446);lcd.text('CANOPY STUDIO',4,3,0xdeecda)
  lcd.text(v.headphones?'PHONES':'ROOM',83,3,sand)
  lcd.text(v.loop?'LOOP':v.instrument?'KEYS':'REST',5,18,v.instrument?mint:0xbac6b8,2)
  // Transport and notes are independent. No playback is implied when stopped.
  for(let i=0;i<8;i++)lcd.rect(49+i*7,17,5,11,v.loop&&i===phase?sand:v.loop?0x53776e:0x344745)
  lcd.rect(5,34,102,1,muted)
  const drawn=['C4','D4','E4','F4','G4','A4','B4','C5']
  for(let i=0;i<8;i++)lcd.rect(6+13*i,41,11,16,notes&(1<<pitches.indexOf(drawn[i]))?0xffb972:v.instrument?0xbacdb8:0x617976)
  for(const [i,n] of [[0,1],[1,3],[3,6],[4,8],[5,10]])lcd.rect(15+i*13,40,6,10,notes&(1<<n)?0xe9974b:0x223234)
  lcd.upload()
 })
}
