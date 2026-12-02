import type {Building,Entity,Pipe,Point} from "./sandbox.ts";
import {buildingSpec,isOilBuilding} from "./buildings.ts";
import {heightAt} from "./site-geometry.ts";
export interface Bridge {at:Point;deck:number;halfWidth:number}
export interface Crossing {pipeId:string;at:Point;t:number;u:number;raised:boolean}
const E=1e-6;
export const pointKey=(p:Point)=>Math.round(p.x*1e6)+":"+Math.round(p.z*1e6);
export const equalPoint=(a:Point,b:Point)=>pointKey(a)===pointKey(b);
export const canonical=(p:Point):Point=>({x:Math.round(p.x*1e6)/1e6,z:Math.round(p.z*1e6)/1e6});
const cross=(ax:number,az:number,bx:number,bz:number)=>ax*bz-az*bx;
const lerp=(a:Point,b:Point,t:number)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
export function project(p:Point,a:Point,b:Point){
 const dx=b.x-a.x,dz=b.z-a.z,d=dx*dx+dz*dz;
 const t=d?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/d)):0;
 const at=lerp(a,b,t);return {t,at,distance:Math.hypot(p.x-at.x,p.z-at.z)};
}
export function pipeNodes(p:Pipe){
 const nodes=[p.from,...(p.junctions??[]),p.to].sort((a,b)=>project(a,p.from,p.to).t-project(b,p.from,p.to).t);
 return nodes.filter((n,i)=>i===0||!equalPoint(n,nodes[i-1]));
}
export function isRaised(p:Pipe,at:Point){
 return (p.bridges??[]).some(b=>Math.hypot(at.x-b.at.x,at.z-b.at.z)<=b.halfWidth+E);
}
export function intersections(from:Point,to:Point,pipes:Pipe[]){
 const hits:Crossing[]=[];let overlap=false;
 const ax=to.x-from.x,az=to.z-from.z;
 for(const p of pipes){
  const bx=p.to.x-p.from.x,bz=p.to.z-p.from.z,dx=p.from.x-from.x,dz=p.from.z-from.z;
  const det=cross(ax,az,bx,bz);
  if(Math.abs(det)<E){
   if(Math.abs(cross(dx,dz,ax,az))<E){
    const len=ax*ax+az*az;if(!len)continue;
    const t0=(dx*ax+dz*az)/len,t1=t0+(bx*ax+bz*az)/len;
    if(Math.min(1,Math.max(t0,t1))-Math.max(0,Math.min(t0,t1))>E)overlap=true;
   }continue;
  }
  const t=cross(dx,dz,bx,bz)/det,u=cross(dx,dz,ax,az)/det;
  if(t<-E||t>1+E||u<-E||u>1+E)continue;
  if((t<=E||t>=1-E)&&(u<=E||u>=1-E))continue;
  const at=canonical(lerp(from,to,Math.max(0,Math.min(1,t))));
  hits.push({pipeId:p.id,at,t,u,raised:isRaised(p,at)});
 }
 return {overlap,hits:hits.sort((a,b)=>a.t-b.t)};
}
export function intersectsBuilding(from:Point,to:Point,b:Building,level=b.level,clearance=0){
 const s=buildingSpec(b.kind,level),minX=b.at.x-s.width/2-clearance,maxX=b.at.x+s.width/2+clearance,minZ=b.at.z-s.depth/2-clearance,maxZ=b.at.z+s.depth/2+clearance;
 let lo=0,hi=1;
 for(const [a,d,min,max] of [[from.x,to.x-from.x,minX,maxX],[from.z,to.z-from.z,minZ,maxZ]]){
  if(Math.abs(d)<E){if(a<=min||a>=max)return false;continue;}
  const t1=(min-a)/d,t2=(max-a)/d;lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));if(hi-lo<=E)return false;
 }
 return hi-lo>E;
}
export function pipeBlocked(entities:Entity[],from:Point,to:Point){
 return entities.some(e=>e.kind!=="pipeline"&&e.kind!=="road"&&(!isOilBuilding(e.kind)||(!equalPoint(from,e.at)&&!equalPoint(to,e.at)))&&intersectsBuilding(from,to,e));
}
export function upgradeAllowed(entities:Entity[],b:Building,level:number){
 return !entities.some(e=>e.kind==="pipeline"&&!equalPoint(e.from,b.at)&&!equalPoint(e.to,b.at)&&intersectsBuilding(e.from,e.to,b,level));
}
export function snapToNetwork(entities:Entity[],p:Point,tolerance=2.5):Point|null{
 let best:Point|null=null,d=tolerance;
 for(const e of entities){if(e.kind!=="pipeline")continue;
  const q=project(p,e.from,e.to);
  if(q.distance<=d&&!isRaised(e,q.at)){best=canonical(q.at);d=q.distance;}
  for(const node of pipeNodes(e)){const dist=Math.hypot(node.x-p.x,node.z-p.z);if(dist<=d){best=node;d=dist;}}
 }
 return best;
}
export function addJunction(p:Pipe,at:Point):Pipe{
 if(pipeNodes(p).some(n=>equalPoint(n,at)))return p;
 return {...p,junctions:[...(p.junctions??[]),at]};
}
export function bridgeWidth(from:Point,to:Point,old:Pipe){
 const ax=to.x-from.x,az=to.z-from.z,bx=old.to.x-old.from.x,bz=old.to.z-old.from.z;
 const sin=Math.abs(cross(ax,az,bx,bz))/(Math.hypot(ax,az)*Math.hypot(bx,bz));return Math.max(4,3.1/Math.max(.000001,sin));
}
export function bridgeFor(p:Pipe,at:Point,halfWidth=4):Bridge{
 const prior=Math.max(heightAt(at.x,at.z)+1.4,...(p.bridges??[]).filter(b=>Math.hypot(b.at.x-at.x,b.at.z-at.z)<=b.halfWidth+E).map(b=>b.deck));
 // Reserve maximum pipe radii (0.95 m each) plus 1 m clearance,
 // so later diameter upgrades do not invalidate existing flyovers.
 return {at,deck:prior+3.1,halfWidth};
}
export function pipeBounds(p:Pick<Pipe,"from"|"to">,buildings:Building[]=[]){
 const length=Math.hypot(p.to.x-p.from.x,p.to.z-p.from.z);
 function edge(at:Point,other:Point){const b=buildings.find(b=>equalPoint(b.at,at));if(!b)return 0;const s=buildingSpec(b.kind,b.level),dx=Math.abs(other.x-at.x),dz=Math.abs(other.z-at.z);return Math.max(0,Math.min(dx>E?s.width/(2*dx):Infinity,dz>E?s.depth/(2*dz):Infinity)-.5/length);}
 const start=Math.min(.49,edge(p.from,p.to)),end=Math.max(.51,1-edge(p.to,p.from));

 return {start,end};
}
export function pipePath(p:Pipe,clearance:number,buildings:Building[]=[]){
 const length=Math.hypot(p.to.x-p.from.x,p.to.z-p.from.z);
 if(length<E)return [];
 // Logical nodes remain at building centres; visible pipes end at the edge
 // of their foundations, with a small penetration into the platform.
 const {start,end}=pipeBounds(p,buildings);
 const spans=(p.bridges??[]).map(b=>{const t=project(b.at,p.from,p.to).t;return {a:Math.max(start,t-b.halfWidth/length),b:Math.min(end,t+b.halfWidth/length),deck:b.deck};}).filter(b=>b.b-b.a>E);
 const ts=[start,end,...spans.flatMap(b=>[b.a,b.b])];
 const count=Math.ceil((end-start)*length/2);
 for(let i=1;i<count;i++)ts.push(start+(end-start)*i/count);
 ts.sort((a,b)=>a-b);
 const unique=ts.filter((t,i)=>!i||t-ts[i-1]>1e-9);
 const result:{x:number;y:number;z:number}[]=[];
 const height=(t:number,side:number)=>{const a=lerp(p.from,p.to,t),ground=heightAt(a.x,a.z)+clearance;return {...a,y:Math.max(ground,...spans.filter(b=>t+side*1e-8>b.a&&t+side*1e-8<b.b).map(b=>b.deck))};};
 for(const t of unique){const before=height(t,-1),after=height(t,1);result.push(before);if(Math.abs(after.y-before.y)>E)result.push(after);}
 return result;
}
