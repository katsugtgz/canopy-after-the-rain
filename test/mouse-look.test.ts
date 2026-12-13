import { expect,test } from 'bun:test'
import { MouseLook } from '../src/mouse-look'

test('drag takes its origin from a new gesture, not the last pointer position before blur',()=>{
 const look=new MouseLook()
 look.start(1,150,60)
 expect(look.drag(1,162,58)).toEqual([12,-2])
 look.release()
 expect(look.drag(1,760,400)).toBeNull()
 look.start(2,759,399)
 expect(look.drag(2,761,397)).toEqual([2,-2])
 look.end(2)
 expect(look.drag(2,780,399)).toBeNull()
})

test('a lock denial leaves drag available; a cancelled request cannot grab the mouse later',()=>{
 const look=new MouseLook(),first=look.request()
 look.deny(first)
 expect(look.mode).toBe('unavailable')
 look.start(1,0,0)
 expect(look.drag(1,4,2)).toEqual([4,2])
 const second=look.request()
 look.release()
 expect(look.changed(true)).toBe(false)
 expect(look.mode).toBe('drag')
 const third=look.request()
 look.deny(second)
 expect(look.mode).toBe('pending')
 expect(third).not.toBe(second)
})

test('a fresh lock discards the transition delta and losing it clears relative look',()=>{
 const look=new MouseLook()
 look.request()
 expect(look.changed(true)).toBe(true)
 expect(look.relative(640,-300)).toBeNull()
 expect(look.relative(6,4)).toEqual([6,4])
 look.changed(false)
 expect(look.relative(6,4)).toBeNull()
 expect(look.mode).toBe('drag')
})
