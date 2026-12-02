import type {Building,Pipe,Point} from "./sandbox.ts";
import {addJunction,bridgeFor,bridgeWidth,pipeBounds,type Crossing} from "./pipes.ts";
export type CrossingChoice="join"|"bridge"|"cancel";
export type PipelinePlan={status:"ready";pipe:Pipe;updates:Map<string,Pipe>}|{status:"cancelled"}|{status:"invalid";message:string};

/** Prepares a transaction without mutating existing pipes or touching the renderer. */
export async function planPipeline(id:string,from:Point,q:Point,level:number,prior:Pipe[],plan:{hits:Crossing[]},buildings:()=>Building[],choose:(c:Crossing,allowBridge:boolean)=>Promise<CrossingChoice>,cancelled:()=>boolean=()=>false):Promise<PipelinePlan>{
  const updates=new Map<string,Pipe>();let next:Pipe={id,kind:"pipeline",from,to:q,level,junctions:[],bridges:[]};
  const length=Math.hypot(q.x-from.x,q.z-from.z);
   for(const c of plan.hits){
    const old=updates.get(c.pipeId)??prior.find(p=>p.id===c.pipeId)!;
    const atEnd=c.t<1e-6||c.t>1-1e-6;
    if(atEnd&&c.raised){return {status:"invalid",message:"No puedes conectar en una sección elevada. Elige un tramo a ras de suelo."};}
    const width=bridgeWidth(from,q,old),bounds=pipeBounds(next,buildings());
    const allowBridge=!atEnd&&Math.min(c.t-bounds.start,bounds.end-c.t)*length>width+.1;
    const decision=atEnd?"join":await choose(c,allowBridge);
    if(cancelled()||decision==="cancel")return {status:"cancelled"};
    if(decision==="join"){
     if(c.raised){return {status:"invalid",message:"No se puede unir a un tramo elevado; elige un puente."};}
     if(next.bridges?.some(b=>Math.hypot(b.at.x-c.at.x,b.at.z-c.at.z)<=b.halfWidth)){return {status:"invalid",message:"Cruces demasiado próximos para combinar puente y unión."};}
     next=addJunction(next,c.at);updates.set(old.id,addJunction(old,c.at));
    }else{
     if(!allowBridge){return {status:"invalid",message:"No hay espacio para elevar la tubería. Alarga el tramo."};}
     const bridge=bridgeFor(old,c.at,width);
     if((next.junctions??[]).some(p=>Math.hypot(p.x-c.at.x,p.z-c.at.z)<=bridge.halfWidth)){return {status:"invalid",message:"Cruces demasiado próximos para combinar puente y unión."};}
     next.bridges!.push(bridge);
    }
   }
 return {status:"ready",pipe:next,updates};
}
