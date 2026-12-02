import {CITY_BUILDINGS,isCityKind,type CityKind} from "./city-buildings.ts";
export {CITY_BUILDINGS,CITY_KINDS,isCityKind,type CityKind} from "./city-buildings.ts";
export type OilBuildingKind="well"|"storage";
export type BuildingKind=OilBuildingKind|CityKind;
export const isOilBuilding=(kind:string):kind is OilBuildingKind=>kind==="well"||kind==="storage";
export interface BuildingSpec {name:string;width:number;depth:number;description:string}
const spec=(name:string,width:number,depth:number,description:string):BuildingSpec=>({name,width,depth,description});
export const BUILDINGS:Record<OilBuildingKind,readonly BuildingSpec[]>={
 well:[
 spec("Cabezal básico",8,8,"Cabezal y válvulas de salida"),
 spec("Cabezal reforzado",12,8,"Cabezal elevado y equipo auxiliar"),
 spec("Bomba de balancín",16,12,"Una bomba mecánica pequeña"),
 spec("Pozo de bombeo",20,12,"Balancín grande y colector"),
 spec("Pozo con torre",24,16,"Torre de extracción y equipo de bombeo"),
 spec("Plataforma doble",28,20,"Dos bombas sobre plataforma común"),
 spec("Estación de tres pozos",36,24,"Tres puntos de extracción"),
 spec("Plataforma avanzada",44,28,"Torres y bombas con colector común"),
 spec("Campo de pozos",52,36,"Cinco puntos de extracción y red interna"),
 spec("Gran campo extractivo",64,44,"Ocho puntos de extracción conectados")
 ],
 storage:[
 spec("Depósito pequeño",12,12,"Un tanque cilíndrico"),
 spec("Depósito reforzado",16,16,"Tanque mayor con escalera y tubería"),
 spec("Almacenamiento doble",24,14,"Dos depósitos conectados"),
 spec("Patio de tres depósitos",28,20,"Tres tanques con colector"),
 spec("Parque compacto",32,24,"Tres tanques de mayor capacidad visual"),
 spec("Parque de cuatro tanques",36,30,"Cuatro depósitos elevados"),
 spec("Terminal de almacenamiento",44,32,"Cinco tanques de distintos tamaños"),
 spec("Parque avanzado",50,40,"Seis tanques y red de conexión"),
 spec("Gran parque de tanques",60,44,"Ocho tanques con colectores"),
 spec("Macroparque de almacenamiento",72,52,"Diez tanques grandes y auxiliares")
 ]
};
export function normalizeLevel(level:number=1){return Number.isFinite(level)?Math.max(1,Math.min(10,Math.trunc(level))):1;}
export function buildingSpec(kind:BuildingKind,level=1){return isCityKind(kind)?CITY_BUILDINGS[kind]:BUILDINGS[kind][normalizeLevel(level)-1];}

export function buildingLevel(kind:BuildingKind,level=1){return isCityKind(kind)?1:normalizeLevel(level);}
