import type {OilField,OilPhase} from "./types.ts";
import {phase} from "./catalog.ts";
import {code,national} from "./coverage.ts";
import {projection, type TerritoryIndex} from "../geography/territory-index.ts";
export interface KnownField {field:OilField;phase:OilPhase;assignment:"geometry"|"country"}
export interface ProductionEvidence {country:string;first:number}
export class OilIndex {
  private owners=new Map<string,{key:string;assignment:"geometry"|"country"}|null>();
  private countryKeys=new Map<string,string[]>();
  private readonly territories:TerritoryIndex;
  private readonly rows:OilField[];
  constructor(territories:TerritoryIndex,rows:OilField[]){
    this.territories=territories;this.rows=rows;
    for(const [key,parts] of territories.groups){const iso=code(parts[0].name);if(!iso)continue;const list=this.countryKeys.get(iso)??[];list.push(key);this.countryKeys.set(iso,list);}
  }
  private owner(field:OilField){
    if(this.owners.has(field.id))return this.owners.get(field.id)??null;
    const point=projection([field.lon,field.lat]),rec=point?this.territories.at(point):null;
    const iso=code(field.country),matches=iso?this.countryKeys.get(iso):undefined;
    const result=rec?{key:rec.key,assignment:"geometry" as const}:matches?.length===1?{key:matches[0],assignment:"country" as const}:null;
    this.owners.set(field.id,result);return result;
  }
  forYear(year:number){
    const byTerritory=new Map<string,KnownField[]>(),evidence=new Map<string,ProductionEvidence>();let unassigned=0,assigned=0;
    for(const field of this.rows){const state=phase(field,year);if(!state)continue;const owner=this.owner(field);if(!owner){unassigned++;continue;}const list=byTerritory.get(owner.key)??[];list.push({field,phase:state,assignment:owner.assignment});byTerritory.set(owner.key,list);assigned++;}
    for(const [iso,country,first] of national){if(first>year)continue;const keys=this.countryKeys.get(iso);if(keys?.length!==1)continue;const key=keys[0];evidence.set(key,{country,first});if(!byTerritory.has(key))byTerritory.set(key,[]);}
    return {byTerritory,evidence,unassigned,assigned};
  }
}
