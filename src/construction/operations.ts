import {buildingSpec,normalizeLevel,buildingLevel,isOilBuilding,type BuildingKind} from "./buildings.ts";
import {canPlace,snap,type Building,type Entity,type Pipe,type Point} from "./sandbox.ts";
import {equalPoint,upgradeAllowed} from "./pipes.ts";

/** Construction and operating rules shared by UI, simulation and future AI. */
export function hitBuilding(entities:Entity[],p:Point):Building|undefined{
 return entities.find((e):e is Building=>{
  if(e.kind==="pipeline"||e.kind==="road")return false;
  const s=buildingSpec(e.kind,e.level);
  return Math.abs(p.x-e.at.x)<=s.width/2+.5&&Math.abs(p.z-e.at.z)<=s.depth/2+.5;
 });
}
export function createBuilding(entities:Entity[],kind:BuildingKind,point:Point,level:number,nextId:()=>string):Building|null{
 const at=snap(point);
 if(!canPlace(entities,kind,at,level))return null;
 return {id:nextId(),kind,at,level:buildingLevel(kind,level),running:true,stock:0};
}
export function canUpgradeBuilding(entities:Entity[],e:Building):boolean{
 if(!isOilBuilding(e.kind))return false;
 const next=normalizeLevel(e.level)+1;
 return next<=10&&canPlace(entities.filter(x=>x.id!==e.id),e.kind,e.at,next)&&upgradeAllowed(entities,e,next);
}
export function upgradeBuilding(entities:Entity[],e:Building):Pipe[]|null{
 if(!canUpgradeBuilding(entities,e))return null;
 e.level=normalizeLevel(e.level)+1;
 return entities.filter((p):p is Pipe=>p.kind==="pipeline"&&(equalPoint(p.from,e.at)||equalPoint(p.to,e.at)));
}
export function toggleBuilding(e:Building):boolean{
 e.running=e.running===false;return e.running;
}
export function drainStorage(e:Building):number|null{
 if(e.kind!=="storage")return null;
 const volume=e.stock??0;e.stock=0;return volume;
}
export function normalizePipeLevel(level:number):number{
 return Math.max(1,Math.min(5,Math.trunc(level)||1));
}
