import type {Building,Entity} from "./sandbox.ts";
import {normalizeLevel} from "./buildings.ts";
import {pointKey} from "./pipes.ts";
import {FlowNetwork} from "./flow-network.ts";
import type {OilField,WellSurvey} from "./oil-geology.ts";
export type Signal="green"|"red"|"yellow";
export const WELL_RATE=[120,240,480,750,1100,1600,2300,3200,4500,6400];
export const STORAGE_CAPACITY=[240,600,1200,2200,4000,7000,11000,17000,26000,40000];
export const PIPE_LEVELS=[
 {name:"Estrecha",capacity:300,radius:.24},
 {name:"Estándar",capacity:900,radius:.37},
 {name:"Industrial",capacity:2400,radius:.53},
 {name:"Gran caudal",capacity:6000,radius:.72},
 {name:"Oleoducto principal",capacity:15000,radius:.95}
] as const;
export const DAYS_PER_SECOND=1/8;
export function pipeSpec(level=1){return PIPE_LEVELS[Math.max(1,Math.min(5,Number.isFinite(level)?Math.trunc(level):1))-1];}
export function wellRate(level=1){return WELL_RATE[normalizeLevel(level)-1];}
export function storageCapacity(level=1){return STORAGE_CAPACITY[normalizeLevel(level)-1];}
export interface Reading {signal:Signal;rate:number;limit:number;stock:number;blocked:number;running:boolean;geology?:WellSurvey}
const key=pointKey;
const EPS=1e-7;
// Undirected network; both directions share one physical pipe capacity. Allocate
// in stable construction order, with paths chosen by breadth-first search.
// Storage only accepts what fits. A second pass measures attempted arrivals at
// full tanks using remaining pipe capacity, without adding stock or pipe flow.
export class FlowSolver {
 private network:FlowNetwork|null=null;
 private builds=0;
 get topologyBuilds(){return this.builds;}
 solve(entities:Entity[],days:number,field?:OilField):Map<string,Reading>{
 days=Math.max(0,Number.isFinite(days)?days:0);
 const dt=days||1/192,ledger=field?.begin();
 const buildings=entities.filter((e):e is Building=>e.kind!=="pipeline"&&e.kind!=="road");
 const wells=buildings.filter(e=>e.kind==="well"),tanks=buildings.filter(e=>e.kind==="storage");
 const pipes=entities.filter(e=>e.kind==="pipeline");
 if(!this.network||!this.network.matches(pipes)){this.network=new FlowNetwork(pipes);this.builds++;}
 const network=this.network,{adjacency,remaining,used,segments}=network;
 network.reset(pipes,dt,level=>pipeSpec(level).capacity);
 const readings=new Map<string,Reading>(),available=new Map<string,number>();
 for(const t of tanks){const cap=storageCapacity(t.level),stock=Math.max(0,Math.min(cap,t.stock??0));
  readings.set(t.id,{signal:t.running===false?"red":"green",rate:0,limit:cap,stock,blocked:0,running:t.running!==false});
  if(t.running!==false)available.set(t.id,cap-stock);
 }
 const tankAt=new Map(tanks.filter(t=>t.running!==false).map(t=>[key(t.at),t]));
 function path(start:string,eligible:(id:string)=>boolean){
  const queue=[start],prev=new Map<string,{node:string;pipe:number}>(),seen=new Set(queue);
  for(let i=0;i<queue.length;i++){
   const node=queue[i],tank=tankAt.get(node);
   if(tank&&eligible(tank.id)){
    const ids:number[]=[];let current=node;
    while(current!==start){const p=prev.get(current)!;ids.push(p.pipe);current=p.node;}
    return {tank,ids};
   }
   for(const e of adjacency.get(node)??[]){if(seen.has(e.to)||remaining[e.id]<=EPS)continue;seen.add(e.to);prev.set(e.to,{node,pipe:e.id});queue.push(e.to);}
  }
  return null;
 }
 function consume(ids:number[],volume:number,actual:boolean){for(const id of ids){remaining[id]=Math.max(0,remaining[id]-volume);if(actual)used[id]+=volume;}}
 function bottleneck(ids:number[],limit:number){for(const id of ids)limit=Math.min(limit,remaining[id]);return limit;}
 const surplus=new Map<string,number>();
 for(const w of wells){
  const offer=field&&ledger?field.offer(w,dt,ledger):undefined;
  const limit=Math.min(wellRate(w.level),offer?offer.volume/dt:Infinity),running=w.running!==false;let left=running?limit*dt:0;
  while(left>EPS){
   const route=path(key(w.at),id=>(available.get(id)??0)>EPS);if(!route)break;
   const volume=bottleneck(route.ids,Math.min(left,available.get(route.tank.id)!));
   if(volume<=EPS)break;
   consume(route.ids,volume,true);available.set(route.tank.id,available.get(route.tank.id)!-volume);
   const reading=readings.get(route.tank.id)!;reading.stock+=volume;reading.rate+=volume/dt;left-=volume;
  }
  surplus.set(w.id,left);
  const rate=running?Math.max(0,limit-left/dt):0;
  if(field&&ledger&&offer)field.withdraw(offer,rate*dt,ledger);
  readings.set(w.id,{signal:!running||limit<=EPS?"red":left>EPS?"yellow":"green",rate,limit,stock:0,blocked:left/dt,running, ...(offer?{geology:offer.survey}:{})});
 }
 for(const w of wells){
  let left=surplus.get(w.id)??0;
  while(left>EPS){
   const route=path(key(w.at),id=>(available.get(id)??Infinity)<=EPS);if(!route)break;
   const volume=bottleneck(route.ids,left);if(volume<=EPS)break;
   consume(route.ids,volume,false);const reading=readings.get(route.tank.id)!;reading.blocked+=volume/dt;reading.signal="yellow";left-=volume;
  }
 }
 for(const t of tanks){const r=readings.get(t.id)!;r.stock=Math.min(r.limit,r.stock);if(days)t.stock=r.stock;else r.stock=Math.max(0,Math.min(r.limit,t.stock??0));}
 for(let i=0;i<pipes.length;i++){const p=pipes[i],limit=pipeSpec(p.level).capacity;let peak=0;for(const id of segments[i])peak=Math.max(peak,used[id]);const rate=peak/dt;readings.set(p.id,{signal:rate<=EPS?"red":rate>=limit-EPS?"yellow":"green",rate,limit,stock:0,blocked:0,running:true});}
 if(days&&field&&ledger)field.commit(ledger);
 return readings;
}
}

/** Compatibility API for one-off simulations. Reuse FlowSolver for successive ticks. */
export function simulate(entities:Entity[],days:number):Map<string,Reading>{return new FlowSolver().solve(entities,days);}
