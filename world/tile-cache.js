// Version the rendered tiles whenever the palette, DEM or mask changes.
export const TILE_VERSION='terrain-v1';
export const RAM_LIMIT=500;
export const DISK_LIMIT=2*1024**3;
export const tileKey=(x,y,z)=>TILE_VERSION+'/'+z+'/'+x+'/'+y;
export class TileLRU {
 constructor(limit=RAM_LIMIT){this.limit=limit;this.items=new Map();}
 get(key){const value=this.items.get(key);if(value===undefined)return;this.items.delete(key);this.items.set(key,value);return value;}
 put(key,value){this.items.delete(key);this.items.set(key,value);while(this.items.size>this.limit)this.items.delete(this.items.keys().next().value);}
}
const ram=new TileLRU();
let opening;
function database(){
 if(typeof indexedDB==='undefined')return Promise.resolve(null);
 if(!opening)opening=new Promise(resolve=>{
  try{
   const r=indexedDB.open('crudo2-rendered-tiles',1);
   r.onupgradeneeded=()=>{
    const db=r.result;
    const tiles=db.createObjectStore('tiles',{keyPath:'key'});tiles.createIndex('accessed','accessed');
    db.createObjectStore('meta');
   };
   r.onsuccess=()=>{const db=r.result;db.onversionchange=()=>{db.close();opening=null;};resolve(db);};
   r.onerror=r.onblocked=()=>resolve(null);
  }catch{resolve(null);}
 });
 return opening;
}
export function memoryTile(key){return ram.get(key);}
async function readDiskTile(key){
 const db=await database();if(!db)return;
 return new Promise(resolve=>{
  try{
   const tx=db.transaction('tiles','readwrite'),s=tx.objectStore('tiles'),r=s.get(key);
   r.onsuccess=()=>{
    const row=r.result;
    if(!row?.blob||!(row.blob.size>0)){resolve(undefined);return;}
    ram.put(key,row.blob);resolve(row.blob);
    if(Date.now()-row.accessed>60000)s.put({...row,accessed:Date.now()});
   };
   r.onerror=()=>resolve(undefined);tx.onabort=()=>resolve(undefined);
  }catch{resolve(undefined);}
 });
}
export async function diskTile(key){
 let timeout;
 try{return await Promise.race([readDiskTile(key),new Promise(resolve=>{timeout=setTimeout(()=>resolve(undefined),1500);})]);}
 finally{clearTimeout(timeout);}
}
// Keep total compressed bytes in an atomic transaction. Prune oldest entries
// before inserting; browser quota failures never prevent the map from rendering.
async function writeDisk(key,blob){
 const db=await database();if(!db||blob.size>DISK_LIMIT)return;
 return new Promise(resolve=>{
  try{
   const tx=db.transaction(['tiles','meta'],'readwrite'),s=tx.objectStore('tiles'),m=tx.objectStore('meta');
   const old=s.get(key),total=m.get('bytes');
   tx.oncomplete=tx.onabort=tx.onerror=()=>resolve();
   let remaining=2;
   function ready(){
    if(--remaining)return;
    let bytes=Math.max(0,(total.result||0)-(old.result?.bytes||0))+blob.size;
    function save(){s.put({key,blob,bytes:blob.size,accessed:Date.now()});m.put(bytes,'bytes');}
    if(bytes<=DISK_LIMIT){save();return;}
    const r=s.index('accessed').openCursor();
    r.onsuccess=()=>{
     const c=r.result;
     if(!c||bytes<=DISK_LIMIT){save();return;}
     if(c.primaryKey!==key){bytes-=c.value.bytes;c.delete();}
     c.continue();
    };
   }
   old.onsuccess=total.onsuccess=ready;
  }catch{resolve();}
 });
}
export function rememberTile(key,blob){
 if(!blob?.size)return;
 ram.put(key,blob);
 // Do not block a rendered frame on a disk write.
 void writeDisk(key,blob).catch(()=>{});
}
export async function decodeTile(blob){
 if(typeof createImageBitmap==='function')return createImageBitmap(blob);
 const url=URL.createObjectURL(blob);
 try{return await new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(Error('Textura no válida'));image.src=url;});}
 finally{URL.revokeObjectURL(url);}
}
export async function encodeTile(canvas){
 try{
  if(canvas.convertToBlob)return await canvas.convertToBlob({type:'image/png'});
  return await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
 }catch{return null;}
}
