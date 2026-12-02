import type {EconomyState} from "../economy/state.ts";
import type {IndustryState} from "../industry/state.ts";
import type {TransportState} from "../transport/state.ts";
export const SAVE_VERSION=1;
export const CATALOG_VERSION="legacy-2026-12-01";
export interface GameSnapshot {
  schemaVersion:1;catalogVersion:string;scenarioId:string;date:string;seed:number;
  camera:{x:number;y:number;zoom:number};
  /** Geographic longitude/latitude, independent of the renderer's projection. */
  selectedLocation:[number,number]|null;
  economy:EconomyState;industry:IndustryState;transport:TransportState;
  progression:{unlocked:string[];milestones:string[]};
}
export function initialSnapshot(scenarioId:string,date:string):GameSnapshot{
  return {schemaVersion:SAVE_VERSION,catalogVersion:CATALOG_VERSION,scenarioId,date,seed:1,camera:{x:0,y:0,zoom:1},selectedLocation:null,
    economy:{balanceMinor:0,transactions:[]},industry:{companies:[],installations:[]},transport:{links:[]},progression:{unlocked:[],milestones:[]}};
}
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const id=(v:unknown):v is string=>typeof v==="string"&&v.length>0&&v.length<=128;
const finite=(v:unknown):v is number=>typeof v==="number"&&Number.isFinite(v);
const date=(v:unknown):v is string=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const coords=(v:unknown):v is [number,number]=>Array.isArray(v)&&v.length===2&&finite(v[0])&&finite(v[1])&&Math.abs(v[0])<=180&&Math.abs(v[1])<=90;
export function parseSnapshot(raw:string):GameSnapshot{
  const v:unknown=JSON.parse(raw);
  if(!object(v)||v.schemaVersion!==SAVE_VERSION||v.catalogVersion!==CATALOG_VERSION||!id(v.scenarioId)||!date(v.date)||!Number.isSafeInteger(v.seed)||
    !object(v.camera)||!finite(v.camera.x)||!finite(v.camera.y)||!finite(v.camera.zoom)||v.camera.zoom<1||v.camera.zoom>8||
    !(v.selectedLocation===null||coords(v.selectedLocation))||
    !object(v.economy)||!Number.isSafeInteger(v.economy.balanceMinor)||!Array.isArray(v.economy.transactions)||
    !object(v.industry)||!Array.isArray(v.industry.companies)||!Array.isArray(v.industry.installations)||
    !object(v.transport)||!Array.isArray(v.transport.links)||!object(v.progression)||!Array.isArray(v.progression.unlocked)||!Array.isArray(v.progression.milestones))
    throw Error("Versión o estructura de partida no compatible");
  if(!v.industry.companies.every(c=>object(c)&&id(c.id)&&typeof c.name==="string"&&c.name.length>0)||
    !v.industry.installations.every(c=>object(c)&&id(c.id)&&id(c.companyId)&&id(c.modelId)&&(c.fieldId===undefined||id(c.fieldId))&&coords([c.lon,c.lat]))||
    !v.economy.transactions.every(t=>object(t)&&id(t.id)&&id(t.companyId)&&date(t.date)&&Number.isSafeInteger(t.amountMinor))||
    !v.transport.links.every(l=>object(l)&&id(l.id)&&id(l.from)&&id(l.to)&&["rail","road","sea","pipeline"].includes(String(l.mode)))||
    !v.progression.unlocked.every(id)||!v.progression.milestones.every(id))throw Error("Datos de simulación inválidos");
  return v as unknown as GameSnapshot;
}
