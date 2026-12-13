import { expect, test } from 'bun:test'
import { Actions } from '../src/actions'
import type { TargetId } from '../src/contracts'

function kitchen() {
 const a = new Actions()
 const use = (id: TargetId) => { a.tick(.17); return a.action(id) }
 return { a, use }
}

test('a sunny egg can be plated or turned once; switching the heat off pauses its second side',()=>{
 const {a,use}=kitchen()
 use('fridge');use('egg');use('pan');use('stove');a.tick(9.1)
 expect(a.prompt('plate')).toBe('Serve sunny-side egg')
 expect(a.prompt('pan')).toBe('Turn egg with spatula')
 expect(use('pan')).toBe(true)
 use('stove');a.tick(8)
 expect(use('plate')).toBe(false)
 expect(a.state.notice).toContain('heat')
 use('stove');a.tick(3.1)
 expect(a.prompt('plate')).toBe('Serve over-easy egg')
 expect(use('plate')).toBe(true); expect(a.state.egg).toBe('served')
 expect(a.state.heating).toBe(false)
})

test('a scorched egg cannot count as breakfast; clearing the pan unlocks a fresh egg',()=>{
 const {a,use}=kitchen()
 use('fridge');use('egg');use('pan');use('stove');a.tick(35)
 expect(a.prompt('plate')).toBe('Discard scorched egg')
 expect(use('plate')).toBe(true)
 expect(a.state.egg).toBe('none');expect(a.state.heating).toBe(false)
 expect(use('egg')).toBe(true)
})


test('a dry filter does not bloom; a wetted bed must rest before the second pour',()=>{
 const {a,use}=kitchen()
 expect(a.prompt('filter')).toBe('Fit paper filter');use('filter')
 expect(a.prompt('filter')).toBe('Scoop coffee grounds')
 expect(use('brewer')).toBe(false);expect(a.state.notice).toContain('grounds')
 use('filter');expect(use('brewer')).toBe(false);expect(a.state.notice).toContain('water')
 use('tap');use('kettle');a.tick(6.1);expect(a.prompt('brewer')).toBe('Start coffee bloom')
 expect(use('brewer')).toBe(true);expect(a.state.brew).toBe('blooming')
 expect(use('brewer')).toBe(false);expect(use('filter')).toBe(false)
 a.tick(3.1);expect(a.prompt('brewer')).toBe('Finish the pour')
 a.tick(12);expect(a.state.brew).toBe('bloomed')
 expect(use('brewer')).toBe(true);expect(a.state.brew).toBe('pouring')
 a.tick(5);expect(a.state.brew).toBe('ready')
 expect(use('brewer')).toBe(true);expect(a.state.mug).toBe('full')
 expect(a.prompt('filter')).toBe('Fit paper filter');expect(a.state.kettle).toBe('empty')
 expect(use('mug')).toBe(true);expect(a.sip()).toBe(true);expect(a.sip()).toBe(false)
})
