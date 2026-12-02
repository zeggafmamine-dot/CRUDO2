import {getWaterMask,rasterLandMask} from './water-mask.js';
// CRUDO's own non-photographic terrain palette. The downloaded PNGs encode
// elevation, not satellite pictures. Every visible tile is painted locally.
const SIZE=256, EARTH=40075016.68557849;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const sea=[21,52,68], shallow=[50,112,119], grass=[112,137,78], forest=[58,100,66], sand=[199,167,105], rock=[126,118,108], snow=[236,239,231];
const gaussian=(lon,lat,x,y,w,h)=>Math.exp(-(((lon-x)/w)**2+((lat-y)/h)**2));
function hash(x,y){
 let h=Math.imul(x,374761393)^Math.imul(y,668265263);
 h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;
}
function noise(x,y){
 const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
 const a=u*u*(3-2*u),b=v*v*(3-2*v);
 return (hash(i,j)*(1-a)+hash(i+1,j)*a)*(1-b)+(hash(i,j+1)*(1-a)+hash(i+1,j+1)*a)*b;
}
export function elevation(r,g,b){return r*256+g+b/256-32768;}
export function terrainColor(h,lon,lat,slope,light,grain,isWater=h<-2,depth=h){
 if(isWater){
  const c=mix(shallow,sea,smooth(15,2200,Math.max(0,-depth)));
  return c.map(v=>clamp(v+(light-0.65)*10+grain*2,0,255));
 }
 // Approximate climatic zones, never political territories.
 const aridity=Math.max(
 gaussian(lon,lat,13,24,36,13),gaussian(lon,lat,48,25,24,13),
 gaussian(lon,lat,135,-25,27,13),gaussian(lon,lat,-112,31,16,11),
 gaussian(lon,lat,-70,-25,9,15),gaussian(lon,lat,70,42,29,12),
 gaussian(lon,lat,21,-24,18,12));
 const tropical=1-smooth(8,28,Math.abs(lat));
 const wet=clamp(.24+.64*tropical+.25*noise((lon+180)*.09,(lat+90)*.09)-aridity*.55);
 let c=mix(grass,forest,wet);
 c=mix(c,sand,smooth(.25,.78,aridity));
 c=mix(c,rock,Math.max(smooth(1400,3400,h)*.8,smooth(.15,.7,slope)*.63));
 const snowLine=4800-4300*smooth(30,75,Math.abs(lat));
 c=mix(c,snow,Math.max(smooth(snowLine-250,snowLine+300,h),smooth(66,78,Math.abs(lat))));
 const shade=.72+.41*light;
 return c.map(v=>clamp(v*shade+grain*10,0,255));
}
export function bathymetryPixel(x,y,z,i,j){
 const level=Math.min(z,10),factor=2**(z-level);
 return {x:Math.floor(x/factor),y:Math.floor(y/factor),z:level,i:Math.floor(((x%factor)*SIZE+i)/factor),j:Math.floor(((y%factor)*SIZE+j)/factor)};
}
function readDem(image){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=SIZE;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0,SIZE,SIZE);
 const d=ctx.getImageData(0,0,SIZE,SIZE).data,dem=new Float32Array(SIZE*SIZE);
 for(let i=0;i<dem.length;i++)dem[i]=elevation(d[i*4],d[i*4+1],d[i*4+2]);
 return dem;
}
export function paintTile(image,x,y,z,landMask,parentDepth){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=SIZE;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 ctx.drawImage(image,0,0,SIZE,SIZE);
 const pixels=ctx.getImageData(0,0,SIZE,SIZE),d=pixels.data;
 const dem=new Float32Array(SIZE*SIZE);
 for(let i=0;i<dem.length;i++)dem[i]=elevation(d[i*4],d[i*4+1],d[i*4+2]);
 const world=SIZE*2**z,step=EARTH/world;
 const at=(i,j)=>dem[clamp(j,0,SIZE-1)*SIZE+clamp(i,0,SIZE-1)];
 for(let j=0;j<SIZE;j++){
  const gy=y*SIZE+j,lat=Math.atan(Math.sinh(Math.PI*(1-2*(gy+.5)/world)))*180/Math.PI;
  const meters=Math.max(.1,step*Math.cos(lat*Math.PI/180));
  for(let i=0;i<SIZE;i++){
   const gx=x*SIZE+i,lon=(gx+.5)/world*360-180,h=at(i,j);
   // Relief lighting from actual DEM gradients, with bounded exaggeration.
   const dx=(at(i+1,j)-at(i-1,j))/(2*meters),dy=(at(i,j+1)-at(i,j-1))/(2*meters);
   const slope=Math.hypot(dx,dy),ex=1.8;
   const light=clamp((.78+ex*(dx*.44+dy*.44))/Math.hypot(1,dx*ex,dy*ex));
   const grain=(noise(gx/9,gy/9)-.5)*.8+(hash(gx,gy)-.5)*.35;
   const index=j*SIZE+i,k=index*4,land=landMask[index]/255;
   let c;
   if(land>0)c=terrainColor(h,lon,lat,slope,light,grain,false);
   if(land<1){
    const p=bathymetryPixel(x,y,z,i,j);
    const depth=parentDepth?parentDepth[p.j*SIZE+p.i]:z<=10?h:-2200;
    // Depth only affects the blue shade; it can never turn water into land.
    const water=terrainColor(h,lon,lat,0,.65,0,true,depth);
    c=land===0?water:mix(water,c,land);
   }
   d[k]=c[0];d[k+1]=c[1];d[k+2]=c[2];d[k+3]=255;
  }
 }
 ctx.putImageData(pixels,0,0);return canvas;
}
const DEM='https://s3.amazonaws.com/elevation-tiles-prod/terrarium/';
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
export class CrudoTerrainImagery {
 constructor(C){
  this.C=C;this.mask=getWaterMask();this.mask.catch(()=>{});
  this.tilingScheme=new C.WebMercatorTilingScheme();
  this.rectangle=this.tilingScheme.rectangle;
  this.tileWidth=SIZE;this.tileHeight=SIZE;this.minimumLevel=0;this.maximumLevel=13;
  this.errorEvent=new C.Event();this.hasAlphaChannel=false;this.ready=true;this.readyPromise=Promise.resolve(true);
  this.credit=new C.Credit('CRUDO · Elevaciones: <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noopener">Mapzen / Tilezen y proveedores de datos</a> · AWS Open Data · Máscara de agua: <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth</a> (dominio público)');
 }
 getTileCredits(){return undefined;}
 pickFeatures(){return undefined;}
 requestImage(x,y,z,request){
  const resource=new this.C.Resource({url:DEM+z+'/'+x+'/'+y+'.png',request});
  const result=resource.fetchImage({preferImageBitmap:false,flipY:false,skipColorSpaceConversion:true});
  // Respect Cesium's request scheduler; undefined means retry later.
  if(!result)return undefined;
  return Promise.all([result,this.mask]).then(async([image,mask])=>{
   const land=rasterLandMask(mask,x,y,z);
   // Fetch the coarser bathymetry only on tiles that actually contain water.
   const depth=z>10&&land.some(alpha=>alpha<255)?await bathymetry(this.C,x,y,z):null;
   return paintTile(image,x,y,z,land,depth);
  });
 }
}
