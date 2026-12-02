import {GRID,HALF,heightAt} from "./site-geometry.ts";
import {buildingSpec,isOilBuilding,isCityKind,type BuildingKind} from "./buildings.ts";
import {intersectsBuilding,equalPoint,type Bridge} from "./pipes.ts";
import {roadBlocksBuilding,type Road,type RoadKind} from "./roads.ts";
import {roadNetwork,junctionBlocksBuilding} from "./road-network.ts";
export {GRID,HALF};
export type Point={x:number;z:number};
export type Building={id:string;kind:BuildingKind;at:Point;level?:number;running?:boolean;stock?:number};
export type Pipe={id:string;kind:"pipeline";from:Point;to:Point;level?:number;junctions?:Point[];bridges?:Bridge[]};
export type Entity=Building|Pipe|Road;
export type Tool=BuildingKind|RoadKind|"pipeline"|"erase"|"navigate"|"operate";
export const isBuilding=(e:Entity):e is Building=>e.kind!=="pipeline"&&e.kind!=="road";
export const same=(a:Point,b:Point)=>a.x===b.x&&a.z===b.z;
export function snap(p:Point):Point{return {x:Math.round(p.x/GRID)*GRID,z:Math.round(p.z/GRID)*GRID};}
export function inside(p:Point,margin=0):boolean{return Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.abs(p.x)<=HALF-margin&&Math.abs(p.z)<=HALF-margin;}
export function radius(kind:BuildingKind,level=1):number{const s=buildingSpec(kind,level);return Math.max(s.width,s.depth)/2;}
export function buildingFootprint(at:Point,kind:BuildingKind,level=1){
 const s=buildingSpec(kind,level),nx=Math.ceil(s.width/4),nz=Math.ceil(s.depth/4);
 let min=Infinity,max=-Infinity;
 for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){const h=heightAt(at.x+s.width*(i/nx-.5),at.z+s.depth*(j/nz-.5));min=Math.min(min,h);max=Math.max(max,h);}
 return {min,max,range:max-min};
}
export function canPlace(entities:Entity[],kind:BuildingKind,at:Point,level=1):boolean{
 const s=buildingSpec(kind,level);
 if(!inside(at)||Math.abs(at.x)+s.width/2>HALF||Math.abs(at.z)+s.depth/2>HALF)return false;
 if(entities.some(e=>{if(e.kind==="road")return roadBlocksBuilding(e,{id:"candidate",kind,at,level});if(e.kind==="pipeline")return (isCityKind(kind)||(!equalPoint(e.from,at)&&!equalPoint(e.to,at)))&&intersectsBuilding(e.from,e.to,{id:"candidate",kind,at,level});const b=buildingSpec(e.kind,e.level);return Math.abs(e.at.x-at.x)<(b.width+s.width)/2&&Math.abs(e.at.z-at.z)<(b.depth+s.depth)/2;}))return false;
 if(roadNetwork(entities.filter((e):e is Road=>e.kind==="road")).junctions.some(j=>junctionBlocksBuilding(j,{id:"candidate",kind,at,level})))return false;
 return buildingFootprint(at,kind,level).range<=Math.max(2.4,Math.min(6,Math.min(s.width,s.depth)*.12));
}
export function canPipe(entities:Entity[],from:Point,to:Point):boolean{
 return inside(from)&&inside(to)&&!same(from,to)&&!entities.some(e=>e.kind==="pipeline"&&((same(e.from,from)&&same(e.to,to))||(same(e.from,to)&&same(e.to,from))));
}
export function counts(entities:Entity[]){return {well:entities.filter(e=>e.kind==="well").length,storage:entities.filter(e=>e.kind==="storage").length,pipeline:entities.filter(e=>e.kind==="pipeline").length};}
export function endpoint(entities:Entity[],p:Point):Point{
 const nearest=entities.filter((e):e is Building=>isOilBuilding(e.kind)).map(e=>({e,d:Math.hypot(e.at.x-p.x,e.at.z-p.z)})).sort((a,b)=>a.d-b.d)[0];
 const hit=entities.filter((e):e is Building=>isOilBuilding(e.kind)).find(e=>{const s=buildingSpec(e.kind,e.level);return Math.abs(p.x-e.at.x)<=s.width/2&&Math.abs(p.z-e.at.z)<=s.depth/2;});
 return hit?{...hit.at}:nearest&&nearest.d<=radius(nearest.e.kind,nearest.e.level)?{...nearest.e.at}:snap(p);
}
