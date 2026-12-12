import {test,expect} from 'bun:test'
import {DEFAULT_KEYS, remap, movement, keyName} from '../src/bindings'

test('primary movement, interaction and temporary zoom bindings exchange without dropping a previous action',()=>{
 const left=remap(DEFAULT_KEYS,'left','KeyD')
 expect(left).toEqual({...DEFAULT_KEYS,left:'KeyD',right:'KeyA'})
 expect(DEFAULT_KEYS.left).toBe('KeyA')
 expect(remap(left,'zoom','KeyM')).toBe(left)
 expect(remap(left,'zoom','KeyQ').zoom).toBe('KeyQ')
 expect(remap(left,'interact','KeyA')).toBe(left)
})
test('arrow accessibility and an independent brisk modifier survive remapping',()=>{
 const keys=remap(DEFAULT_KEYS,'forward','KeyN')
 expect(movement(new Set(['KeyW']),keys)).toEqual({side:0,forward:0,brisk:false})
 expect(movement(new Set(['KeyN','ArrowRight','ShiftRight']),keys)).toEqual({side:1,forward:1,brisk:true})
 expect(movement(new Set(['ArrowUp','KeyN']),keys).forward).toBe(1)
 expect(keyName('KeyN')).toBe('N')
})
