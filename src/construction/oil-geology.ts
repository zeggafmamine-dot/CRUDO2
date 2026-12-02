import type {Building,Point} from "./sandbox.ts";
import {HALF as MAP_HALF} from "./site-geometry.ts";
import {normalizeLevel} from "./buildings.ts";
export const GEO_CELL=48,GEO_SIZE=MAP_HALF*2/GEO_CELL,GEO_COUNT=GEO_SIZE*GEO_SIZE;
export const DRILL_DEPTHS=[180,350,600,950,1400,2000,2800,3800,5000,6500] as const;
export const DRAIN_RADII=[60,90,125,170,220,280,350,430,520,650] as const;
export function drillSpec(level=1){const i=normalizeLevel(level)-1;return {maxDepth:DRILL_DEPTHS[i],radius:DRAIN_RADII[i]};}
export type WellSurvey={status:"dry"|"deep"|"depleted"|"active";depth:number|null;maxDepth:number;radius:number;cells:number};
export type OilOffer={survey:WellSurvey;volume:number;cells:{index:number;volume:number}[]};
export type OilFieldSnapshot={seed:number;remaining:number[]};
export type OilCell={pocket:number;depth:number;thickness:number;remaining:number;initial:number};
function random(seed:number){let n=seed>>>0;return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};}
export function geologicalSeed(map:string,session:number){let h=session|0;for(const c of map)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;}
export function cellIndex(p:Point){const x=Math.floor((p.x+MAP_HALF)/GEO_CELL),z=Math.floor((p.z+MAP_HALF)/GEO_CELL);return x>=0&&x<GEO_SIZE&&z>=0&&z<GEO_SIZE?z*GEO_SIZE+x:-1;}
export function cellCentre(i:number):Point{return {x:(i%GEO_SIZE+.5)*GEO_CELL-MAP_HALF,z:(Math.floor(i/GEO_SIZE)+.5)*GEO_CELL-MAP_HALF};}
/** Discrete 2.5D reservoir volumes: a top depth and thickness per cell. All
 * cells of one connected pocket share finite reserves; no seismic realism implied. */
export class OilField{
 readonly pocket=new Uint16Array(GEO_COUNT);
 readonly depth=new Uint16Array(GEO_COUNT);
 readonly thickness=new Uint16Array(GEO_COUNT);
 readonly initial=new Float64Array(GEO_COUNT);
 private remaining=new Float64Array(GEO_COUNT);
 readonly seed:number;
 constructor(seed:number){
  this.seed=seed;
  const rng=random(seed),zones=[[-1000,-1000],[0,-1000],[1000,-1000],[-1000,0],[0,0],[1000,0],[-1000,1000],[0,1000],[1000,1000]];
  const depths=[65,210,420,760,1200,1850,2600,3450,4700];
  // Shuffle depth bands so every map has accessible and deeper discoveries.
  for(let i=depths.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[depths[i],depths[j]]=[depths[j],depths[i]];}
  for(let j=0;j<zones.length;j++){
   const [zx,zz]=zones[j],cx=zx+(rng()-.5)*140,cz=zz+(rng()-.5)*140;
   const rx=250+rng()*130,rz=190+rng()*155,angle=rng()*Math.PI,ca=Math.cos(angle),sa=Math.sin(angle),phase=rng()*Math.PI*2;
   const base=depths[j]+Math.floor(rng()*35),thick=24+rng()*72;
   for(let i=0;i<GEO_COUNT;i++){
    const p=cellCentre(i),x=p.x-cx,z=p.z-cz,u=(x*ca+z*sa)/rx,v=(-x*sa+z*ca)/rz,a=Math.atan2(v,u),r=Math.hypot(u,v);
    const edge=1+.13*Math.cos(a*3+phase)+.07*Math.sin(a*5-phase);
    if(r>edge||this.pocket[i])continue;
    this.pocket[i]=j+1;
    this.depth[i]=Math.round(base+Math.max(0,r*r)*(j===depths.indexOf(65)?48:120+base*.16)+12*Math.sin(u*2+phase)+8*Math.cos(v*3-phase));
    this.thickness[i]=Math.max(6,Math.round(thick*(1-.65*Math.min(1,r))));
    // Gameplay barrels, not a geological reserve estimate.
    this.initial[i]=Math.round(GEO_CELL*GEO_CELL*this.thickness[i]*.32);
   }
  }
  this.remaining.set(this.initial);
 }
 get totalRemaining(){return this.remaining.reduce((a,b)=>a+b,0);}
 cell(i:number):OilCell|null{return i>=0&&i<GEO_COUNT&&this.pocket[i]?{pocket:this.pocket[i],depth:this.depth[i],thickness:this.thickness[i],remaining:this.remaining[i],initial:this.initial[i]}:null;}
 begin(){return this.remaining.slice();}
 commit(ledger:Float64Array){this.remaining.set(ledger);}
 snapshot():OilFieldSnapshot{return {seed:this.seed,remaining:Array.from(this.remaining)};}
 static restore(s:OilFieldSnapshot){const field=new OilField(s.seed);if(s.remaining.length!==GEO_COUNT)throw Error("Reservas incompatibles");field.remaining.set(s.remaining.map((v,i)=>Number.isFinite(v)?Math.max(0,Math.min(field.initial[i],v)):field.initial[i]));return field;}
 offer(well:Building,days:number,ledger:Float64Array=this.remaining):OilOffer{
  const {maxDepth,radius}=drillSpec(well.level),i=cellIndex(well.at),pocket=i>=0?this.pocket[i]:0,depth=pocket?this.depth[i]:null;
  const survey:WellSurvey={status:"dry",depth,maxDepth,radius,cells:0};
  const cells:OilOffer["cells"]=[];let volume=0;
  if(!pocket)return {survey,volume,cells};
  if(depth!==null&&depth>maxDepth){survey.status="deep";return {survey,volume,cells};}
  const dt=Math.max(0,days);
  const x0=Math.max(0,Math.floor((well.at.x-radius+MAP_HALF)/GEO_CELL)),x1=Math.min(GEO_SIZE-1,Math.floor((well.at.x+radius+MAP_HALF)/GEO_CELL));
  const z0=Math.max(0,Math.floor((well.at.z-radius+MAP_HALF)/GEO_CELL)),z1=Math.min(GEO_SIZE-1,Math.floor((well.at.z+radius+MAP_HALF)/GEO_CELL));
  for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
   const index=z*GEO_SIZE+x,p=cellCentre(index);
   if(this.pocket[index]!==pocket||this.depth[index]>maxDepth||(index!==i&&Math.hypot(p.x-well.at.x,p.z-well.at.z)>radius))continue;
   if(ledger[index]<=1e-7)continue;
   const amount=Math.min(ledger[index],(35+this.thickness[index]*1.4)*dt);
   if(amount>0){cells.push({index,volume:amount});volume+=amount;}
  }
  survey.cells=cells.length;survey.status=volume>1e-7?"active":"depleted";return {survey,volume,cells};
 }
 withdraw(offer:OilOffer,volume:number,ledger:Float64Array){
  const ratio=offer.volume>0?Math.max(0,Math.min(1,volume/offer.volume)):0;
  for(const c of offer.cells)ledger[c.index]=Math.max(0,ledger[c.index]-c.volume*ratio);
 }
}
