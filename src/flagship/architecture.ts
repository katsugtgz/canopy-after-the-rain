import * as T from 'three'
import { group, grid, pi, tau, Studio } from './studio'

const iron=0x2b3031, zinc=0x788078, teak=0xb87743
export const roof=(x:number,z:number)=>x>=-7.45&&x<=5.45&&z>=-7.9&&z<=1.12?3.19-z*.065:null
const top=(z:number)=>3.12-z*.065
export function buildHouse(s:Studio){
 const deck=group(s.root,'R11 • ipê landing / 11 × 7'),under=group(s.root,'Lower drying porch'),flight=group(s.root,'R05 • sixteen rises')
 const metal=s.steel, wood=s.wood
 s.box(deck,wood,0x322521,-1,-.104,-3.5,11,.065,7)
 for(let j=0;j<40;j++){
  const z=-.0875-.175*j
  let x=-6.5
  const cut=[-2.14,.59,-3.63,-.77][j%4]
  for(const end of [cut,cut+3.73,4.5]){
   const len=end-x
   s.box(deck,s.wet,new T.Color(0x885132).multiplyScalar(.83+s.rand()*.36),x+len/2,-.036,z,len-.006,.072,.170,.004)
   x=end
  }
  for(const px of [-6.39,-5.11,-3.63,-2.14,-.77,.59,1.59,2.96,4.39]){
   s.rod(deck,metal,0x4f4740,[px,-.002,z-.045],[px,.0006,z-.045],.005,.005,6)
  }
 }
 for(const x of [-6.39,-5.11,-3.63,-2.14,-.77,.59,1.59,2.96,4.39])s.box(under,wood,0x493120,x,-.208,-3.5,.12,.19,7)
 for(const z of [-.08,-3.48,-6.92])s.box(under,metal,iron,-1,-.248,z,11.05,.29,.175,.006)
 s.box(deck,metal,0x343632,-1,-.115,0,11.07,.21,.056,.004)
 for(const x of [-6.38,-.77,4.38])for(const z of [-.12,-6.88,-3.51]){
  if(z===-3.51&&x===-.77)continue
  const t=top(z)-.063
  s.box(deck,metal,iron,x,t/2,z,.144,t,.144,.006)
  s.block('stanchion',x,t/2,z,.144,t,.144)
  s.box(under,metal,iron,x,-1.52,z,.156,2.51,.156,.007)
  s.box(under,metal,0x46423a,x,-2.515,z,.276,.026,.276)
  s.box(under,s.plain,0x857c6c,x,-2.75,z,.35,.45,.35,.022)
  s.block('pier',x,-1.45,z,.28,2.8,.28)
  for(const sign of [-1,1]){
   if(x+sign*.65<=4.4&&x+sign*.65>=-6.4){
    s.rod(under,metal,iron,[x,-1.04,z],[x+sign*.65,-.31,z],.056,.056,4)
    s.rod(deck,metal,zinc,[x+.043*sign,.08,z+.066],[x+.043*sign,.08,z+.078],.013,.013,6)
   }
  }
 }
 // Corrugation is visible as a real profile from both sides, not a normal-map silhouette.
 const roofFrame=group(s.root,'R08 • zinc parasol')
 const corrugation=(v:number)=>(Math.sin(v*96*tau)+.2*Math.sin(v*192*tau))*.013
 for(const layer of [0,1]){
  const sheet=grid(1,768,(a,b)=>{const z=1.12-a*9.02,v=layer?b:1-b;return [-7.45+v*12.9,top(z)+.028*layer+corrugation(v),z]})
  s.put(roofFrame,sheet,s.matte,layer?0x993f32:0xe6ddbd)
 }
 for(const x of [-7.4,-6.38,-4.55,-2.69,-.77,1.18,3.01,4.38,5.4]){
  s.box(roofFrame,metal,iron,x,top(-3.39)-.124,-3.39,.098,.183,9.04,.005).x=.06491
 }
 for(const z of [-7.85,-6.89,-5.54,-4.2,-2.83,-1.47,-.12,1.08]){
  s.box(roofFrame,metal,iron,-1,top(z)-.065,z,12.91,.083,.065,.004)
 }
 for(const x of [-6.38,-.77,4.38])s.box(roofFrame,metal,iron,x,top(-3.43)-.205,-3.43,.148,.16,7.17,.005).x=.06491
 for(const x of [-7.435,5.435])s.box(roofFrame,metal,0x4a3a33,x,top(-3.39),-3.39,.043,.125,9.08).x=.06491
 for(const z of [-7.9,1.12])s.box(roofFrame,metal,iron,-1,top(z)-.017,z,12.95,.093,.051,.005)
 s.rod(roofFrame,metal,0x414340,[-7.45,top(1.12)-.092,1.136],[5.45,top(1.12)-.092,1.136],.048)
 s.line(under,metal,iron,[[-6.48,top(1.12)-.09,1.136],[-6.48,2.79,1],[-6.48,2.65,.08],[-6.48,.3,.08],[-6.48,-2.35,.08],[-6.7,-2.55,.12]],.038)
 // Open risers; a continuous feet-only ramp follows the tread centerline.
 for(const x of [-.66,.66]){
  s.box(flight,metal,iron,x,-1.52,2.24,.069,.205,5.34,.009).x=.5586
  s.rod(flight,metal,iron,[x,1.013,-.04],[x,-1.81,4.52],.026)
  for(const t of [.02,.344,.67,1])s.rod(flight,metal,iron,[x,-2.8*t-.09,4.48*t],[x,1-2.8*t,4.48*t],.018)
  for(let i=0;i<16;i++)s.block('stair-side',x,.39-(i+.5)*.175,.28*i+.14,.061,1.37,.282)
 }
 for(let i=0;i<16;i++){
  const z=i*.28+.14,y=-.175*(i+1)
  s.box(flight,s.wet,0x8b5e42,0,y-.027,z,1.272,.054,.302,.006)
  s.box(flight,metal,0x696658,0,y-.012,z+.137,1.273,.024,.029,.003)
  for(const x of [-.582,.582]){
   s.box(flight,metal,iron,x,y-.076,z,.144,.048,.196)
   for(const off of [-.078,.078])s.rod(flight,metal,zinc,[x,y-.002,z+off],[x,y+.001,z+off],.009,.009,6)
  }
 }
 const rail=(x:number,z:number,X:number,Z:number)=>{
  s.rod(deck,metal,iron,[x,1.01,z],[X,1.01,Z],.021)
  s.rod(deck,metal,0x525954,[x,.50,z],[X,.50,Z],.005)
  const n=Math.ceil(Math.hypot(X-x,Z-z)/1.48)
  for(let i=0;i<=n;i++){
   const a=x+(X-x)*i/n,b=z+(Z-z)*i/n
   s.rod(deck,metal,iron,[a,0,b],[a,1.016,b],.015)
   s.box(deck,metal,iron,a,.015,b,.075,.03,.075)
  }
  s.block('rail',(x+X)*.5,.51,(z+Z)*.5,Math.abs(x-X)+.043,1.02,Math.abs(z-Z)+.043)
 }
 rail(-5.23,-.065,-.66,-.065);rail(.66,-.065,4.42,-.065);rail(4.42,-.065,4.42,-5.28)
 s.target('rail','Look into the valley',[4.4,1.01,-2.77],deck,.39)
 s.box(under,wood,0x715542,-1,-2.88,-3.5,11,.16,7)
 for(let i=0;i<35;i++)s.box(under,wood,0x916c4b,-1,-2.822,-.1-.2*i,11,.045,.193)
 for(let i=0;i<36;i++){
  const x=-6.25+i*.205
  s.box(under,wood,i%2===0?0x976844:0x755238,x,-1.54,-6.82,.122,2.52,.052,.005)
 }
 s.block('screen',-2.67,-1.53,-6.82,7.34,2.56,.085)
 for(let i=0;i<15;i++)s.box(under,wood,teak,-6.31,-1.54,-6.7+.22*i,.067,2.47,.145)
 s.block('screen',-6.31,-1.57,-5.17,.07,2.45,3.25)
 for(const x of [-5.6,-3.8])s.box(under,metal,iron,x,-2.57,-5.58,.13,.46,.45,.01)
 for(let i=0;i<4;i++)s.box(under,wood,0xa47948,-4.7,-2.35,-5.77+.137*i,2.22,.06,.129,.006)
 s.block('bench',-4.7,-2.56,-5.56,2.23,.52,.56)
 for(const x of [.3,1.36]){
  s.box(under,wood,0x90653c,x,-2.46,-5.86,.94,.68,.72,.02)
  s.box(under,metal,0x365146,x,-2.1,-5.86,.969,.057,.75,.009)
  for(const dx of [-.31,.31])s.box(under,metal,iron,x+dx,-2.45,-5.488,.039,.66,.022,.004)
  s.box(under,metal,zinc,x,-2.33,-5.48,.195,.047,.04,.009);s.block('chest',x,-2.44,-5.86,.98,.74,.75)
 }
 s.shadow(under,-4.68,-2.798,-5.6,3.7,1.64)
 joinery(s);electric(s)
}
function joinery(s:Studio){
 const wall=group(s.root,'R03 • ribbon glazing'),bay=group(s.root,'Sleeping nook / pocket screen')
 const boarding=(g:T.Group,x:number,z:number,len:number,y:number,h:number,turn=false,shade=0xb58455)=>{
  const n=Math.ceil(len/.246),w=len/n
  for(let i=0;i<n;i++){
   const d=(i+.5)*w-len/2
   s.box(g,s.wood,new T.Color(shade).multiplyScalar(.87+.27*s.rand()),x+(turn?0:d),y,z+(turn?d:0),turn?.07:w-.003,h,turn?w-.003:.07,.003)
  }
 }
 boarding(wall,-1,-6.93,10.96,.539,1.078)
 boarding(wall,-1,-6.93,10.96,2.208,.45)
 s.block('back',-1,1.4,-6.93,11,2.8,.11)
 for(const z of [-6.90]){
  for(const y of [1.057,1.12,1.947,2.427,3.19])s.box(wall,s.steel,iron,-1,y,z,10.96,.065,.124,.003)
  s.box(wall,s.glass,0x9daeb7,-1,1.54,z,10.9,.801,.009)
  for(let i=0;i<=11;i++){
   const x=-6.4+i*.985
   s.box(wall,s.steel,iron,x,1.54,z,.048,.846,.081,.004)
   if(i%2===1)s.box(wall,s.steel,0x706752,x,1.204,z+.053,.031,.121,.042,.009)
   if(i%3===0)s.box(wall,s.steel,iron,x,2.811,z,.057,.718,.074)
  }
 }
 for(const y of [1.081,1.944,2.427])s.box(wall,s.steel,iron,4.408,y,-6.12,.087,.058,1.7)
 boarding(wall,4.4,-6.12,1.7,.54,1.08,true);boarding(wall,4.4,-6.12,1.7,2.198,.43,true)
 s.box(wall,s.glass,0x859d95,4.405,1.53,-6.12,.017,.83,1.7)
 for(const z of [-6.14,-5.3])s.box(wall,s.steel,iron,4.4,1.551,z,.066,.85,.066)
 s.block('return',4.4,1.29,-6.12,.095,2.6,1.7)
 boarding(bay,-6.421,-3.5,6.98,1.305,2.61,true)
 s.block('west',-6.425,1.325,-3.5,.098,2.65,7)
 boarding(bay,-5.86,-.072,1.24,1.36,2.72,false,0xd5ae7d)
 boarding(bay,-5.245,-1.78,3.48,1.36,2.72,true,0xca9a64)
 s.block('endcap',-5.86,1.35,-.072,1.27,2.7,.114)
 s.block('endcap',-5.245,1.35,-1.78,.093,2.7,3.48)
 boarding(bay,-3.26,-5.23,3.48,1.28,2.56,true);s.block('partition',-3.26,1.28,-5.23,.089,2.56,3.48)
 for(const [x,w] of [[-5.90,1.12],[-3.735,.98]]){
  boarding(bay,x,-3.5,w,1.256,2.512)
  s.block('fix',x,1.24,-3.5,w,2.48,.072)
 }
 s.box(bay,s.steel,iron,-4.83,2.418,-3.456,3.23,.166,.122,.002)
 const slide=s.mover('door',-4.78,0,-3.497);slide.userData.slideX=1.06
 s.box(slide,s.glass,0x4b4841,0,1.19,0,1.102,2.307,.018)
 for(const x of [-.532,.532])s.box(slide,s.wood,teak,x,1.183,.009,.055,2.35,.067,.009)
 for(const y of [.046,2.315])s.box(slide,s.wood,teak,0,y,0,1.106,.081,.063,.004)
 for(const side of [-1,1]){
  s.rod(slide,s.steel,0xb6a27b,[-.448,.844,.075*side],[-.448,1.22,.075*side],.014)
  for(const y of [.85,1.214])s.rod(slide,s.steel,0xa39374,[-.448,y,0],[-.448,y,.075*side],.011)
 }
 s.block('door',-4.78,1.18,-3.497,1.102,2.36,.073)
 s.target('door','Pocket door',[-5.228,1.08,-3.422],slide,.45)
 const doorTarget=s.targets[s.targets.length-1]
 s.updates.push(()=>{doorTarget.position.set(-.448,1.08,.075);slide.localToWorld(doorTarget.position)})
 s.box(bay,s.wood,0x714627,-3.768,1.125,-3.398,.789,.047,.19,.006)
 s.ball(bay,s.wood,0xc77a43,[-3.73,1.655,-3.439],[.267,.17,.035],28)
 for(const t of [-1,0,1])s.ball(bay,s.plain,0x356652,[-3.73+.075*t,1.656,-3.402],[.03,.088,.006]).z=-.46*t
 s.box(bay,s.wood,0x8b644a,-5.625,.221,-5.324,1.21,.417,2.2,.023)
 s.box(bay,s.cloth,0xddbc81,-5.62,.50,-5.32,1.21,.189,2.2,.07)
 s.box(bay,s.cloth,0xe0d7bf,-5.57,.649,-6.03,.768,.157,.377,.076).y=.143
 s.box(bay,s.cloth,0x4f746e,-5.634,.613,-4.75,1.182,.075,.583,.03)
 s.block('nook',-5.63,.312,-5.32,1.22,.624,2.2)
 s.rod(bay,s.steel,iron,[-3.325,1.71,-5.78],[-3.325,1.71,-5.12],.016)
 s.put(bay,grid(10,9,(a,b)=>[-3.338-.014*Math.cos(b*6*pi)-a*.04,1.72-.727*a,-5.703+b*.47]),s.cloth,0xebd5ae)
}
function electric(s:Studio){
 const g=group(s.root,'Pendant • practicals and switches')
 const fan=s.mover('fanBlades',-.615,2.613,-2.07)
 s.rod(g,s.steel,iron,[-.615,2.62,-2.07],[-.615,3.25,-2.07],.023)
 s.rod(g,s.steel,0x625642,[-.615,2.557,-2.07],[-.615,2.702,-2.07],.103,.145,22)
 for(let i=0;i<4;i++){
  const a=i*pi*.5
  s.box(fan,s.wood,0xa9784c,.38*Math.cos(a),0,-.38*Math.sin(a),.58,.023,.139,.011).set(.09,a,0,'YXZ')
 }
 s.target('fan','Ceiling fan',[-.615,2.615,-2.07],fan,.41)
 for(const inside of [true,false]){
  const x=inside?.59:2.48,z=inside?-5.19:-2.16,y=inside?2.522:2.436
  s.rod(g,s.steel,iron,[x,y,z],[x,top(z),z],.009)
  s.rod(g,s.steel,iron,[x,y-.02,z],[x,y+.07,z],.044)
  // Flared bronze ribs throw a penumbra around the opal instead of a naked bulb.
  for(const r of [.158,.215]){
   s.ring(g,s.steel,0xaa7542,x,y-(r-.068),z,r,.006,20)
  }
  for(let i=0;i<12;i++){
   const angle=i*tau/12,a=Math.cos(angle),b=Math.sin(angle)
   s.rod(g,s.steel,0x966844,[x+.031*a,y+.032,z+.031*b],[x+.215*a,y-.147,z+.215*b],.004,.006,5)
  }
  const opal=matLamp(inside)
  const bulb=new T.Mesh(new T.SphereGeometry(.119,26,14),opal);bulb.position.set(x,y-.12,z);g.add(bulb)
  const lamp=new T.PointLight(inside?0xffcf98:0xffbf7d,0,6.9,2)
  lamp.position.set(x,y-.246,z);lamp.userData.onIntensity=inside?6.9:5.3;g.add(lamp)
  s.art[inside?'insideLamp':'deckLamp']=lamp
  s.updates.push(()=>{opal.emissiveIntensity=.02+lamp.intensity*.49})
  const X=inside?-3.268:-.727,Z=inside?-3.485:-.049
  s.box(g,s.glaze,0xc8bfae,X,1.29,Z,.092,.139,.043,.009)
  const rocker=group(g,inside?'Kitchen rocker':'Deck rocker',X,1.29,Z+.031)
  s.box(rocker,s.steel,0x454039,0,0,0,.049,.067,.016,.004)
  s.box(rocker,s.steel,0xe5bf73,0,.019,.0085,.023,.003,.002)
  for(const sign of [-1,1])s.rod(g,s.steel,zinc,[X,1.29+sign*.053,Z+.019],[X,1.29+sign*.053,Z+.023],.004,.004,6)
  s.updates.push((dt,state)=>{
   const light=inside?state.insideLight:state.deckLight
   rocker.rotation.x+=((light?-.19:.19)-rocker.rotation.x)*(1-Math.exp(-dt*32))
  })
  s.target(inside?'insideLight':'deckLight',inside?'Kitchen lamp':'Deck lamp',[X,1.29,Z+.041],bulb,.23)
 }
}
function matLamp(inside:boolean){return new T.MeshStandardMaterial({roughness:.45,color:inside?0xded6b9:0xdfac77,emissive:0xffcb92})}
