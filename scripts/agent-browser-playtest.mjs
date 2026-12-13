#!/usr/bin/env node
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { performance } from 'node:perf_hooks'
import { setTimeout as delay } from 'node:timers/promises'
import { promisify } from 'node:util'

const exec=promisify(execFile)
const [target, mode='baseline', scope='all']=process.argv.slice(2)
if (!target || !['baseline','candidate'].includes(mode) || !['all','desktop','mobile','quick','discovery','stairs','kitchen','touch-coffee'].includes(scope)) {
  throw new Error('Usage: node scripts/agent-browser-playtest.mjs URL baseline|candidate all|desktop|mobile|quick|discovery|stairs|kitchen|touch-coffee')
}
if (process.platform!=='linux') throw new Error('Use the dedicated Linux browser. Never attach to a personal browser.')
const url=new URL(target)
const loopback=['localhost','127.0.0.1'].includes(url.hostname)
// Only this game's explicitly chosen public demo and private loopback development previews.
if ((!loopback && (url.origin!=='https://katsugtgz.github.io'||url.pathname!=='/canopy-after-the-rain/'))||url.username||url.password) {
  throw new Error('Expected the CANOPY public demo or a loopback CANOPY build')
}
if(scope!=='discovery')url.searchParams.set('qa','1')
const exe=process.env.PLAYTEST_CHROME
const bin=process.env.PLAYTEST_AGENT_BROWSER
assert(exe&&bin,'Set PLAYTEST_CHROME (Linux Chromium) and PLAYTEST_AGENT_BROWSER (pinned agent-browser executable)')
const browserFlags='--no-sandbox,--use-gl=angle,--use-angle=swiftshader,--enable-unsafe-swiftshader,--disable-dev-shm-usage'
const out=resolve(process.env.PLAYTEST_OUT||'qa-playtest',new Date().toISOString().replaceAll(':','-')+'-'+mode)
await mkdir(out,{recursive:true})
const run={mode,scope,url:url.href,checks:[],events:[],desktop:{},mobile:{},discovery:{},errors:[]}
const round=n=>Math.round(n*1000)/1000
const angle=n=>Math.atan2(Math.sin(n),Math.cos(n))
const epoch=performance.now()
const log=(event,data)=>{run.events.push({ms:Math.round(performance.now()-epoch),event,data});console.log(event,JSON.stringify(data))}
function check(label,value,detail) {
  assert(value,label+': '+JSON.stringify(detail))
  run.checks.push(label)
  log('PASS '+label,detail??null)
}
function browser(name){
  const session='canopy-'+name+'-'+process.pid+'-'+Math.floor(Date.now()/1000)
  async function ab(...args) {
    const {stdout}=await exec(bin,['--session',session,'--json',...args],{timeout:45000,maxBuffer:5e6})
    const result=JSON.parse(stdout)
    assert.notEqual(result.success,false,result.error??args[0])
    if(args[0]==='batch'){const rows=Array.isArray(result)?result:result.results??result.data?.results??[];assert(rows.every(r=>r.success!==false),JSON.stringify(rows))}
    return result.data
  }
  const observe=async js=>(await ab('eval',js)).result
  const snap=()=>observe('window.CANOPY_QA?.snapshot() ?? null')
  const inputLog=[]
  const input=async (...a)=>{inputLog.push(a);return ab(...a)}
  async function waitFor(probe,label,ms=8000) {
    const until=performance.now()+ms
    let item
    do{
      item=await probe()
      if(item)return item
      await delay(115)
    }while(performance.now()<until)
    throw new Error(label)
  }
  async function mark(file){await ab('screenshot',resolve(out,name+'-'+file+'.png'))}
  async function text(){return observe('document.body.innerText')}
  function btn(selector){return input('click',selector)}
  async function byButton(label) {
    const result=await ab('snapshot','-i')
    const tree=typeof result.snapshot==='string'?result.snapshot:JSON.stringify(result)
    const lines=tree.split('\n').filter(x=>x.includes('button "'+label+'"'))
    assert.equal(lines.length,1,'Could not uniquely find '+label+' in '+tree.slice(0,1800))
    const hit=lines[0].match(/\[ref=(e\d+)\]/)
    assert(hit,'Missing reference for '+label)
    await btn('@'+hit[1])
  }
  async function open({mobile=false}={}){
    await ab('--executable-path',exe,'--args',browserFlags,'open')
    if(mobile)await ab('set','device','iPhone 12')
    else{await ab('set','viewport','960','600','1');await ab('set','media','light','reduced-motion')}
    const start=performance.now()
    await ab('open',url.href)
    await waitFor(()=>observe('Boolean(document.querySelector(".entry button.primary:not(:disabled)"))'),'Enter not enabled',30000)
    const entryReadyMs=Math.round(performance.now()-start)
    const entry=await text()
    const entered=performance.now()
    if(mobile){
      const t=await touchDriver({ab,inputLog})
      try{
        const loc=await observe(`(()=>{const r=document.querySelector('.entry button.primary').getBoundingClientRect();return {x:r.x+r.width*.50,y:r.y+r.height*.50}})()`)
        await t.tap(loc.x,loc.y)
      }finally{t.close()}
    }else await btn('.entry button.primary')
    await waitFor(async()=>scope==='discovery'?observe('!!document.querySelector("nav.dock")'):Boolean((await snap())?.active),'Enter did not activate game',20000)
    const startInputMs=Math.round(performance.now()-entered)
    return {entryReadyMs,startInputMs,entry,entrySnapshot:await text()}
  }
  async function nonLocked(){
    const s=await snap()
    if(s.locked){await input('press','p');await waitFor(()=>observe('!!document.querySelector("button[aria-label=\\\"Close menu\\\"]")'),'Pause did not open');await btn('button[aria-label="Close menu"]')}
    const state=await snap()
    assert(state.active&&!state.locked,'Expected active, drag-to-look mode')
  }
  async function hold(key,ms){
    await input('keydown',key)
    try{await delay(ms)}finally{await input('keyup',key)}
  }
  let w=960,h=600
  async function resize(width,height){
    await input('set','viewport',String(width),String(height),'1');w=width;h=height
  }
  async function drag(dx,dy){
    const x=Math.floor(w*.495),y=Math.floor(h*.488)
    const steps=['mouse move '+x+' '+y,'mouse down left','mouse move '+(x+dx)+' '+(y+dy)+' --steps 3 --duration 65','mouse up left']
    await input('batch',...steps)
    await delay(60)
  }
  async function aim(yaw,pitch){
    for(let i=0;i<11;i++){
      const s=await snap()
      const ex=angle(yaw-s.pose.yaw),ey=pitch-s.pose.pitch
      if(Math.abs(ex)<.025&&Math.abs(ey)<.034)return s
      const g=.0022*s.settings.sensitivity/s.mag
      const n=Math.max(1,Math.abs(ex/g)/(w*.33),Math.abs(ey/g)/(h*.34))
      await drag(Math.round(-ex/g/n),Math.round(-ey/g/n))
    }
    throw new Error('Mouse drag did not aim '+JSON.stringify({yaw,pitch,pose:(await snap()).pose}))
  }
  async function walk(name,x,z,t=.26){
    const start=(await snap()).pose
    for(let i=0;i<11;i++){
      const s=await snap()
      const dx=x-s.pose.x,dz=z-s.pose.z,d=Math.hypot(dx,dz)
      if(d<t){log('walk '+name,{from:start,to:s.pose,remaining:round(d)});return s}
      await aim(Math.atan2(-dx,-dz),-.12)
      let previous, stopped=0, lowest=d
      await input('keydown','ArrowUp')
      try{
        const expires=performance.now()+12000
        do{
          const next=await snap(),p=next.pose,r=Math.hypot(x-p.x,z-p.z)
          lowest=Math.min(lowest,r)
          if(r<Math.max(.12,t-.04)||dx*(x-p.x)+dz*(z-p.z)<0)break
          if(previous&&Math.hypot(p.x-previous.x,p.z-previous.z)<.005)stopped++
          else stopped=0
          if(stopped>=6)break
          previous=p
          await delay(135)
        }while(performance.now()<expires)
      }finally{await input('keyup','ArrowUp')}
      await delay(420)
      if(lowest>=d-.035&&i>2)break
    }
    const s=await snap()
    if(Math.hypot(x-s.pose.x,z-s.pose.z)<t+.08)return s
    throw new Error('Could not reach '+name+' '+JSON.stringify({goal:{x,z},pose:s.pose,start}))
  }
  async function target(id){
    for(const [dy,dx] of [[0,0],[.032,0],[-.032,0],[0,.035],[0,-.035],[.064,0],[-.064,0]]){
      const s=await snap(),t=s.stations.find(x=>x.id===id)
      assert(t,'No station named '+id)
      const x=t.x-s.camera.x,y=t.y-s.camera.y,z=t.z-s.camera.z
      await aim(Math.atan2(-x,-z)+dx,Math.atan2(y,Math.hypot(x,z))+dy)
      const seen=await snap()
      if(seen.lookTarget===id){
        const prompt=await waitFor(()=>observe('document.querySelector(".prompt")?.innerText ?? ""'),'No visible prompt for '+id,2200)
        log('prompt '+id,prompt.replaceAll('\n',' '))
        return prompt
      }
    }
    const s=await snap()
    throw new Error('No target '+id+' '+JSON.stringify({pose:s.pose,target:s.lookTarget,stations:s.stations.filter(x=>x.id===id)}))
  }
  async function act(id,label,notice){
    await target(id)
    if(label)await waitFor(async()=>label.test(await observe('document.querySelector(".prompt")?.innerText??""')),'Unexpected visible prompt at '+id+'; wanted '+label,9000)
    await input('press','e')
    if(notice)await waitFor(async()=>{const n=await observe('document.querySelector(".notice")?.textContent ?? ""');return notice.test(n)?n:false},'No visible action result '+notice+' at '+id,6000)
    await delay(230)
    return snap()
  }
  async function errors(){return ab('errors')}
  return {ab,input,inputLog,observe,snap,text,mark,byButton,open,nonLocked,hold,resize,drag,aim,walk,target,act,errors,waitFor}
}
function pctl(a,p){const b=[...a].sort((x,y)=>x-y);return round(b[Math.floor((b.length-1)*p)])}
function summarizedFrames(a){
  assert(a.length>8,'Too few real animation-frame samples')
  return {count:a.length,medianMs:pctl(a,.5),p95Ms:pctl(a,.95),p99Ms:pctl(a,.99),fps:round(1000*a.length/a.reduce((s,v)=>s+v,0))}
}
async function performanceSample(b){
  const start=await b.observe('window.CANOPY_QA.frames().length')
  const t=performance.now()
  await delay(Number(process.env.PLAYTEST_PERF_MS||'12000'))
  const ms=Math.round(performance.now()-t)
  const a=await b.observe('window.CANOPY_QA.frames().slice('+start+')')
  return {ms,...summarizedFrames(a),stats:(await b.snap()).stats}
}
async function desktop(){
  const b=browser('desktop')
  const result=run.desktop
  try{
    result.entry=await b.open()
    check('desktop clicked entry and actual game is active',(await b.snap()).active)
    await b.nonLocked()
    const start=(await b.snap()).pose
    if(['quick','all','desktop'].includes(scope)){
      await b.mark('entry')
      result.perf=await performanceSample(b)
      log('fixed entry benchmark',result.perf)
    }
    if(scope==='quick')return
    await b.input('click','nav [aria-label="Settings"]')
    await b.input('select','label.select-row:first-of-type select','Low')
    await b.input('click','button[aria-label="Close menu"]')
    await b.resize(640,400)
    const setting=await b.snap()
    check('gameplay uses repeatable Low preset after the Balanced benchmark',setting.quality==='Low',{quality:setting.quality})
    await b.input('click','canvas.world')
    await b.drag(255,5)
    check('desktop mouse drag steers camera',Math.abs(angle((await b.snap()).pose.yaw-start.yaw))>.4)
    await b.aim(start.yaw,-.12)
    const t=performance.now()
    let moved,held
    await b.input('keydown','ArrowUp')
    try{
      await b.waitFor(async()=>{
        const frame=await b.snap()
        held=frame.held
        if(Math.hypot(start.x-frame.pose.x,start.z-frame.pose.z)>.15){moved=frame.pose;return true}
        return false
      },'Desktop ArrowUp did not move while actually held',12000)
    }finally{await b.input('keyup','ArrowUp')}
    check('desktop ArrowUp moves player',moved,{before:start,after:moved,held})
    result.firstMoveMs=Math.round(performance.now()-t)
    await b.input('press','r')
    await delay(350)
    const recover=(await b.snap()).pose
    check('public return-to-entrance restores location',Math.hypot(start.x-recover.x,start.z-recover.z)<.15,{recover})
    if(!['kitchen','touch-coffee'].includes(scope)){
      await b.walk('lounge along west aisle',-1.78,-2.25,.29)
      await b.walk('stair approach',0,-1.48,.24)
      await b.walk('stair lip',0,-.42,.20)
      const down=await b.walk('stair lower landing',0,4.25,.31)
      check('descended stairs through collision-controlled walking',down.pose.y < -2.0,down.pose)
      await b.mark('lower-landing')
      const up=await b.walk('stair upper deck',0,-.43,.24)
      check('returned upstairs without reset or teleport',up.pose.y>-.35,up.pose)
      if(scope==='stairs')return
      await b.walk('approach west kitchen lane',-1.78,-2.42,.30)
    }
    await b.walk('west kitchen lane',-1.81,-4.85,.24)
    await b.walk('fridge aisle',-2.21,-5.31)
    let s=await b.act('fridge',/Open refrigerator/i)
    check('refrigerator opens by visible interaction',s.actions.fridgeOpen)
    s=await b.act('egg',/Take an egg/i)
    check('egg carried from open refrigerator',s.actions.hand==='egg')
    await b.walk('cooktop aisle',-1.13,-5.26)
    await b.act('pan',/Crack.*egg/i)
    check('egg transferred out of hand into pan',(await b.snap()).actions.hand==='empty')
    await b.mark('egg-pan-raw')
    await b.act('stove',/Switch cooktop on/i)
    const cooking=performance.now()
    const ready=async()=>await b.waitFor(async()=>{const q=await b.snap();return q.actions.egg==='cooked'&&q},'Egg never reached sunny serving state',380000)
    if(process.env.PLAYTEST_EGG_STYLE==='burnt'){
      await b.waitFor(async()=>{const q=await b.snap();return q.actions.egg==='burnt'},'Pan never scorched',400000)
      await b.walk('plate aisle',-.58,-5.27)
      if(mode==='baseline'){
        const burnt=await b.act('plate',/Serve.*egg/i,/Breakfast is ready/i)
        check('baseline falsely serves a scorched egg',burnt.actions.egg==='served')
        return
      }
      const discard=await b.act('plate',/Discard scorched egg/i,/discard/i)
      check('scorched egg discarded instead of serving',discard.actions.egg==='none')
      await b.walk('back to fridge',-2.21,-5.31)
      await b.act('egg',/Take an egg/i)
      await b.walk('cooktop retry',-1.13,-5.26)
      await b.act('pan',/Crack.*egg/i)
      await b.act('stove',/Switch cooktop on/i)
    }
    const cooked=await ready()
    result.cookWaitMs=Math.round(performance.now()-cooking)
    log('egg ready',cooked.actions)
    if(mode==='candidate'&&process.env.PLAYTEST_EGG_STYLE==='over-easy'){
      await b.act('pan',/Turn egg.*spatula/i)
      await b.waitFor(async()=>{const q=await b.snap();return q.actions.egg==='overeasy'},'Second side never cooked',120000)
      check('egg turned and cooked on its second side',true)
    }
    // Turn the burner off rather than leaving cooked breakfast over heat
    // while a software browser captures evidence or steers to the plate.
    await b.act('stove',/Switch cooktop off/i)
    check('set egg stays ready with cooktop off',!(await b.snap()).actions.heating)
    await b.target('pan')
    await b.mark('egg-pan-set')
    await b.walk('plate aisle',-.58,-5.27)
    await b.target('plate')
    await b.mark('egg-before-serving')
    s=await b.act('plate',/Serve.*egg/i,/breakfast|egg.*(?:ready|plated|served)/i)
    check('egg served through the real plate prompt',s.actions.egg==='served',s.actions)
    await b.mark('breakfast-plated')
    await b.walk('tap aisle',.32,-5.18)
    await b.act('tap',/Fill kettle/i)
    await b.walk('brew aisle',1.38,-5.20)
    await b.act('kettle',/Heat kettle/i)
    await b.waitFor(async()=>{const q=await b.snap();return q.actions.kettle==='hot'},'Water never became hot',155000)
    await b.walk('filter aisle',1.87,-5.26)
    if(mode==='candidate'){
      await b.act('filter',/Fit paper filter/i)
      await b.act('filter',/Scoop coffee grounds/i)
      await b.act('brewer',/Start coffee bloom/i)
      await b.waitFor(async()=>/Finish the pour/i.test(await b.observe('document.querySelector(".prompt")?.textContent??""')),'Bloom never completed',50000)
      await b.act('brewer',/Finish the pour/i)
    }else{
      await b.act('filter',/Set paper and grounds/i)
      await b.act('brewer',/Pour kettle over filter/i)
    }
    await b.waitFor(async()=>{const q=await b.snap();return q.actions.brew==='ready'},'Brew never became ready',145000)
    await b.act('brewer',/Pour coffee into mug/i)
    await b.walk('mug aisle',2.24,-5.27)
    await b.act('mug',/Take mug/i)
    check('finished coffee carried',(await b.snap()).actions.mug==='full'&&(await b.snap()).actions.hand==='mug')
    await b.mark('coffee-carried')
    if(scope==='touch-coffee'){
      await b.input('set','device','iPhone 12')
      const t=await touchDriver(b)
      try{
        const view=await b.observe('({w:innerWidth,h:innerHeight})')
        await t.gesture(Math.round(view.w*.72),Math.round(view.h*.43),0,12)
        const sip=await b.observe(`(()=>{const b=document.querySelector('button[aria-label="Sip coffee"]');if(!b)return null;const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`)
        if(mode==='baseline')check('baseline standing phone has no touch sip control',!sip)
        else{
          assert(sip,'Standing touch visitor cannot find Sip coffee')
          await t.tap(sip.x,sip.y)
          await b.waitFor(async()=>/Warm, a little bitter/i.test(await b.text()),'Touch sip did not show feedback')
          check('standing phone drinks through the visible touch button',(await b.snap()).actions.mug==='drunk')
        }
      }finally{t.close()}
      return
    }
    await b.walk('clear galley link',1.70,-4.38,.28)
    await b.walk('music desk entry',1.61,-2.46,.23)
    await b.act('desk',/Put mug on desk/i)
    check('coffee moved from hand to desk',(await b.snap()).actions.mugPlace==='desk')
    await b.act('desk',/Sit at music desk/i)
    check('player sat at real instrument desk',(await b.snap()).actions.seat==='desk')
    await b.byButton('Power keys')
    check('instrument powered on via its visible button',(await b.snap()).actions.instrument)
    await b.act('mug',/Take mug from desk/i)
    check('coffee carried at powered desk',(await b.snap()).actions.hand==='mug')
    await b.input('keydown','f')
    try{
      if(mode==='candidate')await b.waitFor(()=>b.observe(`document.querySelector('button[aria-label="Play F4"]')?.dataset.playing==='true'`),'F4 key never visibly showed playing',7000)
      await delay(365)
      check('plain F does not drink from the mug while playing the desk',(await b.snap()).actions.mug==='full')
    }finally{await b.input('keyup','f')}
    if(mode==='candidate'){
      await b.input('press','Shift+F')
      await b.waitFor(async()=>/Warm, a little bitter/i.test(await b.text()),'Candidate desk shortcut did not sip')
      check('Shift+F drinks at powered desk without stealing F4',(await b.snap()).actions.mug==='drunk')
      await b.input('press','Escape')
    }else{
      check('baseline desk conflict reproduced: F does not perform the promised sip',(await b.snap()).actions.mug==='full')
      await b.input('press','Escape')
      await b.input('press','f')
      await b.waitFor(async()=>/Warm, a little bitter/i.test(await b.text()),'Baseline standing sip did not work')
      check('baseline control: same F input really sips while standing',(await b.snap()).actions.mug==='drunk')
    }
    await b.input('press','p')
    await b.byButton('Recover to last safe spot')
    check('recovery menu returns active and preserves completed food',(await b.snap()).active&&(await b.snap()).actions.egg==='served')
  } catch(error){await b.mark('failure').catch(()=>{});throw error}
  finally{result.final=await b.snap().catch(()=>null);result.browserErrors=await b.errors().catch(()=>null);result.inputs=b.inputLog;await b.ab('close').catch(()=>{})}
}
// The CLI's tap is a click alias in Chromium and does not support canvas touch-drag.
// Use the SAME owned Linux browser's page for Input.dispatchTouchEvent only.
// This never evaluates event handlers, modifies game state, or reaches another browser.
async function touchDriver(b){
  const discovery=await b.ab('get','cdp-url')
  const address=new URL(discovery.url??discovery.cdpUrl??discovery.cdp_url)
  assert.equal(address.protocol,'ws:')
  assert(['127.0.0.1','localhost'].includes(address.hostname),'Refusing non-local debug connection')
  const ws=new WebSocket(address.href)
  const pending=new Map()
  let serial=0, sessionId
  ws.addEventListener('message',event=>{
    const data=JSON.parse(event.data),p=pending.get(data.id)
    if(!p)return
    pending.delete(data.id)
    clearTimeout(p.timer)
    if(data.error)p.reject(new Error(data.error.message))
    else p.ok(data.result)
  })
  await new Promise((ok,reject)=>{
    const timer=setTimeout(()=>reject(new Error('Debug socket did not open')),5000)
    ws.addEventListener('open',()=>{clearTimeout(timer);ok()},{once:true})
    ws.addEventListener('error',()=>{clearTimeout(timer);reject(new Error('Debug socket failed'))},{once:true})
  })
  function send(method,params={},attach=true){
    return new Promise((ok,reject)=>{
      const id=++serial
      const timer=setTimeout(()=>{pending.delete(id);reject(new Error(method+' timeout'))},25000)
      pending.set(id,{ok,reject,timer})
      ws.send(JSON.stringify({id,method,params,...(attach&&sessionId?{sessionId}:{})}))
    })
  }
  const targets=await send('Target.getTargets',{},false)
  const page=targets.targetInfos.filter(t=>t.type==='page'&&t.url===url.href)
  assert.equal(page.length,1,'Expected exactly one owned CANOPY mobile page')
  sessionId=(await send('Target.attachToTarget',{targetId:page[0].targetId,flatten:true},false)).sessionId
  const point=(x,y)=>[{x,y,id:1,radiusX:4,radiusY:4,force:.65}]
  async function tap(x,y){
    b.inputLog.push(['touch-tap',x,y])
    await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:point(x,y)})
    await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  }
  async function gesture(x,y,dx,dy,heldMs=0){
    b.inputLog.push(['touch-drag',x,y,dx,dy,heldMs])
    await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:point(x,y)})
    try{
      for(let i=1;i<=3;i++){await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:point(x+dx*i/3,y+dy*i/3)});await delay(45)}
      if(heldMs>0)await delay(heldMs)
    }finally{await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
  }
  return {gesture,tap,close:()=>ws.close()}
}
async function mobile(){
  const b=browser('mobile')
  const result=run.mobile
  try{
    result.entry=await b.open({mobile:true})
    result.viewport=await b.observe('({width:innerWidth,height:innerHeight,coarse:matchMedia("(pointer:coarse)").matches,maxTouch:navigator.maxTouchPoints})')
    check('mobile boot reports coarse-pointer touch emulation',result.viewport.coarse&&result.viewport.maxTouch>0,result.viewport)
    result.firstHelp=result.entry.entrySnapshot
    if(mode==='candidate') {
      check('phone visitor sees split walking and looking hint',/Left drag/i.test(result.firstHelp)&&/Right drag/i.test(result.firstHelp)&&/Tap prompt/i.test(result.firstHelp),result.firstHelp)
    } else {
      check('baseline phone issue reproduced: keyboard hint instead of touch split',/WASD move/i.test(result.firstHelp)&&!/Left drag/i.test(result.firstHelp),result.firstHelp)
    }
    const gestures=await touchDriver(b)
    try {
      const w=result.viewport.width,h=result.viewport.height
      if(mode==='candidate'){
        // Inspect the active public controls state, not the intentionally expiring hint.
        const scheme=()=>b.observe(`document.querySelector('main.canopy')?.dataset.controls`)
        await b.input('press','w')
        await b.waitFor(async()=>(await scheme())==='keys','Hybrid keyboard mode did not switch')
        await gestures.gesture(Math.round(w*.71),Math.round(h*.38),18,0)
        await b.waitFor(async()=>(await scheme())==='touch','Hybrid touch mode did not switch back')
        check('hybrid control mode follows actual keyboard and touch inputs',true)
      }
      await b.mark('entry')
      const before=(await b.snap()).pose
      const t=performance.now()
      await gestures.gesture(Math.round(w*.20),Math.round(h*.65),0,-65,1300)
      await delay(320)
      const moved=(await b.snap()).pose
      const meters=Math.hypot(before.x-moved.x,before.z-moved.z)
      result.firstMove={meters,ms:Math.round(performance.now()-t)}
      check('mobile left trusted touch drag moves feet',meters>.14,{before,moved,meters})
      await gestures.gesture(Math.round(w*.69),Math.round(h*.47),70,18)
      await delay(280)
      const looked=(await b.snap()).pose
      const yawDelta=angle(looked.yaw-moved.yaw)
      result.touchGain={yawDelta,pitchDelta:looked.pitch-moved.pitch}
      check('mobile right trusted touch drag rotates camera',Math.abs(yawDelta)>.08,result.touchGain)

    }finally{gestures.close()}
  }finally{result.final=await b.snap().catch(()=>null);result.browserErrors=await b.errors().catch(()=>null);result.inputs=b.inputLog;await b.ab('close').catch(()=>{})}
}
async function discovery(){
  const b=browser('discovery')
  const r=run.discovery
  try{
    r.entry=await b.open()
    const aid=await b.observe(`!!document.querySelector('button[aria-label="Field guide"]')`)
    if(mode==='baseline'){
      check('baseline first-time discovery: no optional guide or contextual wayfinding',!aid)
      await b.mark('onboarding')
      return
    }
    check('visitor finds an optional guide in normal HUD',aid)
    await b.input('click','nav [aria-label="Settings"]')
    await b.input('select','label.select-row:first-of-type select','Low')
    await b.input('click','button[aria-label="Close menu"]')
    await b.resize(640,400)
    await b.input('click','nav [aria-label="Field guide"]')
    // Read only menu labels and rendered directional cues, like a new player.
    const menu=await b.text()
    check('field guide offers real routes and not an automatic action',/Cook an egg/.test(menu)&&/Brew a coffee/.test(menu)&&/Walk downstairs/.test(menu)&&/you do the walking/.test(menu),menu)
    await b.input('click','.trail-list button:first-child')
    async function readCue(){
      return b.observe(String.raw`(()=>{const el=document.querySelector('.route');if(!el)return null;
        const txt=el.innerText, cue=el.querySelector('small')?.textContent||'';
        const rot=el.querySelector('path')?.getAttribute('transform')?.match(/rotate\((-?[0-9]+)/);
        const m=cue.match(/([0-9.]+) m/);
        const dot=document.querySelector('.trail-dot')?.getBoundingClientRect();
        const marker=dot?{x:dot.x+dot.width*.5-innerWidth*.5,y:dot.y+dot.height*.5-innerHeight*.5,h:innerHeight}:null;
        return {text:txt,cue,meters:m?Number(m[1]):null,turn:rot?Number(rot[1]):null,marker,prompt:document.querySelector('.prompt')?.innerText||''}})()`)
    }
    let cue=await b.waitFor(async()=>{const c=await readCue();return c?.meters!==null&&c?.turn!==null&&c},'Guide did not present a direction and distance',15000)
    const initial=cue
    let last, stagnant=0
    for(let i=0;i<28;i++){
      log('visible guide cue',cue)
      if(/Open refrigerator/i.test(cue.prompt)){
        await b.input('click','.prompt')
        await b.waitFor(async()=>/Take a fresh egg/i.test(await b.text()),'Guide did not advance after opening refrigerator',15000)
        check('first-time route using only HUD direction reaches refrigerator and advances on actual click',true)
        await b.mark('fridge-route')
        return
      }
      if(cue.turn===null)break
      if(Math.abs(cue.turn)>8)await b.drag(Math.round(Math.sign(cue.turn)*Math.min(185,Math.abs(cue.turn)*Math.PI/180/.0022)),0)
      else if(cue.marker&&/Look down|Look up|Aim/i.test(cue.cue)){
        const c=cue.marker,p=2*Math.tan(34*Math.PI/180)/c.h;
        await b.drag(Math.round(Math.atan(c.x*p)/.0022),Math.round(Math.atan(c.y*p)/.0022));
      }else if(/Look down/i.test(cue.cue))await b.drag(0,76)
      else if(/Look up/i.test(cue.cue))await b.drag(0,-76)
      else if(/Aim/i.test(cue.cue))await b.drag(0,35)
      else await b.hold('ArrowUp',cue.meters>2.3?3300:1700)
      await delay(470)
      cue=await readCue()
      if(!cue)break
      if(cue.cue===last)stagnant++;else stagnant=0
      if(stagnant>=4)break
      last=cue.cue
    }
    throw new Error('Visible guide did not lead to first object: '+JSON.stringify({initial,last:cue}))
  }catch(e){await b.mark('failure').catch(()=>{});throw e}
  finally{r.browserErrors=await b.errors().catch(()=>null);r.inputs=b.inputLog;await b.ab('close').catch(()=>{})}
}

try{
  const failures=[]
  for(const [name,runScenario] of [['desktop',desktop],['mobile',mobile],['discovery',discovery]]){
    if(scope===name||(scope==='all'&&name!=='discovery')||(['quick','stairs','kitchen','touch-coffee'].includes(scope)&&name==='desktop')){
      try{
        await runScenario()
        const browserErrors=run[name]?.browserErrors?.errors
        if(Array.isArray(browserErrors))check(name+' has no uncaught browser errors',browserErrors.length===0,browserErrors)
      }catch(error){failures.push(error);log(name+' failed',error.message)}
    }
  }
  if(failures.length)throw new AggregateError(failures,failures.map(e=>e.message).join('; '))
}catch(e){run.errors.push({message:e.message,stack:e.stack});throw e}
finally{await writeFile(resolve(out,'report.json'),JSON.stringify(run,null,2)+'\n');console.log('Evidence:',out)}
