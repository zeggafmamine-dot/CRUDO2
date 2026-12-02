import type {GameSnapshot} from "./state.ts";
import type {IndustrialCity} from "./cities.ts";
import {CITY_SEEDS} from "./city-catalog.ts";

export const PLAYER_ID="player",HEADQUARTERS_ID="player-headquarters";
export interface Headquarters {cityId:string;name:string;lon:number;lat:number}

/** Use existing company/installation records, preserving compatibility with old saves. */
export function getHeadquarters(snapshot:GameSnapshot):Headquarters|null{
 const installation=snapshot.industry.installations.find(i=>i.id===HEADQUARTERS_ID&&i.companyId===PLAYER_ID&&i.modelId==="headquarters");
 if(!installation)return null;
 const seed=CITY_SEEDS.find(c=>c[1]===installation.lon&&c[2]===installation.lat);
 return seed?{cityId:seed[1]+":"+seed[2],name:seed[0],lon:seed[1],lat:seed[2]}:null;
}
export function foundHeadquarters(snapshot:GameSnapshot,cityId:string,active:readonly IndustrialCity[]):Headquarters|null{
 if(getHeadquarters(snapshot)||snapshot.industry.installations.some(i=>i.id===HEADQUARTERS_ID)||!active.some(c=>c.id===cityId))return null;
 const seed=CITY_SEEDS.find(c=>c[1]+":"+c[2]===cityId);if(!seed)return null;
 const [name,lon,lat]=seed;
 if(!snapshot.industry.companies.some(c=>c.id===PLAYER_ID))snapshot.industry.companies.push({id:PLAYER_ID,name:"Mi empresa"});
 snapshot.industry.installations.push({id:HEADQUARTERS_ID,companyId:PLAYER_ID,modelId:"headquarters",lon,lat});
 return {cityId,name,lon,lat};
}
