import { test, expect } from 'bun:test'
import { describeScene, compileRecipe, readScene, walkSurvey, photoRecipe, analyzePixels } from '../src/creation/scheme'
import { weatherAt, clockWrap, sampleLight, transitionWeather } from '../src/weather/model'
test('offline route family, location constraints, safe route and independent geometry',()=>{
 const a=describeScene('A hillside studio at blue hour with two lamps, a desk left of the window and stairs down to wet grass.',7)
 const b=describeScene('A sunlit courtyard home with pale walls, a bench on the right and a central tree.',7)
 const c=describeScene('A foggy lakeside lookout at dusk with a sheltered table facing the water.',7)
 expect([a.family,b.family,c.family]).toEqual(['studio','courtyard','lake']);expect(a.weather).toBe('drying');expect(c.weather).toBe('fog')
 expect(a.objects.filter(o=>o.kind==='lamp')).toHaveLength(2);expect(a.objects.find(o=>o.kind==='desk')!.x).toBeLessThan(0)
 expect(b.objects.find(o=>o.kind==='bench')!.x).toBeGreaterThan(0);expect(b.objects.find(o=>o.kind==='tree')!.x).toBe(0)
 for(const s of [a,b,c]){expect(walkSurvey(s).reachable).toBeGreaterThan(180);expect(readScene(JSON.stringify(s))).toEqual(s)}
 expect(describeScene('A foggy lakeside lookout at dusk with a sheltered table facing the water.',7)).toEqual(c)
 expect(()=>readScene(JSON.stringify({...a,objects:[{kind:'javascript:alert(0)'}]}))).toThrow()
})
test('two local pixel arrangements produce distinct structure independent of filename and no retained image',()=>{
 const make=(horizon:number,edge:number)=>{const w=48,h=32,a=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){let i=(y*w+x)*4;const v=y<horizon?(x<edge?[27,42,38]:[130,173,216]):[75,106,53];a.set([...v,255],i)}return analyzePixels(a,w,h)}
 const a=make(10,9),b=make(22,32);expect(a.horizon).not.toBe(b.horizon);expect(a.openX).not.toBe(b.openX)
 const first=compileRecipe(photoRecipe(a,21)),second=compileRecipe(photoRecipe(b,21));expect(first.objects).not.toEqual(second.objects)
 expect(JSON.stringify(first)).not.toContain('base64');expect(()=>analyzePixels(new Uint8ClampedArray(0),32,32)).toThrow()
})
test('weather remains bounded across wrap, retains wetness and differentiates shelter',()=>{
 expect(clockWrap(-1)).toBe(23);expect(clockWrap(24)).toBe(0);expect(sampleLight(0)).toEqual(sampleLight(24))
 expect(sampleLight(12).sun).toBeGreaterThan(sampleLight(0).sun)
 let m={...weatherAt('clear'),wet:0,insideWet:0};for(let i=0;i<240;i++)m=transitionWeather(m,'downpour',0.1)
 expect(m.wet).toBeGreaterThan(m.insideWet);const next=transitionWeather(m,'clear',0.1);expect(next.wet).toBeGreaterThan(0.4);expect(next.rain).toBeLessThan(m.rain)
})

test('reject inherited or unsupported family names and oversized images',async()=>{
 const {inspectImage}=await import('../src/creation/image-input');const {loopSteps,noteHz}=await import('../src/audio');
 const r=describeScene('forest clearing',73).recipe;expect(()=>compileRecipe({...r,family:'constructor'} as never)).toThrow()
 const a=new Uint8Array(24);a.set([137,80,78,71,13,10,26,10]);a.set([73,72,68,82],12);const d=new DataView(a.buffer);d.setUint32(16,50000);d.setUint32(20,50000);expect(()=>inspectImage(a)).toThrow()
 expect(noteHz('A4')).toBe(440);expect(noteHz('C#4')).toBeCloseTo(noteHz('Db4')!);expect(noteHz('unmapped')).toBe(null);expect(loopSteps(57)).toHaveLength(16)
})
