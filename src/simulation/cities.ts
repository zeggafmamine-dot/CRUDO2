import {projection,type TerritoryIndex,type XY} from "../geography/territory-index.ts";
import {CITY_SEEDS,type CitySeed} from "./city-catalog.ts";
export const INDUSTRIAL_THRESHOLD=20;
export const ANNUAL_GROWTH=2;
export function industrialization(activationYear:number,year:number){return Math.max(0,Math.min(100,INDUSTRIAL_THRESHOLD+(year-activationYear)*ANNUAL_GROWTH));}
export interface IndustrialCity {id:string;name:string;point:XY;territoryKey:string;activationYear:number;industrialization:number}
/** Geographic ownership follows the loaded historical borders, not today's countries. */
export class CityIndex {
 private readonly candidates:Omit<IndustrialCity,"industrialization">[]=[];
 constructor(territories:TerritoryIndex,seeds:readonly CitySeed[]=CITY_SEEDS){
  for(const [name,lon,lat,activationYear] of seeds){const point=projection([lon,lat]);if(!point)continue;const owner=territories.at(point);if(!owner||owner.name==="Antarctica")continue;
   this.candidates.push({id:lon+":"+lat,name,point,territoryKey:owner.key,activationYear});}
  this.candidates.sort((a,b)=>a.activationYear-b.activationYear||a.id.localeCompare(b.id));
 }
 forYear(year:number):IndustrialCity[]{
  const active=new Map<string,IndustrialCity>();
  for(const c of this.candidates){if(c.activationYear>year||active.has(c.territoryKey))continue;const progress=industrialization(c.activationYear,year);if(progress>=INDUSTRIAL_THRESHOLD)active.set(c.territoryKey,{...c,industrialization:progress});}
  return [...active.values()];
 }
}
