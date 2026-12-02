import {getWaterMask,rasterLandMask} from './water-mask.js';
import {paintTile,readDem,bathymetryPixel,DEM} from './terrain-painter.js';
const depths=new Map();
function depthFor(x,y,z){
 const p=bathymetryPixel(x,y,z,0,0),key=p.z+'/'+p.x+'/'+p.y;
 if(depths.has(key))return depths.get(key);
 const task=(async()=>{
  try{
   const r=await fetch(DEM+key+'.png',{signal:AbortSignal.timeout(20000)});
   if(!r.ok)return null;
   const image=await createImageBitmap(await r.blob(),{colorSpaceConversion:'none'});
   try{return readDem(image);}finally{image.close();}
  }catch{return null;}
 })();
 depths.set(key,task);if(depths.size>96)depths.delete(depths.keys().next().value);
 return task;
}
self.onmessage=async({data:{id,image,x,y,z}})=>{
 try{
  const mask=await getWaterMask(),land=rasterLandMask(mask,x,y,z);
  const depth=z>10&&land.some(alpha=>alpha<255)?await depthFor(x,y,z):null;
  const tile=paintTile(image,x,y,z,land,depth);
  const output=tile.transferToImageBitmap();
  self.postMessage({id,image:output},[output]);
 }catch(error){self.postMessage({id,error:error.message||String(error)});}
 finally{image.close();}
};
