// Independent physical geography mask (Natural Earth public domain, 1:10m).
// No administrative boundaries and no dependence on the DEM.
const BASE='https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/';
const SIZE=256;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function mercator(lon,lat){
 const r=clamp(lat,-85.0511287798066,85.0511287798066)*Math.PI/180;
 return [(lon+180)/360,(1-Math.asinh(Math.tan(r))/Math.PI)/2];
}
function compile(collection){
 if(collection.type!=='FeatureCollection'||!collection.features?.length)throw Error('Máscara geográfica vacía');
 const shapes=[];
 for(const f of collection.features){
  const g=f.geometry;if(!g)continue;
  const polygons=g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];
  for(const polygon of polygons){
   const path=new Path2D();let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
   // Natural Earth polygons are split at the antimeridian.
   for(const ring of polygon){
    if(ring.length<4)continue;
    for(let i=0;i<ring.length;i++){
     const [x,y]=mercator(ring[i][0],ring[i][1]);
     left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
     if(i===0)path.moveTo(x,y);else path.lineTo(x,y);
    }
    path.closePath();
   }
   if(Number.isFinite(left))shapes.push({path,left,top,right,bottom});
  }
 }
 if(!shapes.length)throw Error('Máscara sin polígonos');
 return shapes;
}
async function load(name){
 const response=await fetch(BASE+name+'.geojson',{signal:AbortSignal.timeout(45000)});
 if(!response.ok)throw Error('Natural Earth HTTP '+response.status);
 return compile(await response.json());
}
let pending;
export function getWaterMask(){
 if(!pending)pending=Promise.all([load('ne_10m_land'),load('ne_10m_lakes')]).then(([land,lakes])=>({land,lakes})).catch(error=>{pending=null;throw error;});
 return pending;
}
export function rasterLandMask(mask,x,y,z){
 const canvas=typeof document==='undefined'?new OffscreenCanvas(SIZE,SIZE):document.createElement('canvas');canvas.width=canvas.height=SIZE;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 const n=2**z,scale=SIZE*n;
 const bounds={left:x/n,right:(x+1)/n,top:y/n,bottom:(y+1)/n};
 ctx.setTransform(scale,0,0,scale,-x*SIZE,-y*SIZE);
 const draw=shapes=>{
  for(const s of shapes){
   if(s.left>bounds.right||s.right<bounds.left||s.top>bounds.bottom||s.bottom<bounds.top)continue;
   ctx.fill(s.path,'evenodd');
  }
 };
 ctx.fillStyle='#fff';draw(mask.land);
 ctx.globalCompositeOperation='destination-out';draw(mask.lakes);
 const rgba=ctx.getImageData(0,0,SIZE,SIZE).data,land=new Uint8Array(SIZE*SIZE);
 for(let i=0;i<land.length;i++)land[i]=rgba[4*i+3];
 return land;
}
