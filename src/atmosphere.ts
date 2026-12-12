import * as T from 'three'
import { clockWrap, sampleLight, seedNoise, stormPulse, transitionWeather, weatherAt, windAt } from './weather/model'
import type { Atmosphere,AtmosFrame,World } from './contracts'
export { dayPresets,clockWrap,sampleLight,weatherAt } from './weather/model'
const vertex='varying vec3 vDir; void main(){vDir=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);p.z=p.w*.99999;gl_Position=p;}'
const fragment=`
 varying vec3 vDir; uniform vec3 topC, horizonC, sunDir; uniform float cloud,clock,day,gold,flash;
 float H(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+1.),f.x),f.y);}
 void main(){vec3 d=normalize(vDir);float h=max(d.y,0.);vec3 c=mix(horizonC,topC,pow(h,.46));vec2 p=d.xz/(.13+h)*1.9+vec2(clock*.002,clock*.0004);
 float field=n(p)*.55+n(p*2.1+3.1)*.30+n(p*4.3+6.2)*.15;
 float cover=smoothstep(.79-cloud*.55,.88-cloud*.47,field)*smoothstep(-.01,.16,d.y);
 float toward=max(0.,dot(d,normalize(sunDir)));vec3 haze=vec3(1.,.50,.22)*gold*pow(toward,9.)*.65;
 c+=haze;vec3 cloudTint=mix(vec3(.035,.049,.08),vec3(.53,.60,.67)+vec3(.34,.20,.06)*pow(toward,3.),day);
 c=mix(c,cloudTint,cover*(.43+.53*cloud));c+=vec3(1.,.82,.56)*smoothstep(.99945,.99997,toward)*day*(1.-cover);
 c+=vec3(.42,.55,.8)*flash*cover;gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`
const col=(value:number)=>new T.Color(value)
export function createAtmosphere(scene:T.Scene,world:World,seed:number):Atmosphere{
 const group=new T.Group();group.name='Canopy • sky, shelter-aware rain, eave drips';scene.add(group)
 const origFog=scene.fog, origBg=scene.background,fog=new T.FogExp2(0x697784,.005);scene.fog=fog
 const bg=new T.Color(0x596e83);scene.background=bg
 const hemi=new T.HemisphereLight(0xa0c3f2,0x4b4631,1.1),sun=new T.DirectionalLight(0xffdaa9,2.75);sun.name='Valley daylight';sun.target.position.set(0,0,0)
 sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-17,right:17,top:15,bottom:-15,near:.3,far:81});sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.025;sun.shadow.bias=-.00032
 group.add(hemi,sun,sun.target)
 const uniforms={topC:{value:col(0x456ca3)},horizonC:{value:col(0xc5cdd5)},sunDir:{value:new T.Vector3()},cloud:{value:.4},clock:{value:0},day:{value:0},gold:{value:0},flash:{value:0}}
 const sm=new T.ShaderMaterial({uniforms,side:T.BackSide,depthWrite:false,vertexShader:vertex,fragmentShader:fragment})
 const sky=new T.Mesh(new T.SphereGeometry(1,32,16),sm);sky.scale.setScalar(280);sky.frustumCulled=false;sky.renderOrder=-10000;group.add(sky)
 const darkTop=col(0x142138),blueTop=col(0x2e5d93),dayTop=col(0x80a9c6),darkH=col(0x29354b),blueH=col(0x6e8ba9),dayH=col(0xcecfc1),goldH=col(0xe4ac7e),stormC=col(0x7b8894),sunWarm=col(0xffb36d),sunNoon=col(0xfff1d5),moon=col(0x91abdf),soil=col(0x514b36),nightSoil=col(0x59514a),nightBounce=col(0x748baa),morningBounce=col(0xc4d9e5)
 const cap=720,pos=new Float32Array(cap*6),seeded=Array.from({length:cap},(_,i)=>[seedNoise(seed+i*4),seedNoise(seed+i*4+1),seedNoise(seed+i*4+2),seedNoise(seed+i*4+3)])
 const geom=new T.BufferGeometry(),attr=new T.BufferAttribute(pos,3);attr.setUsage(T.DynamicDrawUsage);geom.setAttribute('position',attr)
 const rainMat=new T.LineBasicMaterial({color:0xb9cbd3,transparent:true,opacity:.38,depthWrite:false}),rain=new T.LineSegments(geom,rainMat);rain.frustumCulled=false;group.add(rain)
 const dripGeo=new T.BufferGeometry(),dripArr=new Float32Array(156*6),da=new T.BufferAttribute(dripArr,3);da.setUsage(T.DynamicDrawUsage);dripGeo.setAttribute('position',da)
 const drmat=new T.LineBasicMaterial({color:0xc7dce0,transparent:true,opacity:.38,depthWrite:false}),drips=new T.LineSegments(dripGeo,drmat);drips.frustumCulled=false;group.add(drips)
 // Place outlets on actual transitioning roof mask, independent of the flagship footprint.
 const outlets:{x:number,y:number,z:number}[]=[];for(let x=-12;x<=12;x+=.45){for(let z=-12;z<=12;z+=.4){const y=world.roof(x,z);if(y!==null&&y>-1.8&&y<16&&world.roof(x,z+.43)===null){outlets.push({x,y:y-.08,z:z+.32});break}}}
 let state=weatherAt('drying'),lastType='',first=true;const vec=new T.Vector3();let elapsedDrip=0, alive=true
 const textured:{m:T.MeshStandardMaterial,rough:number,kind:string}[]=[]
 scene.traverse(obj=>{const mesh=obj as T.Mesh;if(!mesh.isMesh)return;const mats=Array.isArray(mesh.material)?mesh.material:[mesh.material];for(const m of mats){if(m instanceof T.MeshStandardMaterial&&m.userData.wettable&&!textured.some(e=>e.m===m))textured.push({m,rough:m.roughness,kind:String(m.userData.wettable)})}})
 function tick(f:AtmosFrame){if(!alive)return;const dt=Math.min(.25,Math.max(0,f.dt)),p=f.position,h=clockWrap(f.hour);if(first){state=weatherAt(f.weather);first=false}state=transitionWeather(state,f.weather,dt);const l=sampleLight(h),w=state
 const flare=f.weather==='storm'?stormPulse(f.elapsed,seed,f.noFlash):0
 sky.position.copy(p);uniforms.topC.value.copy(darkTop).lerp(blueTop,l.twilight).lerp(dayTop,l.sky).lerp(stormC,w.cloud*.34*l.sky)
 uniforms.horizonC.value.copy(darkH).lerp(blueH,l.twilight).lerp(dayH,l.sky).lerp(goldH,l.gold*l.twilight*(1-w.cloud*.5));bg.copy(uniforms.horizonC.value)
 vec.set(...l.direction).normalize();uniforms.sunDir.value.copy(vec);uniforms.day.value=l.sun;uniforms.gold.value=l.gold;uniforms.flash.value=flare;uniforms.cloud.value=w.cloud;uniforms.clock.value=f.elapsed
 if(l.e<-.10){vec.multiplyScalar(-1)}
 sun.position.copy(vec.multiplyScalar(34));sun.color.copy(moon).lerp(sunNoon,l.sun).lerp(sunWarm,l.gold*l.sun);sun.intensity=.12+l.sun*(2.95-w.cloud*2.25)+flare*2
 hemi.color.copy(nightBounce).lerp(morningBounce,l.twilight).lerp(uniforms.horizonC.value,.16*l.sky);hemi.groundColor.copy(nightSoil).lerp(soil,l.twilight);hemi.intensity=.57+1.03*l.twilight+flare*.8
 fog.color.copy(uniforms.horizonC.value);fog.density=.0029+w.fog*.010+.002*(1-l.twilight)
 if(lastType!==f.quality){sun.castShadow=f.quality!=='Low';lastType=f.quality}
 scene.userData.wind=w.wind;scene.userData.wetness=w.wet;scene.userData.shelteredWetness=w.insideWet;scene.userData.gust=windAt(p.x,p.z,f.elapsed,seed);
 const n=Math.floor((f.quality==='Cinematic'?cap:f.quality==='Low'?146:f.quality==='High Refresh'?240:440)*w.rain);rain.visible=n>0;geom.setDrawRange(0,n*2)
 const wx=windAt(p.x,p.z,f.elapsed,seed)*w.wind,anchorX=Math.round(p.x/4)*4,anchorZ=Math.round(p.z/4)*4
 for(let i=0;i<n;i++){const a=seeded[i],ph=(a[2]+f.elapsed*(.49+a[3]*.18))%1,baseX=anchorX+(a[0]-.5)*29,baseZ=anchorZ+(a[1]-.5)*29;const x=baseX+ph*wx*.95,z=baseZ+ph*wx*.35,y=(p.y+9)-ph*15
 const ground=world.ground(x,z)??-9,roof=world.roof(x,z);const land=Math.max(ground,roof??-30),j=i*6
 pos[j]=x;pos[j+1]=Math.max(y,land+.002);pos[j+2]=z;pos[j+3]=y>land?x+wx*.027:x;pos[j+4]=y>land?Math.max(y-(.13+.17*a[3]),land+.002):land+.002;pos[j+5]=z
 }if(n)attr.needsUpdate=true
 elapsedDrip+=dt;let d=0;for(let i=0;i<Math.min(36,outlets.length);i++){const a=outlets[Math.floor(i*outlets.length/Math.min(36,outlets.length))],count=w.wet*(f.weather==='drying'?.42:.9)
 const ph=(elapsedDrip*(.45+seedNoise(i)*.5)+seedNoise(i+seed))%1
 if(ph>count||d>=156)continue;const g=world.ground(a.x,a.z)??-4,y=a.y-(a.y-g)*ph*ph/Math.max(.02,count*count),j=d++*6
 dripArr.set([a.x,y,a.z,a.x,y-.055-w.rain*.06,a.z],j)
 }dripGeo.setDrawRange(0,d*2);drips.visible=d>0;if(d)da.needsUpdate=true
 for(const {m,rough,kind} of textured)m.roughness=Math.max(.12,rough-(kind==='sheltered'?w.insideWet:w.wet)*.25)
 }
 return{tick,dispose(){if(!alive)return;alive=false;group.removeFromParent();if(scene.fog===fog)scene.fog=origFog;if(scene.background===bg)scene.background=origBg;for(const {m,rough} of textured)m.roughness=rough;sky.geometry.dispose();sm.dispose();geom.dispose();rainMat.dispose();dripGeo.dispose();drmat.dispose();sun.shadow.dispose();sun.dispose();hemi.dispose()}}
}
