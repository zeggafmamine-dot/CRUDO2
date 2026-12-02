// Recover with the nearest available ancestor without persisting lower detail.
export function ancestorTile(x,y,z,levels=1){
 const n=Math.min(z,levels),factor=2**n,size=256/factor;
 return {x:Math.floor(x/factor),y:Math.floor(y/factor),z:z-n,sx:(x%factor)*size,sy:(y%factor)*size,size};
}
export function cropAncestor(image,p,nearest=false){
 const c=document.createElement('canvas');c.width=c.height=256;
 const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=!nearest;
 ctx.drawImage(image,p.sx,p.sy,p.size,p.size,0,0,256,256);return c;
}
export async function recoverTile(x,y,z,{exact,ancestor,check=()=>{}}){
 let cause;
 for(let attempt=0;attempt<2;attempt++){
  check();
  try{return {image:await exact(x,y,z),exact:true};}
  catch(e){cause=e;check();if(e?.status===404||e?.status===403)break;}
 }
 for(let levels=1;levels<=Math.min(z,3);levels++){
  check();
  const p=ancestorTile(x,y,z,levels);
  try{const image=await ancestor(p);if(image)return {image,exact:false};}
  catch(e){check();}
 }
 throw cause||Error('Sin teselas disponibles');
}
