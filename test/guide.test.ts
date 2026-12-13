import {expect,test} from 'bun:test'
import {Vector3} from 'three'
import {nextStep,wayfinding} from '../src/guide'
import {Actions} from '../src/actions'
test('the field guide follows actual progress and steers the player, never teleports',()=>{
 const play=new Actions()
 expect(nextStep('breakfast',play.state).id).toBe('fridge')
 play.action('fridge')
 expect(nextStep('breakfast',play.state).id).toBe('egg')
 play.tick(.2);play.action('egg')
 expect(nextStep('breakfast',play.state).id).toBe('pan')
 const eyes=new Vector3(0,1.62,0),counter=new Vector3(3,1,-3)
 expect(wayfinding(eyes,counter,0,0,false)).toEqual({turn:45,distance:'4.3 m',cue:'Turn right'})
 expect(wayfinding(eyes,counter,-Math.PI/4,0,false).cue).toBe('Walk ahead')
 expect(wayfinding(eyes,new Vector3(0,.9,-1.1),0,0,false).cue).toBe('Look down')
 expect(wayfinding(eyes,counter,-Math.PI/4,0,true).cue).toBe('In reach')
 expect(eyes.toArray()).toEqual([0,1.62,0])
})
