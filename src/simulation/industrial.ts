import {isBuilding,inside,canPipe,type Building,type Entity,type Pipe,type Point} from "../construction/sandbox.ts";
import {type BuildingKind,buildingLevel,isOilBuilding} from "../construction/buildings.ts";
import {intersections,pipeBlocked,type Crossing} from "../construction/pipes.ts";
import {planPipeline,type CrossingChoice} from "../construction/pipeline-plan.ts";
import {createBuilding,canUpgradeBuilding,upgradeBuilding,toggleBuilding,drainStorage,normalizePipeLevel} from "../construction/operations.ts";
import {FlowSolver,DAYS_PER_SECOND,type Reading} from "../construction/flow.ts";
import {OilField,type OilFieldSnapshot} from "../construction/oil-geology.ts";
import {planRoadPlacement,type Road,type RoadKind} from "../construction/roads.ts";

export type ConnectResult={status:"ready";pipe:Pipe;updated:Pipe[]}|{status:"cancelled"}|{status:"invalid";message:string};
export type UndoResult={removed:Entity;updated:Pipe[]};
export interface IndustrialSnapshot {day:number;speed:number;entities:Entity[];geology?:OilFieldSnapshot}

/** Industrial state and actions; no renderer, DOM, animation frame or browser clock. */
export class IndustrialSimulation {
 private state:Entity[];
 private serial:number;
 private lastPipeUndo:{id:string;previous:Pipe[]}|null=null;
 private revision=0;
 private connecting=false;
 private lastFlow=0;
 private elapsedDays=0;
 private timeSpeed=1;
 private readings=new Map<string,Reading>();
 private readonly flow=new FlowSolver();
 readonly field?:OilField;
 constructor(entities:Entity[]=[],day=0,speed=1,field?:OilField){
  this.field=field;
  // Keep the existing session entity references for the browser adapter.
  // Use snapshot()/restore() for isolated copies and headless experiments.
  this.state=entities.slice();this.serial=entities.length;
  this.elapsedDays=Number.isFinite(day)?Math.max(0,day):0;
  this.setSpeed(speed);this.refresh();
 }
 get entities(){return this.state.slice();}
 get day(){return this.elapsedDays;}
 get speed(){return this.timeSpeed;}
 get pendingCrossing(){return this.connecting;}
 get flowTopologyBuilds(){return this.flow.topologyBuilds;}
 get(id:string|null){return this.state.find(e=>e.id===id);}
 reading(id:string){return this.readings.get(id)??null;}
 buildings(){return this.state.filter(isBuilding);}
 pipes(){return this.state.filter((e):e is Pipe=>e.kind==="pipeline");}
 snapshot():IndustrialSnapshot{return {day:this.day,speed:this.speed,entities:structuredClone(this.state),...(this.field?{geology:this.field.snapshot()}:{})};}
 static restore(snapshot:IndustrialSnapshot){return new IndustrialSimulation(structuredClone(snapshot.entities),snapshot.day,snapshot.speed,snapshot.geology?OilField.restore(snapshot.geology):undefined);}
 private nextId(){let id:string;do{id="local-"+(++this.serial);}while(this.get(id));return id;}
 private refresh(){this.readings=this.flow.solve(this.state,0,this.field);}
 private changed(){this.revision++;this.refresh();}
 setSpeed(speed:number){this.timeSpeed=[0,1,4].includes(speed)?speed:1;}
 /** Deterministic simulated days, independent of render speed or real time. */
 advance(days:number){
  days=Number.isFinite(days)?Math.max(0,days):0;
  if(this.connecting)return;
  this.elapsedDays+=days;this.readings=this.flow.solve(this.state,days,this.field);
 }
 /** Optional real-time adapter, driven by timestamps supplied by the caller. */
 tick(now:number,suspended=false):boolean{
  if(!Number.isFinite(now))return false;
  if(!this.lastFlow)this.lastFlow=now;
  if(now-this.lastFlow<500)return false;
  const seconds=Math.min(1,(now-this.lastFlow)/1000);this.lastFlow=now;
  if(suspended||this.connecting)return false;
  this.advance(seconds*DAYS_PER_SECOND*this.speed);return true;
 }
 build(kind:BuildingKind,point:Point,level=1):Building|null{
  const e=createBuilding(this.state,kind,point,buildingLevel(kind,level),()=>this.nextId());
  if(!e)return null;this.state.push(e);this.changed();return e;
 }
 buildRoad(roadType:RoadKind,from:Point,to:Point):Road|null{
  if(this.connecting)return null;
  const plan=planRoadPlacement(this.state,roadType,from,to);if(plan.status!=="ready")return null;
  const road:Road={id:this.nextId(),kind:"road",roadType,from:plan.from,to:plan.to};
  this.state.push(road);this.changed();return road;
 }
 canUpgrade(id:string){const e=this.get(id);return !!e&&isBuilding(e)&&canUpgradeBuilding(this.state,e);}
 upgrade(id:string){const e=this.get(id);if(!e||!isBuilding(e))return null;
  const connected=upgradeBuilding(this.state,e);if(!connected)return null;
  this.changed();return {entity:e,connected};
 }
 toggle(id:string){const e=this.get(id);if(!e||!isBuilding(e)||!isOilBuilding(e.kind))return null;
  const running=toggleBuilding(e);this.changed();return running;
 }
 drain(id:string){const e=this.get(id);if(e?.kind!=="storage")return null;
  const amount=drainStorage(e);this.changed();return amount;
 }
 setPipeLevel(id:string,level:number){const e=this.get(id);if(e?.kind!=="pipeline")return null;
  e.level=normalizePipeLevel(level);this.changed();return e;
 }
 remove(id:string){const e=this.get(id);if(!e)return null;
  this.state=this.state.filter(x=>x.id!==id);this.changed();return e;
 }
 undoLast():UndoResult|null{
  if(this.connecting)return null;
  const last=this.state.at(-1);if(!last)return null;
  const prior=this.lastPipeUndo?.id===last.id?this.lastPipeUndo.previous:null;
  this.state=this.state.filter(e=>e.id!==last.id);
  const updated:Pipe[]=[];
  if(prior){for(const p of prior){const current=this.get(p.id);if(current?.kind==="pipeline"){
    current.junctions=p.junctions;current.bridges=p.bridges;updated.push(current);
  }}this.lastPipeUndo=null;}
  this.changed();return {removed:last,updated};
 }
 async connect(from:Point,to:Point,level=1,choose:(c:Crossing,allowBridge:boolean)=>Promise<CrossingChoice>=async()=>"cancel",cancelled:()=>boolean=()=>false):Promise<ConnectResult>{
  if(this.connecting||cancelled())return {status:"cancelled"};
  if(!inside(to)||!canPipe(this.state,from,to)||pipeBlocked(this.state,from,to))return {status:"invalid",message:"Tramo inválido: duplicado, edificio atravesado o fuera del mapa."};
  const plan=intersections(from,to,this.pipes());if(plan.overlap)return {status:"invalid",message:"No se permite superponer tuberías en el mismo recorrido."};
  this.connecting=true;
  const revision=this.revision;
  const stale=()=>cancelled()||revision!==this.revision;
  const prior=this.pipes().map(p=>({...p,junctions:[...(p.junctions??[])],bridges:[...(p.bridges??[])]}));
  try{
   const result=await planPipeline(this.nextId(),{...from},{...to},normalizePipeLevel(level),prior,plan,()=>this.buildings(),choose,stale);
   if(stale())return {status:"cancelled"};
   if(result.status!=="ready")return result;
   const {pipe,updates}=result;
   this.state=this.state.map(e=>updates.get(e.id)??e);
   this.state.push(pipe);this.lastPipeUndo={id:pipe.id,previous:prior};
   this.changed();return {status:"ready",pipe,updated:[...updates.values()]};
  }finally{this.connecting=false;}
 }
}
