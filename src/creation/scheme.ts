import type { Weather } from '../contracts'
export type Family='studio'|'courtyard'|'forest'|'lake'
export type PX={horizon:number,openX:number,sky:number,water:number,green:number,edges:number,leftMass:number,rightMass:number,palette:string[]}
export type Recipe={source:'text'|'pixels',family:Family,seed:number,hour:number,weather:Weather,lamps:number,desk:number,bench:number,pale:boolean,central:boolean,stairs:boolean,shelter:boolean,water:boolean,photo:PX|null,unsupported:string[]}
export type Kind='wall'|'post'|'tree'|'bench'|'desk'|'lamp'|'rock'|'water'
export type Thing={kind:Kind,x:number,z:number,w:number,d:number,h:number,solid:boolean}
export type SceneSpec={version:1,units:'m',name:string,family:Family,seed:number,hour:number,weather:Weather,recipe:Recipe,bounds:[number,number,number,number],floor:{x:number,z:number,w:number,d:number,rise:number,rampX:number,rampW:number},opening:{x:number,w:number},objects:Thing[],spawn:{x:number,z:number,yaw:number},zones:string[],assumptions:string[]}
export const examples=['A hillside studio at blue hour with two lamps, a desk left of the window and stairs down to wet grass.','A sunlit courtyard home with pale walls, a bench on the right and a central tree.','A foggy lakeside lookout at dusk with a sheltered table facing the water.','A forest clearing at dawn with a bench and warm lamps.']
export const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n))
const r2=(n:number)=>Math.round(n*100)/100
export function rand(seed:number){let s=seed>>>0;return()=>{s+=0x6d2b79f5;let t=Math.imul(s^(s>>>15),s|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}
const names={studio:'Hillside studio',courtyard:'Courtyard house',forest:'Forest clearing',lake:'Lakeside lookout'}
const side=(s:string,word:string,fallback:number)=>new RegExp(word+'[^,.]{0,25}(?:left|kiri)').test(s)?-1:new RegExp(word+'[^,.]{0,25}(?:right|kanan)').test(s)?1:fallback
export function describeScene(text:string,seed:number):SceneSpec{
 if(!text.trim()||text.length>1400||!Number.isSafeInteger(seed)) throw Error('Use a description (1–1,400 characters) and integer seed.')
 const t=text.toLowerCase(),family:Family=/courtyard|halaman|atrium/.test(t)?'courtyard':/lake|waterfront|danau|shore/.test(t)?'lake':/forest|clearing|hutan/.test(t)?'forest':'studio'
 const hour=/blue hour|subuh/.test(t)?5+5/60:/dusk|senja|sunset/.test(t)?17+35/60:/dawn|sunrise/.test(t)?6.25:/night|malam/.test(t)?22:/sunlit|siang|noon/.test(t)?12.5:9.5
 const weather:Weather=/storm|badai/.test(t)?'storm':/downpour|heavy rain/.test(t)?'downpour':/drizzle|gerimis/.test(t)?'drizzle':/fog|kabut/.test(t)?'fog':/wet|rain|basah/.test(t)?'drying':/cloud|awan/.test(t)?'overcast':'clear'
 const match=t.match(/\b(zero|no|one|two|three|four|[0-4]|dua|tiga|empat)\s+(?:warm\s+)?(?:lamp|light)/),numbers:Record<string,number>={zero:0,no:0,one:1,two:2,three:3,four:4,dua:2,tiga:3,empat:4}
 const known=/\b(hillside|studio|courtyard|forest|clearing|lakeside|lookout|danau|hutan|halaman|rumah|desk|bench|meja|stairs?|lamp|table|tree|pohon|shelter|tangga)/
 const clauses=t.split(/[,;.]+|\band\b/).map(x=>x.trim()).filter(Boolean)
 const leftovers=clauses.filter(c=>!known.test(c)&&!/(warm|pale|sun|dusk|fog|rain|grass|window|water|night|dawn|lamp|wall)/.test(c)).slice(0,4).map(s=>s.slice(0,120))
 return compileRecipe({source:'text',family,seed:seed>>>0,hour,weather,lamps:match?(numbers[match[1]]??+match[1]):/lamps?/.test(t)?1:0,desk:side(t,'(?:desk|table|meja)',-1),bench:side(t,'(?:bench|bangku)',1),pale:/pale|white|putih/.test(t),central:/central (tree|palm)|tree in the cent|pohon.*tengah/.test(t),stairs:/stair|step|tangga/.test(t)||family==='studio'||family==='lake',shelter:/shelter|roof|canopy|atap/.test(t)||family==='studio'||family==='lake',water:family==='lake',photo:null,unsupported:leftovers})
}
export function analyzePixels(px:Uint8ClampedArray,w:number,h:number):PX{
 if(w<8||h<8||w>128||h>128||px.length!==w*h*4)throw Error('Image dimensions cannot be analyzed.')
 let n=0,sk=0,green=0,water=0,edge=0,lm=0,rm=0;const columns=Array(w).fill(0),rows=Array(h).fill(0),bins=new Map<number,{n:number,r:number,g:number,b:number}>()
 const lum=(i:number)=>(px[i]*.23+px[i+1]*.63+px[i+2]*.14)/255
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;if(px[i+3]<128)continue;n++;const[r,g,b]=[px[i],px[i+1],px[i+2]],v=lum(i),sky=b>r*.95&&b>g*.97&&v>.42
  if(y<h*.68){if(sky){sk++;columns[x]+=1}if(v<.32){if(x<w/2)lm++;else rm++}}
  if(g>r*1.12&&g>b*1.15)green++;if(y>h*.54&&b>r*1.19&&g>r*1.06&&b>g*.89)water++
  if(y>0){const d=Math.abs(v-lum(i-w*4));rows[y]+=d;edge+=d}if(x>0)edge+=Math.abs(v-lum(i-4))
  const k=(r>>5)*64+(g>>5)*8+(b>>5),q=bins.get(k)??{n:0,r:0,g:0,b:0};q.n++;q.r+=r;q.g+=g;q.b+=b;bins.set(k,q)
 }
 if(n<w*h*.2)throw Error('Too few opaque pixels; use a photograph.')
 let hi=Math.round(h*.46),best=0;for(let y=Math.ceil(h*.18);y<h*.82;y++)if(rows[y]>best){best=rows[y];hi=y}
 const sum=columns.reduce((a,b)=>a+b,0),open=sum?columns.reduce((a,b,i)=>a+b*(i+.5),0)/sum/w:.5
 const palette=[...bins.values()].sort((a,b)=>b.n-a.n).slice(0,4).map(q=>'#'+[q.r,q.g,q.b].map(v=>Math.round(v/q.n).toString(16).padStart(2,'0')).join(''))
 return {horizon:r2(hi/h),openX:r2(open),sky:r2(sk/n),green:r2(green/n),water:r2(water/n),edges:r2(edge/n),leftMass:r2(lm/n),rightMass:r2(rm/n),palette}
}
export function photoRecipe(p:PX,seed:number):Recipe{const family:Family=p.water>.13?'lake':p.green>.44&&p.sky>.07?'forest':p.sky<.1?'studio':'courtyard'
 return {source:'pixels',family,seed:seed>>>0,hour:p.sky>.15?9.5:16.5,weather:p.sky>.31?'broken':'overcast',lamps:family==='studio'?2:1,desk:p.openX>.5?-1:1,bench:p.leftMass>p.rightMass?-1:1,pale:p.sky>.2,central:false,stairs:p.horizon<.44||family==='studio',shelter:family==='studio'||family==='lake',water:family==='lake',photo:p,unsupported:[]}}
function safeRecipe(r:Recipe){if(!r||!['pixels','text'].includes(r.source)||!Object.hasOwn(names,r.family)||!Number.isInteger(r.seed)||r.seed<0||r.seed>4294967295||!Number.isFinite(r.hour)||r.hour<0||r.hour>=24||!['clear','broken','overcast','fog','drizzle','downpour','storm','drying'].includes(r.weather)||!Number.isInteger(r.lamps)||r.lamps<0||r.lamps>4||![-1,1].includes(r.desk)||![-1,1].includes(r.bench)||!['pale','central','stairs','shelter','water'].every(k=>typeof r[k as keyof Recipe]==='boolean')||!Array.isArray(r.unsupported)||r.unsupported.length>4||r.unsupported.some(s=>typeof s!=='string'||s.length>120))throw Error('Invalid scene controls.')
 if(r.source==='pixels'){const p=r.photo;if(!p||!['horizon','openX','sky','green','water','leftMass','rightMass','edges'].every(k=>Number.isFinite(p[k as keyof PX])&&Number(p[k as keyof PX])>=0&&Number(p[k as keyof PX])<=2)||!Array.isArray(p.palette)||p.palette.length<1||p.palette.length>4||p.palette.some(v=>!/^#[a-f0-9]{6}$/i.test(v)))throw Error('Invalid local image analysis.')}else if(r.photo!==null)throw Error('Unexpected image data.')
}
export function compileRecipe(r:Recipe):SceneSpec{safeRecipe(r); const pr=rand(r.seed),p=r.photo,fx=p?r2((p.openX-.5)*5):0,width=p?r2(6+p.sky*8):r2(7+pr()*1.8),depth=p?r2(4+p.horizon*6):r2(5+pr()*1.4),rise=r.stairs?r2(.8+(p?p.horizon:.5)*.8):.08
 const f={x:0,z:0,w:width,d:depth,rise,rampX:fx,rampW:1.8},opening={x:fx,w:2.3},o:Thing[]=[]
 const add=(kind:Kind,x:number,z:number,w:number,d:number,h:number,solid=true)=>o.push({kind,x:r2(x),z:r2(z),w:r2(w),d:r2(d),h:r2(h),solid})
 if(r.family==='studio'||r.family==='courtyard'){
  const back=-depth/2;const l=fx-opening.w/2,hi=fx+opening.w/2;add('wall',(-width/2+l)/2,back,l+width/2,.19,2.5);add('wall',(hi+width/2)/2,back,width/2-hi,.19,2.5)
  add('wall',-width/2,0,.18,depth,2.5);if(r.family==='studio')add('wall',width/2,-depth*.22,.18,depth*.56,2.5)
 }
 if(r.shelter)for(const a of [-1,1])for(const b of [-1,1])add('post',a*(width/2-.18),b*(depth/2-.2),.13,.13,2.7)
 add('desk',r.desk*(width*.28),-depth*.32,1.35,.65,.79);add('bench',r.bench*(width*.28),depth*.13,1.35,.48,.47)
 if(r.central)add('tree',0,-.2,.58,.58,4.7)
 for(let i=0;i<r.lamps;i++)add('lamp',(i%2?1:-1)*(width/2-.45),-depth/2+.45+Math.floor(i/2)*(depth-.9),.16,.16,1.8)
 if(r.water)add('water',0,-12,26,11,.12,false)
 const clear=r.family==='forest'?5.5:r.family==='courtyard'?7:6, density=p?Math.round(9+p.green*22):r.family==='forest'?26:15
 for(let i=0;i<density;i++){const a=pr()*Math.PI*2,rad=clear+pr()*6,x=Math.cos(a)*rad,z=Math.sin(a)*rad;if(Math.abs(x)>11||Math.abs(z)>9||r.water&&z< -6.5)continue;add(i%5===4?'rock':'tree',x,z,.33+pr()*.32,.42,2.8+pr()*3.2)}
 if(p){const heavy=p.leftMass>=p.rightMass?-1:1;add('rock',heavy*(width/2+1),r2((p.horizon-.5)*6),.8+p.leftMass*2,.7+p.rightMass*2,.55+p.edges); }
 return {version:1,units:'m',name:names[r.family],family:r.family,seed:r.seed,hour:r.hour,weather:r.weather,recipe:r,bounds:[-12,12,-10,10],floor:f,opening,objects:o,spawn:{x:fx,z:depth/2-.65,yaw:0},zones:[r.family==='lake'?'shore':'garden',r.family==='forest'?'clearing':'deck','sheltered-workspace'],assumptions:[...(p?['Single-photo approximation; hidden surfaces inferred.','Layout uses measured horizon, sky opening, near masses and palette.']:['Offline rule-based interpretation; other details are not inferred.']),...r.unsupported.map(s=>'Unmatched: '+s)]}
}
export function support(s:SceneSpec,x:number,z:number){const f=s.floor;if(x<s.bounds[0]||x>s.bounds[1]||z<s.bounds[2]||z>s.bounds[3]||s.recipe.water&&z<-6.3)return null
 if(Math.abs(x-f.x)<=f.w/2&&Math.abs(z-f.z)<=f.d/2)return f.rise
 const z0=f.d/2,dz=z-z0;const n=Math.max(1,Math.ceil(f.rise/.17)),run=n*.31
 if(Math.abs(x-f.rampX)<=f.rampW/2&&dz>=0&&dz<run)return f.rise*(1-(Math.floor(dz/.31)+1)/n)
 return 0}
export function walkSurvey(s:SceneSpec){const st=.5,b=s.bounds,ox=(x:number)=>Math.round((x-b[0])/st),oz=(z:number)=>Math.round((z-b[2])/st),q=[[ox(s.spawn.x),oz(s.spawn.z)]],v=new Set<string>();for(let i=0;i<q.length;i++){const[ix,iz]=q[i],key=ix+','+iz;if(v.has(key))continue;v.add(key);const x=b[0]+ix*st,z=b[2]+iz*st,h=support(s,x,z);if(h===null)continue
 for(const[dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx*st,nz=z+dz*st,nh=support(s,nx,nz);if(nh===null||Math.abs(nh-h)>.38||s.objects.some(a=>a.solid&&Math.abs(a.x-nx)<a.w/2+.23&&Math.abs(a.z-nz)<a.d/2+.23))continue
 const next=[ix+dx,iz+dz];if(!v.has(next.join(',')))q.push(next)}}return {reachable:v.size}}
export function readScene(input:string):SceneSpec{if(input.length>48000)throw Error('Scene manifest too large.');const parsed=JSON.parse(input);if(parsed?.version!==1)throw Error('Unsupported scene version.');const r=parsed.recipe as Recipe;
 if(!r||Object.keys(r).sort().join()!=='bench,central,desk,family,hour,lamps,pale,photo,seed,shelter,source,stairs,unsupported,water,weather')throw Error('Invalid scene recipe.')
 if(r.photo&&Object.keys(r.photo).sort().join()!=='edges,green,horizon,leftMass,openX,palette,rightMass,sky,water')throw Error('Unexpected image data.')
 const fresh=compileRecipe(r);if(JSON.stringify(fresh)!==JSON.stringify(parsed)||walkSurvey(fresh).reachable<180)throw Error('Geometry or walkable route failed validation.');return fresh}
