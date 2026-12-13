import type { Weather } from './contracts'
export const SCENES={
 cerah:{label:'Cerah · Blue hour',hour:5+5/60,weather:'clear',description:'Cool dawn, clear sky'},
 rays:{label:'Morning rays',hour:6.25,weather:'clear',description:'A light touch of sun'},
 rain:{label:'After rain',hour:5+5/60,weather:'drizzle',description:'Soft light, eave drips'},
} as const satisfies Record<string,{label:string;hour:number;weather:Weather;description:string}>
export type SceneName=keyof typeof SCENES
