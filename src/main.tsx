import { Component,Suspense,lazy,useEffect,useRef,useState } from 'react'
import type { ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import type { Scene } from 'three'
import type { SceneSpec } from './creation/scheme'
import type { Quality,Weather,World } from './contracts'
import { HAS_FLAGSHIP, QUALITY, Runtime, buildFlagship, initialSettings } from './runtime'
import type { Hud } from './runtime'
import {BIND_LABEL,DEFAULT_KEYS,KEY_CHOICES,PRIMARY_KEYS,canBind,keyName,remap} from './bindings'
import './style.css'

type LocalBuilder=(scene:Scene,spec:SceneSpec)=>World
type LabProps={onCreate:(spec:SceneSpec,builder:LocalBuilder)=>void,onCancel:()=>void}
const Lab=lazy(async ()=>{
 const [{CreateWorldPanel},{createGeneratedWorld}]=await Promise.all([import('./CreateWorldPanel'),import('./generated-world')])
 return {default:({onCreate,onCancel}:LabProps)=><CreateWorldPanel onCreate={s=>onCreate(s,createGeneratedWorld)} onCancel={onCancel}/>}
})
function LabWait({onCancel,message}:{onCancel:()=>void;message:string}){
 return <section className="panel" role="dialog" aria-label="World lab"><header><h2>World lab</h2></header><p role="status">{message}</p><button onClick={onCancel}>Back to the current world</button></section>
}
class LabBoundary extends Component<{onCancel:()=>void;children:ReactNode},{failed:boolean}>{
 state={failed:false}
 static getDerivedStateFromError(){return {failed:true}}
 render(){return this.state.failed?<LabWait onCancel={this.props.onCancel} message="The local creation module could not load. The current world is unchanged."/>:this.props.children}
}
const TIMES=[['Before dawn',4.5],['Subuh',5+5/60],['Sunrise',6.25],['After rain',9.5],['High sun',12.5],['Late afternoon',16.5],['Senja',17+35/60],['Last blue',18+1/3],['Night',22]] as const
const WEATHER:Record<Weather,string>={clear:'Clear',broken:'Broken cloud',overcast:'Overcast',fog:'Valley fog',drizzle:'Light rain',downpour:'Downpour',storm:'Thunderstorm',drying:'Drying'}
const MUSIC=['C4','D4','E4','F4','G4','A4','B4','C5']
type Menu='pause'|'time'|'weather'|'settings'|'create'|'help'|null
const fmt=(n:number)=>String(n).padStart(2,'0')
const hour=(h:number)=>fmt(Math.floor(Math.round(h*60)/60)%24)+':'+fmt(Math.round(h*60)%60)
const WEATHER_TEXT:Record<Weather,string>={clear:'Open sky',broken:'Moving light',overcast:'Soft shade',fog:'Mist in the folds',drizzle:'Roof and leaves',downpour:'Heavy canopy rain',storm:'Thunder farther out',drying:'Residual eave drips'}
function Icon({name}:{name:'clock'|'weather'|'volume'|'mute'|'settings'|'help'|'leaf'}){
 const paths={clock:'M12 7v5l3 2 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',weather:'M6 15h12a3 3 0 0 0 .5-6 6 6 0 0 0-11-1A3.5 3.5 0 0 0 6 15Zm2 3-1 2m6-2-1 2m6-2-1 2',volume:'M4 9v6h4l5 4V5L8 9H4Zm12 0a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10',mute:'M4 9v6h4l5 4V5L8 9H4Zm12 1 5 5m0-5-5 5',settings:'M4 6h16M4 12h16M4 18h16M8 3v6m8 0v6m-7 0v6',help:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-11-3a2.2 2.2 0 1 1 3.4 1.9c-1 .6-1.4 1.1-1.4 2.1m0 3h.01',leaf:'M5 18C4 9 10 5 19 5c-1 8-5 14-14 13Zm0 1c3-4 6-6 10-9'}
 return <svg viewBox="0 0 24 24" aria-hidden="true"><path d={paths[name]} /></svg>
}
function App(){
 const canvas=useRef<HTMLCanvasElement>(null),engine=useRef<Runtime|null>(null)
 const [hud,setHud]=useState<Hud|null>(null),[menu,setMenu]=useState<Menu>(null),[entered,setEntered]=useState(false),[error,setError]=useState('')
 const [options,setOptions]=useState(initialSettings)
 const [learned,setLearned]=useState(false)
 const launch=useRef<HTMLButtonElement>(null),close=useRef<HTMLButtonElement>(null)
 const onOpen=(page:Menu)=>{if(page&&engine.current){setOptions({...engine.current.settings});engine.current.pause()}setMenu(page)}
 useEffect(()=>{
  if(!canvas.current)return
  try{
   const game=new Runtime(canvas.current,setHud,page=>{if(engine.current){setOptions({...engine.current.settings});engine.current.pause()}setMenu(page)})
   engine.current=game
   return()=>{game.dispose();engine.current=null}
  }catch(e){setError(e instanceof Error?e.message:'Could not open WebGL2.')}
 },[])
 useEffect(()=>{
  if(menu)close.current?.focus({preventScroll:true})
  const onEscape=(e:KeyboardEvent)=>{
   if(e.key==='Escape'&&menu){
    const input=e.target instanceof HTMLElement&&e.target.matches('input,textarea,select')
    if(input)return
    e.preventDefault();setMenu(null);if(entered)engine.current?.go(false);else launch.current?.focus()
   }
  }
  window.addEventListener('keydown',onEscape)
  return()=>window.removeEventListener('keydown',onEscape)
 },[menu,entered])
 useEffect(()=>{
  if(!entered)return
  const id=window.setTimeout(()=>setLearned(true),18000)
  return()=>window.clearTimeout(id)
 },[entered])
 const start=()=>{setEntered(true);setMenu(null);engine.current?.go()}
 const dismiss=()=>{setMenu(null);if(entered)engine.current?.go(false);else launch.current?.focus({preventScroll:true})}
 const change=<K extends keyof typeof options>(key:K,value:(typeof options)[K])=>{
  engine.current?.set(key,value);setOptions(prev=>({...prev,[key]:value}))
 }
 const create=(spec:SceneSpec,build:LocalBuilder)=>{
  if(!engine.current)throw new Error('The current world is not ready.')
  engine.current.load(scene=>build(scene,spec),spec.seed,spec.name)
  change('hour',spec.hour);change('weather',spec.weather)
  setMenu(null);setEntered(true);engine.current.go(false)
 }
 const original=()=>{
  engine.current?.load(buildFlagship,39641,'After the Rain');change('hour',5+5/60);change('weather','drizzle');dismiss()
 }
 const key=(label:string,value:string)=><div className="control" key={label}><kbd>{label}</kbd><span>{value}</span></div>
 return <main className="canopy" style={{'--ui-scale':options.scale} as React.CSSProperties}>
  <canvas ref={canvas} className="world" aria-label="First-person Canopy world" tabIndex={menu?-1:0}/>
  {error||hud?.lost?<section className="error-card" role="alert"><p className="eyebrow">Canopy / Local</p><h1>{hud?.lost?'Graphics paused':'WebGL2 unavailable'}</h1><p>{hud?.lost?'The browser lost its graphics context. This view resumes if the context is restored.':error}</p><button onClick={()=>location.reload()}>Reload the world</button></section>:null}
  {!entered&&!error&&!menu&&<section className="entry" aria-label="Enter Canopy">
   <div className="wordmark"><Icon name="leaf"/><span>CANOPY</span><span className="wordmark-line"/></div>
   <div className="edition">01 / The hillside retreat</div>
   <h1>After<br/>the Rain<span>.</span></h1>
   <p>An open house in the canopy.<br/>The valley is waking up.</p>
   <div className="entry-actions">
    <button className="primary" ref={launch} onClick={start} disabled={!hud?.ready}>Enter the house <span aria-hidden="true">↗</span></button>
    <button className="secondary" onClick={()=>onOpen('create')}>Create a world</button>
   </div>
   {!HAS_FLAGSHIP&&<small className="draft-stamp">Integration preview · temporary geometry</small>}
   <button className="entry-settings icon" aria-label="Settings" onClick={()=>onOpen('settings')}><Icon name="settings"/></button>
  </section>}
  {entered&&!hud?.hidden&&!menu&&!error&&<>
   <aside className="world-stamp"><Icon name="leaf"/><span>{hud?.namedWorld??'After the Rain'}</span></aside>
   <span className={hud?.target?"reticle reticle--ready":"reticle"} aria-hidden="true"/>
   {hud?.finder&&<aside className="finder" aria-label="Optical viewfinder">
    <i/><i/><i/><i/><div className="lens-readout"><span>W</span><progress max="5.2" value={hud.mag}/><span>T</span><strong>{hud.mag.toFixed(1)}×</strong><span>{Math.round(hud.mag*24)} mm</span></div>
   </aside>}
   {hud?.target&&<button className="prompt" onClick={()=>engine.current?.interact()}><kbd>{keyName(options.keys.interact)}</kbd><span>{hud.target}</span></button>}
   {hud?.notice&&<p className="notice" role="status">{hud.notice}</p>}
   {!learned&&!hud?.seat&&!hud?.target&&<div className="hints"><span>{(['forward','left','back','right'] as const).map(k=>keyName(options.keys[k])).join('')} move</span><span>{hud?.locked?'Mouse look':'Drag to look'}</span><span>{keyName(options.keys.interact)} interact</span><span>{keyName(options.keys.zoom)} zoom</span></div>}
   {hud?.seat==='desk'&&<div className="instrument">
    <button onClick={()=>engine.current?.toggleInstrument()}>{hud.instrument?'Keys on':'Power keys'}</button>
    <div className="pads">{MUSIC.map((note,index)=><button key={note} type="button" aria-label={'Play '+note} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();engine.current?.pressNote(note,true)}}} onKeyUp={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();engine.current?.pressNote(note,false)}}} onBlur={()=>engine.current?.pressNote(note,false)} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);engine.current?.pressNote(note,true)}} onPointerUp={()=>engine.current?.pressNote(note,false)} onPointerCancel={()=>engine.current?.pressNote(note,false)} onLostPointerCapture={()=>engine.current?.pressNote(note,false)}>{'ASDFGHJK'[index]}</button>)}</div>
    <button onClick={()=>engine.current?.cycleLoop()}>{hud.loop?'Stop loop':'Start loop'}</button>
    {hud.hand==='mug'&&<button onClick={()=>engine.current?.sip()}>Sip mug</button>}
   </div>}
   <nav className="dock" aria-label="Game controls">
    <button onClick={()=>onOpen('time')} aria-label="Time"><Icon name="clock"/><span>{hour(hud?.hour??5+5/60)}</span></button>
    <button onClick={()=>onOpen('weather')} aria-label="Weather"><Icon name="weather"/><span>{WEATHER[hud?.weather??'drizzle']}</span></button>
    <button onClick={()=>change('muted',!hud?.muted)} aria-label={hud?.muted?'Unmute':'Mute'}><Icon name={hud?.muted?'mute':'volume'}/></button>
    <button onClick={()=>onOpen('settings')} aria-label="Settings"><Icon name="settings"/></button>
    <button onClick={()=>onOpen('pause')} aria-label="Pause menu">Ⅱ</button>
   </nav>
   <aside className="touch-controls"><button aria-label="Zoom out" onClick={()=>engine.current?.lensNudge(-100)}>−</button><button aria-label="Zoom in" onClick={()=>engine.current?.lensNudge(100)}>+</button></aside>
  </>}
  {menu==='create'&&<LabBoundary onCancel={dismiss}><Suspense fallback={<LabWait onCancel={dismiss} message="Opening the local creation tools…"/>}><Lab onCreate={create} onCancel={dismiss}/></Suspense></LabBoundary>}
  {menu&&menu!=='create'&&<section className="panel" role="dialog" aria-label={menu} aria-modal="false">
   <header><div><p className="eyebrow">CANOPY / {hud?.namedWorld??'After the Rain'}</p>
   <h2>{({pause:'Take a breath',time:'Light and time',weather:'Weather',settings:'Settings',help:'Controls'})[menu]}</h2></div>
   <button className="icon dismiss" aria-label="Close menu" ref={close} onClick={dismiss}>×</button></header>
   {menu==='pause'&&<div className="list">
    <button className="primary" onClick={start}>Resume walking <span aria-hidden="true">↗</span></button>
    <button onClick={()=>setMenu('create')}>Create a world</button>
    <button onClick={original}>Return to After the Rain</button>
    <button onClick={()=>{engine.current?.resetToEntry();dismiss()}}>Return to the entrance</button>
    <button onClick={()=>{engine.current?.reset();dismiss()}}>Recover to last safe spot</button>
    <button onClick={()=>setMenu('settings')}>Settings</button><button onClick={()=>setMenu('help')}>Controls</button>
   </div>}
   {menu==='time'&&<>
    <p className="panel-note">Time in the retreat. Food, music and position stay as they were.</p>
    <label className="range">Local scene time <output>{hour(options.hour)}</output><input aria-label="Local scene time" type="range" min={0} max={23.9833} step={1/60} value={options.hour} onChange={e=>change('hour',Number(e.target.value))}/></label>
    <div className="preset-grid">{TIMES.map(([name,h])=><button key={name} onClick={()=>change('hour',h)}><span>{name}</span><small>{hour(h)}</small></button>)}</div>
    <label className="check"><input type="checkbox" checked={options.cycling} onChange={e=>change('cycling',e.target.checked)}/> 24-minute day cycle</label>
   </>}
   {menu==='weather'&&<>
    <p className="panel-note">Simulated on this device. Nothing is sent or retrieved.</p>
    <div className="preset-grid">{(Object.keys(WEATHER) as Weather[]).map(v=><button key={v} aria-pressed={options.weather===v} onClick={()=>change('weather',v)}><span>{WEATHER[v]}</span><small>{WEATHER_TEXT[v]}</small></button>)}</div>
    <label className="check"><input type="checkbox" checked={options.noFlash} onChange={e=>change('noFlash',e.target.checked)}/> Disable flashes</label>
   </>}
   {menu==='settings'&&<>
    <label className="select-row">Image quality <select value={options.quality} onChange={e=>change('quality',e.target.value as Quality)}>{Object.keys(QUALITY).map(q=><option key={q}>{q}</option>)}</select></label>
    <p className="panel-note">{QUALITY[options.quality].description}</p>
    {(['baseFov','motion','sensitivity','scale'] as const).map((v,i)=><label key={v} className="range">{['Base vertical field of view','Walk bob','Look sensitivity','Interface scale'][i]}<output>{i===0?options[v]+'°':Math.round(options[v]*100)+'%'}</output><input type="range" min={[55,0,.35,.85][i]} max={[86,1.5,2.3,1.3][i]} step={i===0?1:.05} value={options[v]} onChange={e=>change(v,Number(e.target.value))}/></label>)}
    <label className="check"><input type="checkbox" checked={options.invert} onChange={e=>change('invert',e.target.checked)}/> Invert vertical look</label>
    <label className="check"><input type="checkbox" checked={options.captions} onChange={e=>change('captions',e.target.checked)}/> Captions and action feedback</label>
    <label className="check"><input type="checkbox" checked={options.muted} onChange={e=>change('muted',e.target.checked)}/> Mute</label>
    <details className="prefs"><summary>Independent sound levels</summary>
    {(['master','weatherVolume','music'] as const).map((v,i)=><label key={v} className="range">{['Master','Weather','Music'][i]}<output>{Math.round(options[v]*100)+'%'}</output><input type="range" min={0} max={1} step={.05} value={options[v]} onChange={e=>change(v,Number(e.target.value))}/></label>)}
    </details>
    <details className="prefs"><summary>Movement and action keys</summary>
     <p className="panel-note">Arrow keys always work outside typing. The instrument uses its own keys while playing.</p>
     {PRIMARY_KEYS.map(binding=><label key={binding} className="select-row">{BIND_LABEL[binding]}<select value={options.keys[binding]} onChange={e=>change('keys',remap(options.keys,binding,e.target.value))}>
      {KEY_CHOICES.filter(code=>canBind(binding,code)).map(code=><option key={code} value={code}>{keyName(code)}</option>)}
     </select></label>)}<button onClick={()=>change('keys',{...DEFAULT_KEYS})}>Reset key bindings</button>
    </details>
    <div className="list"><button onClick={()=>setMenu('help')}>Keyboard and touch controls</button></div>
   </>}
   {menu==='help'&&<div className="controls">
    {key((['forward','left','back','right'] as const).map(k=>keyName(options.keys[k])).join(''),'Walk. Shift for a brisk pace.')}{key('Look','Move the mouse; drag if pointer lock is unavailable.')}{key(keyName(options.keys.interact),'Interact at the center; stand when resting.')}{key(keyName(options.keys.zoom)+' / RMB','Hold the optical lens to 5.2×. Wheel or +/− sets zoom. 0 resets.')}
    {key('V / H','Viewfinder / hide overlays.')}{key('F','Sip a carried mug.')}{key('P / Esc','Pause or leave a seat.')}{key('T / G / M','Time / weather / mute.')}{key('R','Return safely to the entrance.')}
    {key('Touch','Move on the left, look on the right, tap the action prompt.')}
   </div>}
  </section>}
 </main>
}
const root=document.getElementById('root')
if(!root)throw new Error('Missing root element.')
createRoot(root).render(<App/>)
