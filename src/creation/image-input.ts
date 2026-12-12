import {analyzePixels,type PX} from './scheme'
export const MAX_PHOTO_BYTES=8*1024*1024, MAX_PIXELS=28_000_000
export function inspectImage(a:Uint8Array):{type:string,w:number,h:number}{
 const dv=new DataView(a.buffer,a.byteOffset,a.byteLength),S=(n:number,m:number)=>String.fromCharCode(...a.slice(n,n+m));let w=0,h=0,type=''
 if(a.length>=24&&a[0]===137&&S(1,3)==='PNG'&&S(12,4)==='IHDR'){type='image/png';w=dv.getUint32(16);h=dv.getUint32(20)}
 else if(a.length>=12&&a[0]===255&&a[1]===216){type='image/jpeg';let i=2;while(i+8<a.length){if(a[i++]!==255)continue;let t=a[i++];while(t===255&&i<a.length)t=a[i++];if(t===218||t===217)break;if(t===0||t===1||t>=208&&t<=215)continue;const len=dv.getUint16(i);if(len<2||i+len>a.length)break;if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(t)){h=dv.getUint16(i+3);w=dv.getUint16(i+5);break}i+=len}}
 else if(a.length>=30&&S(0,4)==='RIFF'&&S(8,4)==='WEBP'){type='image/webp';const k=S(12,4);if(k==='VP8X'){w=1+a[24]+256*a[25]+65536*a[26];h=1+a[27]+256*a[28]+65536*a[29]}else if(k==='VP8L'&&a[20]===47){w=1+(a[21]|((a[22]&63)<<8));h=1+((a[22]>>6)|(a[23]<<2)|((a[24]&15)<<10))}else if(k==='VP8 '&&a[23]===157&&a[24]===1&&a[25]===42){w=dv.getUint16(26,true)&0x3fff;h=dv.getUint16(28,true)&0x3fff}}
 if(!type||w<8||h<8||w>12000||h>12000||w*h>MAX_PIXELS)throw Error('Use a valid JPEG, PNG or WebP, 8–12,000 px per side and at most 28 MP.')
 return{type,w,h}
}
export async function analyzeImageFile(file:File,signal:AbortSignal):Promise<{pixels:PX,preview:string,w:number,h:number}>{
 if(!file||file.size<24||file.size>MAX_PHOTO_BYTES)throw Error('Choose a JPEG, PNG or WebP under 8 MiB.')
 const bytes=new Uint8Array(await file.arrayBuffer());signal.throwIfAborted();const meta=inspectImage(bytes);if(file.type&&file.type!==meta.type)throw Error('File contents do not match the selected image type.')
 const image=await createImageBitmap(new Blob([bytes],{type:meta.type}),{imageOrientation:'from-image'})
 try{signal.throwIfAborted();const w=image.width,h=image.height;if(w*h>MAX_PIXELS)throw Error('Image is too large.')
 const cv=document.createElement('canvas'),s=Math.min(1,120/Math.max(w,h));cv.width=Math.max(8,Math.round(w*s));cv.height=Math.max(8,Math.round(h*s));const ctx=cv.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('Local image decoding is unavailable.')
 ctx.drawImage(image,0,0,cv.width,cv.height);const pixels=analyzePixels(ctx.getImageData(0,0,cv.width,cv.height).data,cv.width,cv.height),preview=cv.toDataURL('image/jpeg',.73);cv.width=cv.height=1;return{pixels,preview,w,h}
 }finally{image.close()}
}
