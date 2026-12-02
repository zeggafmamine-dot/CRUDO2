import type {Building,Entity,Point} from "./sandbox.ts";
import {inside,snap} from "./sandbox.ts";
import {intersectsBuilding,project,canonical} from "./pipes.ts";
import {planRoadNetwork,junctionBlocksBuilding} from "./road-network.ts";
export const ROAD_SPECS={
 dirt_path:{name:"Camino de tierra",width:4,color:"#ad9268",edge:"#8d785a",rank:0},
 road:{name:"Carretera asfaltada",width:8,color:"#464b4e",edge:"#777b77",rank:1},
 avenue:{name:"Avenida urbana",width:16,color:"#3d4448",edge:"#b6b3a5",rank:2}
} as const;
export type RoadKind=keyof typeof ROAD_SPECS;
export type Road={id:string;kind:"road";roadType:RoadKind;from:Point;to:Point};
export function isRoadTool(tool:string):tool is RoadKind{return Object.hasOwn(ROAD_SPECS,tool);}
export function roadLength(road:Pick<Road,"from"|"to">){return Math.hypot(road.to.x-road.from.x,road.to.z-road.from.z);}
export function roadBlocksBuilding(road:Road,building:Building,level=building.level){return intersectsBuilding(road.from,road.to,building,level,ROAD_SPECS[road.roadType].width/2);}
const ALIGN_EPS=.0001;
const MIN_LENGTH=4;
const delta=(a:Point,b:Point)=>({x:b.x-a.x,z:b.z-a.z});
const dot=(a:Point,b:Point)=>a.x*b.x+a.z*b.z;
const cross=(a:Point,b:Point)=>a.x*b.z-a.z*b.x;
const unit=(a:Point,b:Point)=>{const v=delta(a,b),length=Math.hypot(v.x,v.z);return length?{x:v.x/length,z:v.z/length}:{x:0,z:0};};
export function roadPoint(entities:Entity[],point:Point,origin?:Point|null){
 let best:Point|null=null,d=Infinity;
 const roads=entities.filter((e):e is Road=>e.kind==="road");
 // Real existing endpoints and intersections remain more important than a grid snap.
 for(const e of roads){const tolerance=Math.max(4,ROAD_SPECS[e.roadType].width/2);
  for(const p of [e.from,e.to]){const dist=Math.hypot(point.x-p.x,point.z-p.z);if(dist<=tolerance&&dist<d){best=p;d=dist;}}
 }
 if(best)return {...best};
 for(const e of roads){const q=project(point,e.from,e.to);if(q.distance<=Math.max(4,ROAD_SPECS[e.roadType].width/2)&&q.distance<d){d=q.distance;best=canonical(q.at);}}
 if(best)return best;
 // Extend a road's axis beyond its endpoint without rounding it to a new grid direction.
 if(origin){
  const v=delta(origin,point),length=Math.hypot(v.x,v.z);let error=Infinity;
  for(const e of roads){
   if(project(origin,e.from,e.to).distance>ALIGN_EPS)continue;
   const dir=unit(e.from,e.to),along=dot(v,dir),off=Math.abs(cross(dir,v));
   if(Math.abs(along)<MIN_LENGTH||off>Math.min(4,length*Math.sin(5*Math.PI/180))||off>=error)continue;
   best=canonical({x:origin.x+along*dir.x,z:origin.z+along*dir.z});error=off;
  }
 }
 return best??snap(point);
}
/** Project collinear coverage onto the requested axis; distances are in metres,
 * not unnormalised cross products (which were sensitive to segment length). */
function coverage(from:Point,to:Point,road:Road):[number,number]|null{
 const dir=unit(from,to),len=roadLength({from,to}),a=delta(from,road.from),b=delta(from,road.to);
 if(Math.abs(cross(dir,a))>ALIGN_EPS||Math.abs(cross(dir,b))>ALIGN_EPS)return null;
 const lo=Math.max(0,Math.min(dot(dir,a),dot(dir,b))),hi=Math.min(len,Math.max(dot(dir,a),dot(dir,b)));
 return hi-lo>ALIGN_EPS?[lo,hi]:null;
}
/** SAT detects actual overlapping road surfaces, including almost parallel axes. */
function overlappingParallel(a:Road,b:Road){
 const da=unit(a.from,a.to),db=unit(b.from,b.to);
 if(Math.abs(cross(da,db))>=Math.sin(10*Math.PI/180))return false;
 // Exact end-to-end extensions have no longitudinal overlap, even with different widths.
 const ca={x:(a.from.x+a.to.x)/2,z:(a.from.z+a.to.z)/2},cb={x:(b.from.x+b.to.x)/2,z:(b.from.z+b.to.z)/2};
 const na={x:-da.z,z:da.x},nb={x:-db.z,z:db.x};
 const la=roadLength(a)/2,lb=roadLength(b)/2,wa=ROAD_SPECS[a.roadType].width/2,wb=ROAD_SPECS[b.roadType].width/2;
 for(const axis of [da,db,na,nb]){
  const distance=Math.abs(dot(delta(ca,cb),axis));
  const radius=la*Math.abs(dot(da,axis))+wa*Math.abs(dot(na,axis))+lb*Math.abs(dot(db,axis))+wb*Math.abs(dot(nb,axis));
  if(distance>=radius-ALIGN_EPS)return false;
 }
 // Allow a slight bend where two roads extend away from a shared endpoint.
 for(const [p,q] of [[a.from,a.to],[a.to,a.from]])for(const [u,v] of [[b.from,b.to],[b.to,b.from]])
  if(Math.hypot(p.x-u.x,p.z-u.z)<ALIGN_EPS&&dot(unit(p,q),unit(u,v))<-.98)return false;
 return true;
}
export type RoadPlacement={status:"ready";from:Point;to:Point}|{status:"invalid"|"covered";message:string};
export function planRoadPlacement(entities:Entity[],roadType:RoadKind,from:Point,to:Point):RoadPlacement{
 const invalid=(message:string):RoadPlacement=>({status:"invalid",message});
 const margin=ROAD_SPECS[roadType].width/2,length=roadLength({from,to});
 if(!inside(from,margin)||!inside(to,margin)||length<MIN_LENGTH-ALIGN_EPS)return invalid("Vía demasiado corta o fuera del mapa.");
 const roads=entities.filter((e):e is Road=>e.kind==="road"),covered:[number,number][]=[];
 for(const road of roads){const c=coverage(from,to,road);if(!c)continue;
  if(road.roadType!==roadType)return invalid("Ya existe otro tipo de vía en ese recorrido. Conecta en su extremo; no la superpongas.");
  covered.push(c);
 }
 // Construct only the uncovered contiguous part of a requested extension.
 const gaps:[number,number][]=[];let cursor=0;
 for(const [a,b] of covered.sort((a,b)=>a[0]-b[0])){if(a-cursor>ALIGN_EPS)gaps.push([cursor,a]);cursor=Math.max(cursor,b);}
 if(length-cursor>ALIGN_EPS)gaps.push([cursor,length]);
 if(!gaps.length)return {status:"covered",message:"Ese tramo ya está construido."};
 if(gaps.length>1)return invalid("El recorrido contiene varios tramos separados. Conecta cada extremo por separado.");
 const [start,end]=gaps[0];
 if(end-start<MIN_LENGTH-ALIGN_EPS)return invalid("La prolongación libre es demasiado corta.");
 const dir=unit(from,to),point=(u:number)=>canonical({x:from.x+dir.x*u,z:from.z+dir.z*u});
 // Reuse existing endpoint coordinates to eliminate micro-gaps after projection.
 const exact=(p:Point)=>{for(const r of roads)for(const e of [r.from,r.to])if(Math.hypot(e.x-p.x,e.z-p.z)<=ALIGN_EPS)return {...e};return p;};
 const candidate:Road={id:"candidate",kind:"road",roadType,from:exact(point(start)),to:exact(point(end))};
 if(!inside(candidate.from,margin)||!inside(candidate.to,margin))return invalid("Vía fuera del mapa.");
 if(roads.some(r=>overlappingParallel(candidate,r)))return invalid("Las vías casi paralelas se solapan. Deja espacio entre ellas o continúa la misma vía.");
 if(entities.some(e=>e.kind!=="road"&&e.kind!=="pipeline"&&roadBlocksBuilding(candidate,e)))return invalid("La vía atraviesa un edificio.");
 const plan=planRoadNetwork([...roads,candidate]);
 if(plan.junctions.some(j=>j.roadIds.includes(candidate.id)&&entities.some(e=>e.kind!=="road"&&e.kind!=="pipeline"&&junctionBlocksBuilding(j,e))))return invalid("No hay espacio para la intersección.");
 return {status:"ready",from:candidate.from,to:candidate.to};
}
export function canRoad(entities:Entity[],roadType:RoadKind,from:Point,to:Point){return planRoadPlacement(entities,roadType,from,to).status==="ready";}
