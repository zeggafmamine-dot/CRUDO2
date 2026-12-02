import {recoverTile,cropAncestor} from './tile-recovery.js';
import {tileKey,memoryTile,diskTile,rememberTile,decodeTile,encodeTile} from './tile-cache.js';
import {getWaterMask,rasterLandMask} from './water-mask.js';
import {paintTile,readDem,bathymetryPixel,DEM} from './terrain-painter.js';
export {elevation,terrainColor,bathymetryPixel,paintTile} from './terrain-painter.js';
export const MAX_TILE_JOBS=4;
const SIZE=256;
const depthCache=new Map();
function bathymetry(C,x,y,z){
 if(z<=10)return Promise.resolve(null);
 const p=bathymetryPixel(x,y,z,0,0),key=p.z+'/'+p.x+'/'+p.y;
 if(depthCache.has(key))return depthCache.get(key);
 const task=Promise.resolve().then(()=>new C.Resource({url:DEM+key+'.png'}).fetchImage({preferImageBitmap:false,flipY:false,skipColorSpaceConversion:true})).then(image=>image?readDem(image):null).catch(()=>null);
 depthCache.set(key,task);
 if(depthCache.size>96)depthCache.delete(depthCache.keys().next().value);
 return task;
}

// Shared background painter. Four pending jobs at most; Cesium retries deferred tiles.
let worker=null, workerBroken=false, sequence=0;
const waiting=new Map();
function stopWorker(error){
 workerBroken=true;worker?.terminate();worker=null;
 for(const job of waiting.values()){clearTimeout(job.timer);job.reject(error);}
 waiting.clear();
}
function getWorker(){
 if(workerBroken||typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined'||typeof createImageBitmap!=='function')return null;
 if(!worker){
  try{
   worker=new Worker(new URL('./terrain-worker.js',import.meta.url),{type:'module'});
   worker.onmessage=({data})=>{
    const job=waiting.get(data.id);
    if(!job){data.image?.close();return;}
    waiting.delete(data.id);clearTimeout(job.timer);
    if(data.error)job.reject(new Error(data.error));else job.resolve({image:data.image,blob:data.blob});
   };
   worker.onerror=()=>stopWorker(new Error('No se pudo iniciar el trabajador de teselas'));
   worker.onmessageerror=()=>stopWorker(new Error('Error de comunicación del trabajador de teselas'));
  }catch(error){stopWorker(error);}
 }
 return worker;
}
const cancelled=(request,C)=>request&&request.state===C.RequestState.CANCELLED;
const inFlight=new Set();
async function renderInWorker(active,image,x,y,z,request,C){
 const bitmap=typeof ImageBitmap!=='undefined'&&image instanceof ImageBitmap?image:await createImageBitmap(image,{colorSpaceConversion:'none'});
 if(cancelled(request,C)||active!==worker){bitmap.close();throw new Error('Tesela cancelada o trabajador no disponible');}
 return new Promise((resolve,reject)=>{
  const id=++sequence;
  const timer=setTimeout(()=>stopWorker(new Error('Tiempo agotado generando teselas')),90000);
  waiting.set(id,{resolve,reject,timer});
  try{active.postMessage({id,image:bitmap,x,y,z},[bitmap]);}catch(error){clearTimeout(timer);waiting.delete(id);bitmap.close();reject(error);}
 });
}
export class CrudoTerrainImagery {
 constructor(C){
  this.C=C;this.pending=0;this.mask=null;this.recovered=0;this.onTileReady=null;
  this.tilingScheme=new C.WebMercatorTilingScheme();
  this.rectangle=this.tilingScheme.rectangle;
  this.tileWidth=SIZE;this.tileHeight=SIZE;this.minimumLevel=0;this.maximumLevel=13;
  this.errorEvent=new C.Event();this.hasAlphaChannel=false;this.ready=true;this.readyPromise=Promise.resolve(true);
  this.credit=new C.Credit('CRUDO · Elevaciones: <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noopener">Mapzen / Tilezen y proveedores de datos</a> · AWS Open Data · Máscara de agua: <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth</a> (dominio público)');
 }
 getTileCredits(){return undefined;}
 pickFeatures(){return undefined;}
 async loadDem(x,y,z){
  const url=DEM+z+'/'+x+'/'+y+'.png';
  // Native fetch first, then Cesium's image loader (also supports older browsers).
  let error;
  try{
   const response=await fetch(url,{signal:AbortSignal.timeout(12000)});
   if(!response.ok){const e=new Error('Elevación HTTP '+response.status);e.status=response.status;throw e;}
   const blob=await response.blob();
   return typeof createImageBitmap==='function'?await createImageBitmap(blob,{colorSpaceConversion:'none'}):await decodeTile(blob);
  }catch(e){error=e;if(e.status===404||e.status===403)throw e;}
  try{
   const image=await new this.C.Resource({url}).fetchImage({preferImageBitmap:false,flipY:false,skipColorSpaceConversion:true});
   if(image)return image;
  }catch(e){error=e;}
  throw error||Error('No se pudo descargar la elevación');
 }
 async paint(image,x,y,z,request,check){
  try{
   const active=getWorker();
   if(active){
    // Transfer a copy so a worker error can be recovered using the original.
    const copy=await createImageBitmap(image,{colorSpaceConversion:'none'});
    try{return await renderInWorker(active,copy,x,y,z,request,this.C);}
    catch(e){check();console.warn('CRUDO: trabajador de teselas, usando modo compatible',e);stopWorker(e);}
   }
   if(!this.mask)this.mask=getWaterMask().catch(e=>{this.mask=null;throw e;});
   const mask=await this.mask;check();
   await new Promise(resolve=>setTimeout(resolve,0));
   const land=rasterLandMask(mask,x,y,z);
   const needsDepth=z>10&&land.some(alpha=>alpha<255);
   const depth=needsDepth?await bathymetry(this.C,x,y,z):null;check();
   await new Promise(resolve=>setTimeout(resolve,0));
   const tile=paintTile(image,x,y,z,land,depth);
   return {image:tile,blob:!needsDepth||depth?await encodeTile(tile):null};
  }finally{image.close?.();}
 }
 requestImage(x,y,z,request){
  const key=tileKey(x,y,z),active=getWorker();
  if(inFlight.has(key)||inFlight.size>=(active?MAX_TILE_JOBS:1))return undefined;
  inFlight.add(key);this.pending++;
  const check=()=>{if(cancelled(request,this.C))throw new Error('Tesela cancelada');};
  return (async()=>{
   check();
   const cached=memoryTile(key)||await diskTile(key);
   check();
   if(cached){
    try{const image=await decodeTile(cached);this.onTileReady?.(false,x,y,z);return image;}catch{/* regenerate corrupt cache */}
   }
   const result=await recoverTile(x,y,z,{
    check,
    exact:async(tx,ty,tz)=>{
     const dem=await this.loadDem(tx,ty,tz);
     if(cancelled(request,this.C)){dem.close?.();check();}
     const rendered=await this.paint(dem,tx,ty,tz,request,check);
     rememberTile(key,rendered.blob);
     if(cancelled(request,this.C)){rendered.image?.close?.();check();}
     return rendered.image||await decodeTile(rendered.blob);
    },
    ancestor:async(p)=>{
     const parentKey=tileKey(p.x,p.y,p.z);
     const blob=memoryTile(parentKey)||await diskTile(parentKey);
     if(blob){
      let image;
      try{image=await decodeTile(blob);return cropAncestor(image,p);}
      catch{/* regenerate from coarse elevation */}finally{image?.close?.();}
     }
     // Repaint with the actual target coastline mask. Do not interpolate encoded
     // elevation RGB values because that corrupts the Terrarium encoding.
     const dem=await this.loadDem(p.x,p.y,p.z);
     let expanded;
     try{expanded=cropAncestor(dem,p,true);}finally{dem.close?.();}
     const rendered=await this.paint(expanded,x,y,z,request,check);
     return rendered.image||await decodeTile(rendered.blob);
    }
   });
   if(!result.exact)this.recovered++;
   this.onTileReady?.(!result.exact,x,y,z);
   return result.image;
  })().catch(error=>{
   if(!cancelled(request,this.C))console.warn('CRUDO: tesela '+z+'/'+x+'/'+y,error);
   throw error;
  }).finally(()=>{this.pending--;inFlight.delete(key);});
 }
}
