import * as T from 'three'
import { seedNoise } from './weather/model'
import type { World } from './contracts'

/** A handful of warm pinlights hanging in the fern layer. Individual wingbeats
 * are intentionally not simulated: the low-frequency breathing never strobes. */
export function creekLights(world:World,seed:number){
 const points:number[]=[]
 for(let i=0;i<52;i++){
  const n=seed+i*4,x=seedNoise(n)*24-12,z=seedNoise(n+1)*14+3
  const ground=world.ground(x,z)
  if(ground==null||world.roof(x,z)!=null)continue
  points.push(x,ground+.58+seedNoise(n+2)*1.78,z)
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
 const uniforms={phase:{value:0},brightness:{value:0}}
 const material=new T.ShaderMaterial({
  uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`
   uniform float phase;
   varying float pulse;
   void main(){
    vec3 p=position;
    float t=phase*.59+p.x*7.2+p.z*.43;
    p+=vec3(.21*cos(t),.095*sin(t*1.7),.19*sin(t));
    pulse=.38+.62*smoothstep(-.84,.98,sin(t*1.6));
    vec4 eye=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*eye;
    gl_PointSize=clamp(68.*projectionMatrix[1][1]/max(1.,-eye.z),4.,24.);
   }`,
  fragmentShader:`
   uniform float brightness;
   varying float pulse;
   void main(){
    vec2 d=gl_PointCoord-.5;
    float rr=dot(d,d);
    float a=.28*exp(-16.*rr)+.92*exp(-260.*rr);
    gl_FragColor=vec4(1.,.89,.38,a*brightness*pulse);
   }`
 })
 const swarm=new T.Points(geometry,material)
 swarm.name='Creek • fireflies'
 swarm.visible=false
 return {swarm,update(t:number,insect:number,rain:number,motion:number){
  const glimmer=insect*Math.max(0,1-rain*1.55)*motion
  swarm.visible=points.length>0&&glimmer>.025
  uniforms.phase.value=t
  uniforms.brightness.value=glimmer
 },dispose(){geometry.dispose();material.dispose()}}
}
