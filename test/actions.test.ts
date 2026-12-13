import {expect,test} from 'bun:test'
import {Actions} from '../src/actions'
test('blocked egg, two breakfast cycles and an unattended cook are bounded',()=>{
 const a=new Actions(), step=()=>a.tick(.2)
 expect(a.action('egg')).toBe(false);step();a.action('fridge');step();a.action('egg');step();a.action('pan');step();a.action('stove')
 expect(a.state.egg).toBe('raw');a.tick(21);expect(a.state.egg).toBe('cooked')
 a.action('plate');expect(a.state.egg).toBe('served');step();a.action('plate');expect(a.state.egg).toBe('none')
 step();a.action('egg');step();a.action('pan');step();a.action('stove');a.tick(33)
 expect(a.state.egg).toBe('burnt');expect(a.state.heating).toBe(false)
})
test('coffee waits for water/filter, persists at desk, and only one mug is ever carried',()=>{
 const a=new Actions(), step=()=>a.tick(.2)
 expect(a.action('brewer')).toBe(false);step();a.action('tap');step();a.action('kettle');a.tick(7.1);a.action('filter');step();a.action('filter');step();a.action('brewer');a.tick(3.1);a.action('brewer')
 expect(a.state.brew).toBe('pouring');a.tick(5);a.action('mug');step();a.action('mug');a.tick(.3)
 expect(a.state.hand).toBe('mug');a.action('desk');expect(a.state.mugPlace).toBe('desk');expect(a.state.hand).toBe('empty')
 expect(a.mugAtDesk()).toBe(true);expect(a.mugAtDesk()).toBe(false);expect(a.sip()).toBe(true);expect(a.sip()).toBe(false)
})

test('a cup on the desk remains there when sitting and can be picked up via its own target',()=>{
 const a=new Actions()
 const act=(id:Parameters<Actions['action']>[0])=>{a.tick(.18);return a.action(id)}
 expect(act('mug')).toBe(true)
 expect(act('desk')).toBe(true);expect(a.state.mugPlace).toBe('desk')
 expect(act('desk')).toBe(true);expect(a.state.seat).toBe('desk');expect(a.state.mugPlace).toBe('desk')
 expect(act('mug')).toBe(true);expect(a.state.hand).toBe('mug');expect(a.state.mugPlace).toBe('carried')
 expect(a.stand()).toBe(true);expect(a.state.hand).toBe('mug')
})

test('context text and E agree when seated and aiming at a desk or a nearby control',()=>{
 const a=new Actions()
 expect(a.action('desk')).toBe(true)
 expect(a.prompt('desk')).toBe('Stand up')
 expect(a.willStand('desk')).toBe(true)
 expect(a.prompt(undefined)).toBe('Stand up')
 expect(a.willStand(undefined)).toBe(true)
 expect(a.prompt('keys')).toBe('Power instrument on')
 expect(a.willStand('keys')).toBe(false)
 a.stand()
 expect(a.prompt('desk')).toBe('Sit at music desk')
})
