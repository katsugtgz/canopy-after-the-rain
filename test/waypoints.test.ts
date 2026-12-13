import {expect,test} from 'bun:test'
import {trailBend} from '../src/guide'

test('guide gives nearby kitchen stations priority over transit markers',()=>{
 const near={x:-1.82,y:1.62,z:-4.53}
 const fridge={x:-2.41,y:1.196,z:-6.01}
 expect(trailBend(near,'breakfast',fridge)).toBeNull()
 expect(trailBend({...near,z:-3.21},'breakfast',fridge)).toMatchObject({x:-1.86,z:-5.26})
})
