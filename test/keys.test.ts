import {expect,test} from 'bun:test'
import {Keybed,recipeSeconds} from '../src/performance'
test('a piano key stays active while another input holds it; leaving the bench silences every note',()=>{
 const events:string[]=[]
 const keys=new Keybed((note,on)=>events.push(note+(on?'+':'-')))
 keys.press('KeyF','F4')
 keys.press('pointer:F4','F4')
 expect(keys.active).toEqual(['F4'])
 keys.release('KeyF')
 expect(keys.active).toEqual(['F4'])
 keys.press('KeyA','C4')
 keys.clear();keys.release('pointer:F4')
 expect(keys.active).toEqual([])
 expect(events).toEqual(['F4+','C4+','F4-','C4-'])
})
test('kitchen timers do not crawl on modest frame rates or jump after a suspended frame',()=>{
 let seconds=0
 for(let i=0;i<45;i++)seconds+=recipeSeconds(.2)
 expect(seconds).toBeCloseTo(9,6)
 expect(recipeSeconds(90)).toBeLessThanOrEqual(.5)
 expect(recipeSeconds(0)).toBe(0)
})
