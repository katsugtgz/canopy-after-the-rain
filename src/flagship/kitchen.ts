import * as T from 'three'
import {group,pi,tau,Studio,mat} from './studio'
const ink=0x232826,stainless=0xc7c8c3,china=0xf0e5c9,walnut=0x996233
function wisps(s:Studio,parent:T.Object3D){
 const material=new T.MeshBasicMaterial({color:0xdce7e9,transparent:true,opacity:.08,depthWrite:false,side:T.DoubleSide})
 for(let i=0;i<4;i++){
  const phase=i*.25,w=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(0,0,0),new T.Vector3(.008,.051,.018),new T.Vector3(-.019,.105,.033),new T.Vector3(.006,.162,-.016)]),12,.005,4),material.clone())
  parent.add(w)
  s.updates.push((_dt,_state,t)=>{const h=(phase+t*.59)%1;w.position.set(Math.cos(i*2)*.026,.15*h,-.013*i);w.rotation.y=i+t*.78;w.material.opacity=.12*Math.sin(h*pi);w.scale.setScalar(.53+h)})
 }
 material.dispose()
}
function cold(s:Studio){
 const x=-2.549,z=-6.518,g=group(s.root,'R02 • brushed nickel icebox',x,0,z),steel=s.silver
 for(const side of [-1,1]){
  s.box(g,steel,stainless,side*.387,.947,0,.062,1.77,.731,.015)
  s.box(g,s.glaze,china,side*.348,1.147,-.004,.029,1.219,.694,.008)
  s.rod(g,s.steel,ink,[side*.31,.002,.26],[side*.31,.081,.26],.031)
  s.rod(g,s.steel,ink,[side*.31,.002,-.26],[side*.31,.081,-.26],.031)
 }
 s.shadow(g,0,0,0,1.55,1.13);s.box(g,steel,0xb5bcbf,0,.328,0,.78,.54,.72,.024)
 s.box(g,s.glaze,0xdfeaf3,0,1.155,-.326,.732,1.251,.046,.018)
 s.box(g,steel,stainless,0,1.811,0,.806,.087,.744,.026)
 s.box(g,steel,0xc1c6c5,0,.322,.379,.814,.503,.084,.024)
 s.box(g,s.steel,ink,0,.542,.418,.73,.013,.032,.006)
 for(const y of [.61,.938,1.24,1.495]){
  s.box(g,s.glass,0xaddbec,0,y,-.012,.693,.019,.635)
  s.box(g,s.glaze,0xc5dcdb,0,y,.295,.694,.022,.024,.006)
 }
 for(let i=0;i<3;i++){
  const bx=-.219+i*.119
  s.pot(g,s.glaze,[0x987833,0x4b7f58,0x609188][i],bx,.621,.095,[[0,0],[.042,.003],[.043,.165],[.018,.197],[.019,.235],[0,.235]])
  s.rod(g,s.glaze,0xd8c68f,[bx,.669,.095],[bx,.751,.095],.044)
  s.rod(g,s.steel,0x935e43,[bx,.853,.095],[bx,.871,.095],.021)
 }
 s.box(g,s.plain,china,.206,1.059,.091,.142,.22,.13,.006)
 s.box(g,s.glaze,0x5183a7,.206,1.071,.091,.145,.108,.133,.004)
 s.rod(g,s.glaze,0x6395bc,[.206,1.163,.091],[.206,1.187,.091],.021)
 s.box(g,s.plain,0xa99666,-.021,1.277,.17,.353,.048,.17,.018)
 const pick=group(g,'Nest / one egg',.106,1.323,.211)
 for(let i=0;i<4;i++)for(let j=0;j<2;j++){
  if(!j&&i===3)continue
  s.ball(g,s.plain,(i+j)%2?0xddae7c:0xf1dfbe,[-.131+i*.079,1.323,.211-j*.072],[.029,.041,.029],14)
 }
 s.ball(pick,s.plain,0xf5e3c5,[0,0,0],[.03,.041,.03],16)
 s.updates.push((_dt,s)=>{pick.visible=s.hand!=='egg'&&s.egg==='none'})
 s.target('egg','Egg tray',[x+.039,1.327,z+.265],pick,.193)
 const seal=mat(.53,0,{emissive:0x97d9ff,emissiveIntensity:0})
 for(const dx of [-.337,.337])s.box(g,seal,china,dx,1.164,.32,.01,1.116,.021)
 s.box(g,seal,china,0,1.757,.12,.371,.009,.082)
 const light=new T.PointLight(0xb9e7ff,0,3.95,2)
 light.position.set(.075,1.569,.376);light.userData.onIntensity=1.68;s.art.fridgeLight=light;g.add(light)
 s.updates.push(()=>{seal.emissiveIntensity=light.intensity*1.47})
 const door=s.mover('fridgeDoor',-.399,.596,.402,g);door.userData.swingY=-1.79
 s.box(door,s.steel,ink,.399,.622,-.039,.784,1.225,.048,.011)
 s.box(door,steel,stainless,.399,.622,.005,.809,1.25,.082,.027)
 s.rod(door,s.steel,0x818a89,[.743,.191,.105],[.743,.904,.105],.019,.019,16)
 for(const y of [.201,.895])s.rod(door,s.steel,0x858c91,[.743,y,.036],[.743,y,.104],.015)
 for(const y of [.11,.45,.801]){
  s.box(door,s.glaze,0xeff3e8,.394,y,-.098,.571,.024,.097,.005)
  s.box(door,s.glass,0x93bec2,.394,y+.054,-.14,.568,.108,.018,.005)
 }
 s.block('fridge',x,.93,z,.84,1.86,.766)
 s.block('fridgeDoor',x,1.21,z+.437,.809,1.25,.073)
 s.target('fridge','Refrigerator',[x+.326,1.196,z+.508],door,.38)
 // Track the hinge so an open door is addressed at its moving handgrip, not at an empty shelf.
 const target=s.targets[s.targets.length-1]
 s.updates.push(()=>{target.position.set(.743,.6,.105);door.localToWorld(target.position)})
}
function hob(s:Studio,g:T.Group) {
 const x=-1.324,z=-6.34,p=group(g,'R07 • omelette',x,.916,z)
 s.box(p,s.glaze,0x1f272c,0,.009,0,.86,.029,.53,.012)
 for(const px of [-.135,.186])s.ring(p,s.steel,0x827765,px,.025,-.029,.144,.002)
 const hot=new T.Mesh(new T.TorusGeometry(.126,.006,8,40),new T.MeshStandardMaterial({color:0xff450e,emissive:0xf85214,emissiveIntensity:2}))
 hot.rotation.x=pi*.5;hot.position.set(-.135,.032,-.029);p.add(hot);s.updates.push((_dt,s)=>{hot.visible=s.heating})
 for(let i=0;i<3;i++){
  const k=.133+i*.082
  s.rod(p,s.silver,stainless,[k,.023,.206],[k,.054,.206],.027)
  s.box(p,s.steel,ink,k,.056,.214,.004,.003,.015)
 }
 s.target('stove','Cooktop',[x+.214,1.004,z+.212],p,.167)
 const pan=group(p,'Forged sauté pan',-.135,.036,-.029)
 s.pot(pan,s.glaze,0x2e2c2a,0,0,0,[[0,0],[.105,.001],[.128,.008],[.14,.023],[.152,.068],[.151,.074],[.146,.074],[.131,.027],[.119,.014],[0,.012]],48)
 s.ring(pan,s.silver,0xd1d6d3,0,.074,0,.15,.0036,48)
 s.rod(pan,s.silver,0xa49d92,[-.068,.046,.116],[-.11,.05,.181],.018,.014)
 s.rod(pan,s.plain,ink,[-.102,.048,.169],[-.207,.064,.331],.021,.017,18)
 for(const dx of [-.014,.014])s.ball(pan,s.silver,stainless,[-.065+dx,.049,.115+dx*.54],[.0052,.0052,.0052],10)
 s.target('pan','Pan',[x-.135,1.004,z-.029],pan,.203)
 const egg=new T.Mesh(new T.LatheGeometry([[0,.014],[.126,.015],[.133,.026],[.132,.032],[.128,.029],[.116,.027],[.095,.0275],[.052,.0267],[0,.027]].map(([r,h])=>new T.Vector2(r,h)),52),new T.MeshStandardMaterial({roughness:.2,color:0xf7c245,side:T.DoubleSide}))
 const attr=egg.geometry.getAttribute('position')
 for(let i=0;i<attr.count;i++){
  const X=attr.getX(i),Z=attr.getZ(i)
  attr.setY(i,attr.getY(i)+.0013*Math.sin(49*X+118*Z)*Math.cos(Z*61))
 }
 egg.geometry.computeVertexNormals();pan.add(egg);egg.visible=false;s.art.eggLiquid=egg
 for(let i=0;i<37;i++){
  const a=s.rand()*tau,r=.051+s.rand()*.077,k=.001+s.rand()*.004
  s.ball(egg,s.glaze,0xffdd83,[r*Math.cos(a),.027,r*Math.sin(a)],[k,.65*k,k],7)
 }
 const plume=s.mover('steam',0,.041,0,pan);wisps(s,plume)
 s.pot(g,s.glaze,china,-.576,.917,-6.38,[[0,0],[.086,0],[.149,.027],[.147,.034],[.084,.012],[0,.01]],36)
 const meal=s.mover('platedEgg',-.576,.934,-6.38)
 for(let i=0;i<15;i++)s.ball(meal,s.glaze,i%4?0xffcc57:0xe5a039,[.065*Math.cos(i*2),.014,.042*Math.sin(i*2)],[.046,.018,.049],10)
 s.shadow(g,-.576,.917,-6.38,.41,.41);s.target('plate','Egg plate',[-.576,.991,-6.38],meal,.161)
}
function brew(s:Studio,g:T.Group){
 const x=1.377,y=.917,z=-6.305,p=group(g,'R03 • slow coffee',x,y,z)
 s.rod(p,s.steel,ink,[0,0,0],[0,.022,0],.117)
 const kettle=s.mover('kettle',0,.024,0,p)
 s.pot(kettle,s.silver,0xd3bf96,0,0,0,[[0,0],[.087,0],[.103,.024],[.112,.085],[.105,.139],[.076,.188],[.063,.19],[.061,.181],[.099,.132],[.097,.023],[0,.013]])
 s.rod(kettle,s.steel,ink,[0,.187,0],[0,.201,0],.066,.069)
 s.ball(kettle,s.wood,walnut,[0,.208,0],[.021,.022,.021])
 s.line(kettle,s.plain,ink,[[-.083,.043,0],[-.167,.042,0],[-.166,.168,0],[-.093,.16,0]],.014)
 s.line(kettle,s.silver,stainless,[[.096,.041,0],[.162,.063,0],[.181,.142,0],[.201,.177,0],[.223,.176,0]],.01,22)
 s.target('kettle','Gooseneck',[x,y+.144,z],kettle,.156)
 const vapour=s.mover('kettleSteam',.22,.17,0,kettle);wisps(s,vapour)
 const filter=group(p,'Cone and scale',.477,0,0)
 s.box(filter,s.steel,ink,0,.014,0,.284,.024,.214,.009)
 s.pot(filter,s.glass,0xa5cdc2,0,.027,0,[[0,0],[.082,.002],[.091,.023],[.079,.087],[.044,.142],[.054,.167],[.051,.171],[.041,.145],[.072,.087],[.085,.024],[.078,.009],[0,.008]],37)
 s.line(filter,s.steel,ink,[[.057,.112,0],[.125,.115,0],[.124,.048,0],[.084,.041,0]],.009)
 const liquid=s.mover('coffeeCarafe',0,.037,0,filter)
 s.pot(liquid,s.glaze,0x5d2813,0,0,0,[[0,0],[.073,.001],[.08,.024],[.074,.083],[.064,.099],[0,.099]])
 s.pot(filter,s.glaze,0xe9d4a6,0,.194,0,[[.017,0],[.081,.092],[.083,.097],[.078,.097],[.012,.008],[.017,0]],32)
 s.ring(filter,s.wood,walnut,0,.204,0,.057,.009)
 const grounds=group(filter,'Filter paper')
 s.pot(grounds,s.plain,china,0,0,0,[[.012,0],[.083,.106],[.08,.107],[.01,.008]])
 s.rod(grounds,s.matte,0x603218,[0,.041,0],[0,.067,0],.035,.052)
 grounds.position.y=.208
 s.target('filter','Grounds',[x+.477,y+.283,z],filter,.114)
 s.target('brewer','Brewer',[x+.477,y+.103,z+.041],liquid,.10)
 const stream=s.mover('coffeeStream',.477,.264,0,p)
 s.rod(stream,s.drop,0xd6f1f2,[0,0,0],[0,1,0],.004,.006)
 const drip=group(filter,'Drip');s.rod(drip,s.glaze,0x46210d,[0,.193,0],[0,.163,0],.0027)
 s.updates.push((dt,state,t)=>{
  drip.visible=state.brew==='pouring';grounds.visible=state.filtered||state.brew==='pouring'
  const k=state.brew==='pouring'?1:0, u=1-Math.exp(-dt*7)
  kettle.rotation.z+=(-.61*k-kettle.rotation.z)*u
  kettle.position.y+=(.024+k*.407-kettle.position.y)*u
  const a=kettle.rotation.z,lipX=.223*Math.cos(a)-.176*Math.sin(a),lipY=kettle.position.y+.223*Math.sin(a)+.176*Math.cos(a)
  kettle.position.x+=(k*(.477-lipX)-kettle.position.x)*u
  stream.visible=k>0&&Math.abs(kettle.position.x+lipX-.477)<.014
  stream.scale.y=Math.max(.01,lipY-.266);stream.position.x=kettle.position.x+lipX+.0015*Math.sin(5*t)
 })
 const mug=s.mover('mug',2.255,.917,-6.292)
 mug.userData.deskPosition=new T.Vector3(1.72,.77,-1.48)
 s.pot(mug,s.glaze,0x69a8a4,0,0,0,[[0,0],[.04,.002],[.046,.011],[.05,.111],[.048,.116],[.044,.116],[.038,.014],[0,.012]],34)
 s.ring(mug,s.glaze,china,0,.115,0,.047,.0026)
 s.line(mug,s.glaze,0x71aca9,[[.043,.02,0],[.078,.023,0],[.079,.084,0],[.045,.093,0]],.008)
 const surface=s.mover('mugLiquid',0,.096,0,mug);s.rod(surface,s.glaze,0x552514,[0,0,0],[0,.002,0],.042)
 s.target('mug','Mug',[2.255,.979,-6.292],mug,.134)
}
export function kitchen(s:Studio){
 cold(s)
 const g=group(s.root,'Ribbon galley')
 s.box(g,s.wood,walnut,1.073,.347,-6.509,6.225,.69,.683)
 for(let i=0;i<12;i++){
  const x=-1.784+.518*i
  s.box(g,s.wood,i%3===0?0xb7773e:0xc08d57,x,.44,-6.149,.513,.798,.039,.005)
  s.box(g,s.steel,ink,x,.762,-6.116,.178,.026,.034,.004)
 }
 s.block('cabinet',1.073,.445,-6.5,6.23,.89,.812)
 for(const [x,w] of [[-1.077,1.966],[2.44,3.545]])s.box(g,s.steel,0x464748,x,.882,-6.49,w,.067,.8,.008)
 for(const z of [-6.145,-6.771])s.box(g,s.steel,0x434949,.294,.882,z,.79,.067,z< -6.5?.24:.11,.004)
 for(const x of [-.076,.656])s.box(g,s.silver,stainless,x,.801,-6.42,.024,.219,.455)
 for(const z of [-6.204,-6.639])s.box(g,s.silver,stainless,.291,.801,z,.747,.222,.03)
 s.box(g,s.silver,stainless,.292,.715,-6.423,.743,.009,.442)
 s.rod(g,s.steel,ink,[.25,.718,-6.42],[.25,.726,-6.42],.048)
 s.line(g,s.silver,stainless,[[.31,.91,-6.742],[.31,1.215,-6.742],[.31,1.29,-6.653],[.31,1.29,-6.506],[.31,1.18,-6.477]],.017,22,12)
 s.rod(g,s.silver,stainless,[.313,.964,-6.74],[.416,1.007,-6.71],.012)
 s.target('tap','Kitchen tap',[.31,1.163,-6.477],g,.214)
 for(let i=0;i<7;i++)s.line(g,s.silver,stainless,[[.71,.919,-6.609-.0+i*.059],[.773,1.029,-6.609+i*.059],[.95,1.029,-6.609+i*.059],[1.016,.921,-6.609+i*.059]],.005,7)
 for(let i=0;i<4;i++)s.rod(g,s.glaze,china,[.863,.994,-6.549+i*.059],[.863,.994,-6.539+i*.059],.099,.099,24)
 s.box(g,s.wood,0xe1bd89,3.2,.927,-6.405,.561,.025,.36,.012).y=.114
 s.rod(g,s.wood,0xb47947,[3.087,.971,-6.34],[3.37,.97,-6.397],.01)
 s.ball(g,s.wood,0xb58149,[3.358,.969,-6.397],[.06,.012,.039])
 for(const [x,z,h,c] of [[2.19,-6.692,.15,0x734632],[2.92,-6.747,.254,0x457248],[3.098,-6.689,.183,0xa9834d],[3.69,-6.557,.217,0x4e6442]]){
  s.rod(g,s.glaze,c,[x,.917,z],[x,.917+h,z],.052)
  s.rod(g,s.wood,walnut,[x,.917+h,z],[x,.936+h,z],.055)
  s.rod(g,s.glaze,china,[x,.96,z],[x,.995,z],.053)
 }
 for(let i=0;i<3;i++)s.box(g,s.cloth,i%2?0xb09363:china,3.774,.936+.035*i,-6.294,.325,.041,.27,.016)
 hob(s,g);brew(s,g);s.shadow(g,1.01,0,-6.28,7.9,1.26)
}
