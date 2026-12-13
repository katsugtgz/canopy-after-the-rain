import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdir,writeFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import { promisify } from 'node:util'

if(process.platform!=='linux')throw Error('Use isolated Linux Chromium, never the personal browser.')
const [root,flavor='candidate']=process.argv.slice(2)
const target=new URL(root)
assert.equal(target.hostname,'127.0.0.1','Run only against the local CANOPY test preview')
const run=promisify(execFile), report={checks:[],inputs:[],errors:[]}
const out=process.env.PLAYTEST_OUT??'.'
const session='canopy-focus-'+process.pid+'-'+flavor
const exe=process.env.PLAYTEST_CHROME, cli=process.env.PLAYTEST_AGENT_BROWSER
assert(exe&&cli,'Set PLAYTEST_CHROME and PLAYTEST_AGENT_BROWSER to isolated Linux binaries')
const flags='--no-sandbox,--use-gl=angle,--use-angle=swiftshader,--enable-unsafe-swiftshader,--disable-dev-shm-usage'
await mkdir(out,{recursive:true})
async function ab(...args){
 const {stdout}=await run(cli,['--session',session,'--json',...args],{timeout:30000,maxBuffer:4e6})
 const r=JSON.parse(stdout)
 assert(r.success!==false,r.error)
 if(args[0]==='batch'){
  const rows=Array.isArray(r)?r:r.results??r.data?.results??[]
  assert(rows.every(x=>x.success!==false),JSON.stringify(rows))
 }
 return r.data
}
const act=(...a)=>{report.inputs.push(a);return ab(...a)}
const look=async js=>(await ab('eval',js)).result
const qa=()=>look('(window.CANOPY_QA ?? document.querySelector("iframe")?.contentWindow.CANOPY_QA)?.snapshot()')
const wait=async (fn,message,ms=12000)=>{
 const end=Date.now()+ms
 do{const out=await fn();if(out)return out;await delay(120)}while(Date.now()<end)
 throw new Error(message)
}
function check(label,result,detail){
 assert(result,label+': '+JSON.stringify(detail))
 report.checks.push({label,detail})
 console.log('PASS',label,detail??'')
}
async function open(path){
 await act('--executable-path',exe,'--args',flags,'open')
 await act('set','viewport','960','600','1')
 await act('set','media','light','reduced-motion')
 await act('open',new URL(path,target).href)
}
async function entry(){
 await wait(()=>look('!!document.querySelector(".entry button.primary:not(:disabled)")'),'No usable entrance',30000)
 await act('click','.entry button.primary')
 return wait(async()=>{const s=await qa();return s?.active&&s},'Entrance not interactive',20000)
}
const yaw=(a,b)=>Math.abs(Math.atan2(Math.sin(a.pose.yaw-b.pose.yaw),Math.cos(a.pose.yaw-b.pose.yaw)))
const metres=(a,b)=>Math.hypot(a.pose.x-b.pose.x,a.pose.z-b.pose.z)
const resize=async(w,h)=>{await act('set','viewport',String(w),String(h),'1')}
const screenshot=name=>ab('screenshot',out+'/'+flavor+'-'+name+'.png')
const drag=(x,y,a,b)=>act('batch','mouse move '+x+' '+y,'mouse down left','mouse move '+a+' '+b+' --steps 4 --duration 90','mouse up left')
try{
 if(flavor==='denial'){
  await open('/embedded')
  await act('frame','iframe')
  await entry()
  await act('click','.camera-button')
  await wait(async()=>await look('document.querySelector(".camera-control").innerText.includes("unavailable")'),'No denial fallback')
  await delay(300)
  const a=await qa()
  await drag(330,230,411,251)
  const b=await qa()
  check('sandbox actually refuses pointer lock but the player can drag',!b.locked&&yaw(a,b)>.12,{yaw:yaw(a,b)})
  await screenshot('drag-fallback')
 }else{
  await open('/canopy-after-the-rain/?qa=1')
  const init=await entry()
  if(flavor==='baseline'){
   check('baseline loads and reveals its actual start controls',init.weather==='drizzle'&&!(await look('!!document.querySelector(".camera-button")')),{weather:init.weather,locked:init.locked})
   await screenshot('entry')
  }else{
   check('Cerah starts at 05:05 without trapping the mouse',init.weather==='clear'&&Math.abs(init.hour-(5+5/60))<.02&&!init.locked)
   await act('click','nav [aria-label="Settings"]')
   await act('select','label.select-row:first-of-type select','Low')
   await act('click','button[aria-label="Close menu"]')
   check('Close menu returns keyboard focus to the world',await look('document.activeElement===document.querySelector("canvas")'))
   await resize(640,400)
   const first=await qa()
   await drag(296,170,388,195)
   const aimed=await qa()
   check('unlocked drag turns the actual game camera',yaw(first,aimed)>.16,{yaw:yaw(first,aimed)})
   await act('click','.camera-button')
   await wait(async()=>{const s=await qa();return s?.locked&&s},'Native pointer lock was not acquired')
   const lock=await qa()
   await act('mouse','move','381','217','--steps','3')
   await act('mouse','move','411','216','--steps','3')
   const moved=await qa()
   check('new native lock moves viewpoint with no recenter jump',yaw(lock,moved)>.02&&yaw(lock,moved)<.28,{yaw:yaw(lock,moved)})
   await act('keydown','ArrowUp')
   await act('keydown','c')
   check('holding walk registers in the real canvas', (await qa()).held.includes('ArrowUp'))
   await act('tab','new','about:blank')
   await act('tab','close')
   const after=await wait(async()=>{const s=await qa();return s?.active&&!s.locked&&!s.held.length&&s},'Background/foreground recovery did not release movement and lock')
   await delay(500)
   const steady=await qa()
   check('return stays unlocked, clears held keys, and keeps camera still',metres(after,steady)<.04&&yaw(after,steady)<.01&&!(await look('!!document.querySelector("[role=dialog]")')),{metres:metres(after,steady),yaw:yaw(after,steady),zoom:steady.mag})
   await act('keyup','ArrowUp')
   await act('keyup','c')
   await act('click','.camera-button')
   await wait(async()=>{const s=await qa();return s?.locked},'Did not relock after deliberate click')
   await act('press','Escape')
   await wait(async()=>{const s=await qa();return s?.active&&!s.locked},'Escape did not leave pointer lock for drag')
   check('Escape releases lock without opening pause',!(await look('!!document.querySelector("[role=dialog]")')))
   const returned=await qa()
   await drag(302,162,320,166)
   const small=await qa()
   check('small new drag after recenter stays small',yaw(returned,small)>.02&&yaw(returned,small)<.09,{yaw:yaw(returned,small)})
   await act('click','nav [aria-label="Time"]')
   await act('click','[data-scene="rays"]')
   const rays=await qa()
   check('Morning rays selects clear at 06:15 without resetting the player',rays.settings.weather==='clear'&&rays.settings.hour===6.25&&metres(small,rays)<.04)
   await act('click','[data-scene="rain"]')
   const rain=await qa()
   check('After rain selects the original drizzle at 05:05',rain.settings.weather==='drizzle'&&Math.abs(rain.settings.hour-(5+5/60))<.02)
   await act('click','[data-scene="cerah"]')
   check('Cerah selectable with a visible selected state',await look('document.querySelector("[data-scene=cerah]").getAttribute("aria-pressed")==="true"'))
   await screenshot('presets')
   await act('press','Escape')
   check('Escape dismisses scene settings and returns focus',await look('document.activeElement===document.querySelector("canvas")'))
   await resize(320,640)
   check('320px dock buttons stay in viewport',await look('[...document.querySelectorAll(".dock button")].every(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.height>=42})'))
   await screenshot('compact')
  }
 }
 report.errors=(await ab('errors'))
 console.log('ERRORS',JSON.stringify(report.errors))
}finally{
 await writeFile(out+'/'+flavor+'.json',JSON.stringify(report,null,2)+'\n')
 await ab('close').catch(()=>{})
}
