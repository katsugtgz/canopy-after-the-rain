import {useEffect,useRef,useState} from 'react'
import {analyzeImageFile} from './creation/image-input'
import {compileRecipe,describeScene,examples,photoRecipe,readScene,walkSurvey,type PX,type SceneSpec} from './creation/scheme'
import './creation/panel.css'
export type {SceneSpec} from './creation/scheme'
type Props={onCreate:(spec:SceneSpec)=>void,onCancel:()=>void}
export function CreateWorldPanel({onCreate,onCancel}:Props){
 const [tab,T]=useState<'text'|'photo'>('text'),[text,S]=useState(examples[0]),[seed,N]=useState('42'),[px,P]=useState<PX|null>(null),[preview,V]=useState(''),[name,F]=useState(''),[busy,B]=useState(false),[error,E]=useState(''),[spec,A]=useState<SceneSpec|null>(null),[orig,O]=useState<PX|null>(null),[entered,I]=useState(false)
 const task=useRef<AbortController|null>(null),photo=useRef<HTMLInputElement>(null),title=useRef<HTMLHeadingElement>(null)
 useEffect(()=>{title.current?.focus();return()=>task.current?.abort()},[])
 function resetPhoto(){task.current?.abort();task.current=null;P(null);O(null);V('');F('');B(false);A(null);E('');if(photo.current)photo.current.value=''}
 async function image(f?:File){if(!f)return;resetPhoto();const controller=new AbortController();task.current=controller;B(true);try{const r=await analyzeImageFile(f,controller.signal);if(!controller.signal.aborted){P(r.pixels);O(r.pixels);V(r.preview);F(r.w+' × '+r.h+' · local, not uploaded')}}catch(e){if(!controller.signal.aborted)E((e as Error).message)}finally{if(task.current===controller)B(false)}}
 function generate(){try{E('');const n=Number(seed);if(!seed.trim()||!Number.isSafeInteger(n)||n<0||n>4294967295)throw Error('Use an integer seed from 0 to 4294967295.');if(tab==='photo'&&!px)throw Error('Choose a local image first.');const s=tab==='text'?describeScene(text,n):compileRecipe(photoRecipe(px!,n));if(walkSurvey(s).reachable<180)throw Error('The route is obstructed. Adjust the input and try again.');A(s)}catch(e){E((e as Error).message);A(null)}}
 async function load(f?:File){if(!f)return;try{if(f.size>48000)throw Error('Scene manifest too large.');const s=readScene(await f.text());E('');A(s);N(String(s.seed));F('Imported local manifest · original photograph not required')}catch(e){E((e as Error).message)}}
 function download(){if(!spec)return;const u=URL.createObjectURL(new Blob([JSON.stringify(spec)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='canopy-scene-'+spec.seed+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1500)}
 const fix=(k:'horizon'|'openX',v:number)=>{P(old=>old?{...old,[k]:v}:null);A(null)}
 return <section className="canopy-creator" role="dialog" aria-modal="true" aria-labelledby="canopy-create-title" onPointerDown={e=>e.stopPropagation()} onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();onCancel()}}}>
 <div className="canopy-creator__head"><span>FIELDWORK / LOCAL STUDY</span><button type="button" aria-label="Close world creation" onClick={onCancel}>Close</button></div>
 <h2 id="canopy-create-title" tabIndex={-1} ref={title}>Create a world</h2><p>Describe a place, or let light and structure in a photograph suggest one. Everything stays on this device.</p>
 <div className="canopy-creator__tabs"><button type="button" aria-pressed={tab==='text'} onClick={()=>{T('text');A(null);E('')}}>Description</button><button type="button" aria-pressed={tab==='photo'} onClick={()=>{T('photo');A(null);E('')}}>Local photo</button></div>
 {tab==='text'?<><label>Description<textarea value={text} rows={3} maxLength={1400} onChange={e=>{S(e.target.value);A(null)}}/></label><label>Try a layout<select defaultValue="" onChange={e=>{if(e.target.value){S(e.target.value);A(null)}}}><option value="">Choose an example…</option>{examples.map(s=><option key={s}>{s}</option>)}</select></label><small>Rule-based: studio, courtyard, clearing or lake; lamp count, bench/desk side, stairs, hour and weather. It does not interpret every phrase.</small></>:<>
 <label>Local photograph<input ref={photo} type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>void image(e.target.files?.[0])}/></label><small>JPEG, PNG or WebP · 8 MiB maximum. Only a rough geometry approximation, not 3D recovery.</small>
 {preview&&px&&<><div className="canopy-creator__preview"><img src={preview} alt="Downsampled local photograph"/><span>{name}</span><button type="button" onClick={resetPhoto}>Remove photo</button></div>
 <label>Horizon height <input aria-label="Horizon height" type="range" min=".18" max=".82" step=".01" value={px.horizon} onChange={e=>fix('horizon',+e.target.value)}/></label><label>Open route center <input aria-label="Open route center" type="range" min=".12" max=".88" step=".01" value={px.openX} onChange={e=>fix('openX',+e.target.value)}/></label><button type="button" onClick={()=>{P(orig);A(null)}}>Restore measured layout</button></>}
 </>}
 <div className="canopy-creator__actions"><label>Seed<input type="number" min="0" max="4294967295" value={seed} onChange={e=>{N(e.target.value);A(null)}}/></label><button type="button" className="canopy-creator__primary" onClick={generate} disabled={busy}>{busy?'Reading photo…':'Generate layout'}</button></div>
 {error&&<p role="alert">{error}</p>}{spec&&<div className="canopy-creator__result" aria-live="polite"><h3>{spec.name}</h3><p>{spec.weather} · {Math.floor(spec.hour).toString().padStart(2,'0')}:{Math.round(spec.hour%1*60).toString().padStart(2,'0')} · {spec.objects.length} objects · route checked</p><small>{spec.assumptions.join(' ')}</small>
 <div className="canopy-creator__actions"><button className="canopy-creator__primary" type="button" disabled={entered} onClick={()=>{try{I(true);onCreate(spec)}catch(e){I(false);E((e as Error).message)}}}>Enter generated world</button><button type="button" onClick={download}>Save manifest</button></div></div>}
 <label className="canopy-creator__import">Reload saved manifest<input type="file" accept="application/json,.json" onChange={e=>void load(e.target.files?.[0])}/></label>
 </section>
}
