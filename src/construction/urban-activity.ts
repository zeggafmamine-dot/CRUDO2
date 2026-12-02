import type {Entity,Point} from "./sandbox.ts";
import {isBuilding} from "./sandbox.ts";
import {isCityKind,type CityKind} from "./city-buildings.ts";
import {ROAD_SPECS,roadLength,type Road} from "./roads.ts";
import {project} from "./pipes.ts";
import {FACTORY_CHIMNEYS,type Chimney} from "./factories.ts";
export const MAX_PEDESTRIANS=900,MAX_CARS=100,MAX_SMOKE=480;
const HOMES:Partial<Record<CityKind,number>>={cottage:4,bungalow:4,brick_house:6,villa:6,duplex:8,rowhouses:16,flats3:24,flats4:32,flats5:40,flats6:48,tower8:64,tower12:96};
export const housingCapacity=(kind:string)=>isCityKind(kind)?HOMES[kind]??0:0;
export type Traveller={road:Road;phase:number;speed:number;color:number};
export type SmokeSource={id:string;at:Point;chimney:Chimney};
export type UrbanActivityPlan={population:number;pedestrians:Traveller[];cars:Traveller[];smoke:SmokeSource[]};
export function planUrbanActivity(entities:readonly Entity[]):UrbanActivityPlan{
 const roads=entities.filter((e):e is Road=>e.kind==="road"&&roadLength(e)>=8);
 const homes=entities.filter(isBuilding).filter(e=>housingCapacity(e.kind)>0);
 const population=homes.reduce((sum,e)=>sum+housingCapacity(e.kind),0);
 const make=(kind:"pedestrian"|"car",cap:number,divisor:number)=>{
  const candidates=roads.filter(r=>kind==="pedestrian"?r.roadType==="dirt_path":r.roadType!=="dirt_path");
  const demand=new Map(candidates.map(r=>[r.id,0]));
  for(const h of homes){
   const nearest=candidates.map(road=>({road,distance:project(h.at,road.from,road.to).distance})).filter(a=>a.distance<(kind==="pedestrian"?150:230)).sort((a,b)=>a.distance-b.distance).slice(0,kind==="pedestrian"?2:1);
   const capacity=housingCapacity(h.kind);for(let i=0;i<nearest.length;i++){const id=nearest[i].road.id;demand.set(id,demand.get(id)!+capacity*(nearest.length===1?1:i===0?.7:.3));}
  }
  const allocations=candidates.map(road=>({road,count:Math.min(Math.ceil(demand.get(road.id)!/divisor),Math.max(1,Math.floor(roadLength(road)/(kind==="pedestrian"?3:18)))),assigned:0}));
  const out:Traveller[]=[];
  // Determine the final allocation first. Using the uncapped count to place
  // a truncated set of travellers put most visible people near street ends.
  let allocated=0;
  for(let i=0;i<Math.max(0,...allocations.map(a=>a.count))&&allocated<cap;i++)for(const a of allocations){
   if(i<a.count&&allocated<cap){a.assigned++;allocated++;}
  }
  for(const a of allocations)for(let i=0;i<a.assigned;i++){
   const seed=(out.length*2654435761>>>0)/4294967296;
   const position=(i+.25+.5*seed)/a.assigned;
   out.push({road:a.road,phase:i%2?2-position:position,speed:kind==="pedestrian"?1.3+seed*.6:7+seed*3,color:out.length%6});
  }
  return out;
 };
 const smoke:SmokeSource[]=[];
 for(const e of entities)if(isBuilding(e)&&isCityKind(e.kind))for(const chimney of FACTORY_CHIMNEYS[e.kind]??[])smoke.push({id:e.id,at:e.at,chimney});
 return {population,pedestrians:make("pedestrian",MAX_PEDESTRIANS,2.5),cars:make("car",MAX_CARS,35),smoke};
}
export function travellerPosition(a:Traveller,time:number,car:boolean){
 const r=a.road,length=roadLength(r),dx=(r.to.x-r.from.x)/length,dz=(r.to.z-r.from.z)/length;
 const t=(a.phase+time*a.speed/length)%2,forward=t<1,dist=(forward?t:2-t)*length;
 const lane=car?(ROAD_SPECS[r.roadType].width>=16?3:1.75):.95;
 const offset=lane*(forward?1:-1)*Math.min(1,dist/3,(length-dist)/3);
 return {x:r.from.x+dx*dist-dz*offset,z:r.from.z+dz*dist+dx*offset,yaw:Math.atan2(dx,dz)+(forward?0:Math.PI)};
}
