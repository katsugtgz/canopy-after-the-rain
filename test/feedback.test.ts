import {test,expect} from 'bun:test'
import {Actions} from '../src/actions'
import {stationCue} from '../src/station-cue'

test('reading an egg at the pan or switch distinguishes a cold pause, setting, holding, and real scorch risk',()=>{
 const a=new Actions(),s=a.state
 expect(stationCue(s,'pan')).toBeNull()
 a.action('fridge');a.tick(.2);a.action('egg');a.tick(.2);a.action('pan')
 expect(stationCue(s,'pan')?.line).toBe('Heat off')
 a.tick(.2);a.action('stove');a.tick(4.5)
 expect(stationCue(s,'pan')).toMatchObject({fraction:.5,line:'Setting · 5s'})
 expect(stationCue(s,'stove')).toEqual(stationCue(s,'pan'))
 a.tick(4.5);expect(stationCue(s,'plate')?.line).toBe('19s before scorching')
 a.action('stove');a.tick(60)
 expect(stationCue(s,'pan')?.line).toBe('Heat off · ready')
 a.action('stove');a.tick(14)
 expect(stationCue(s,'pan')).toMatchObject({warn:true,line:'5s before scorching'})
 a.action('pan');a.tick(1.5)
 expect(stationCue(s,'pan')).toMatchObject({fraction:.5,line:'Second side · 2s'})
 a.tick(1.5);a.action('plate')
 expect(stationCue(s,'plate')).toBeNull()
})
test('a pour is measured from the end of the bloom, not from zero; no leaking state to unrelated targets',()=>{
 const a=new Actions(),s=a.state
 a.action('tap');a.tick(.2);a.action('kettle');a.tick(3)
 expect(stationCue(s,'kettle')).toMatchObject({line:'Heating · 3s',fraction:.5})
 expect(stationCue(s,'fan')).toBeNull()
 a.action('filter');a.tick(.2);a.action('filter');a.tick(3);a.action('brewer')
 a.tick(1.5);expect(stationCue(s,'filter')).toMatchObject({line:'Bloom · 2s',fraction:.5})
 a.tick(1.5);a.action('brewer')
 expect(stationCue(s,'brewer')?.fraction).toBe(0)
 expect(stationCue(s,'brewer')?.line).toBe('Pouring · 5s')
 a.tick(2.5);expect(stationCue(s,'brewer')?.fraction).toBeCloseTo(.5)
 a.tick(2);expect(stationCue(s,'brewer')?.line).toBe('Draining · 1s')
 a.tick(.5);expect(stationCue(s,'brewer')).toBeNull()
})
test('the rail starts a listening moment. Repeat, departure or expiry returns to the unaltered mix',()=>{
 const a=new Actions(),s=a.state
 a.action('loop');a.tick(.2);a.action('headphones');a.tick(.2);a.action('rail')
 expect(a.prompt('rail')).toBe('Return to the room mix')
 expect(s.listen).toBeGreaterThan(0)
 a.tick(.2);a.action('rail');expect(s.listen).toBe(0)
 a.tick(.2);a.action('rail');a.tick(1)
 a.action('fan');expect(s.listen).toBe(0)
 a.tick(.2);a.action('rail');a.tick(9)
 expect(s.listen).toBe(0);expect(a.prompt('rail')).toBe('Listen to the valley')
 expect(s.loop).toBe(true);expect(s.headphones).toBe(true)
})
