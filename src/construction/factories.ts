import type {CityKind} from "./city-buildings.ts";
export const FACTORY_KINDS=["steelworks","brickworks","machine_factory","food_factory","sawmill"] as const;
export type FactoryKind=typeof FACTORY_KINDS[number];
export const isFactory=(kind:string):kind is FactoryKind=>(FACTORY_KINDS as readonly string[]).includes(kind);
export type Chimney={x:number;z:number;y:number;radius:number};
export const FACTORY_CHIMNEYS:Partial<Record<CityKind,readonly Chimney[]>>={
 steelworks:[{x:24,z:-15,y:34,radius:1.9},{x:13,z:-15,y:29,radius:1.6}],
 brickworks:[{x:23,z:-10,y:30,radius:1.4}],
 machine_factory:[{x:24,z:-12,y:24,radius:1.2}],
 food_factory:[{x:18,z:-10,y:20,radius:1}],
 sawmill:[{x:24,z:-10,y:18,radius:1}],
 textile_mill:[{x:24,z:11,y:28.1,radius:1.25}],
 power_station:[{x:9,z:-13,y:28.95,radius:1.35},{x:20,z:-13,y:28.95,radius:1.35}],
 refinery:[{x:31,z:-12,y:23.3,radius:1.15}]
};
