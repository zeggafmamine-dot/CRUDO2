import type {Point,Building} from "./sandbox.ts";
import {ROAD_SPECS,roadLength,type Road,type RoadKind} from "./roads.ts";
import {canonical,pointKey} from "./pipes.ts";
import {buildingSpec} from "./buildings.ts";
export interface RoadJunction {at:Point;roadIds:string[];kind:RoadKind;polygon:Point[];ownerId:string}
export interface RoadLayout {intervals:[number,number][];junctions:RoadJunction[]}
export interface RoadPlan {layouts:Map<string,RoadLayout>;junctions:RoadJunction[]}
type Node={at:Point;roads:Map<string,number>};
const E=1e-6;
const cross=(a:Point,b:Point,c:Point)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
export function convexHull(points:Point[]):Point[]{
 const a=points.slice().sort((p,q)=>p.x-q.x||p.z-q.z).filter((p,i,all)=>!i||Math.hypot(p.x-all[i-1].x,p.z-all[i-1].z)>E);
 if(a.length<3)return a;
 const half=(p:Point[])=>{const h:Point[]=[];for(const q of p){while(h.length>1&&cross(h[h.length-2],h[h.length-1],q)<=E)h.pop();h.push(q);}h.pop();return h;};
 return [...half(a),...half(a.slice().reverse())];
}
/** Endpoints and true segment crossings share a node. Each incident arm reserves
 * a bounded setback so adjacent junctions never consume the same road interval. */
export function planRoadNetwork(roads:readonly Road[]):RoadPlan{
 const nodes=new Map<string,Node>(),byId=new Map(roads.map(r=>[r.id,r])),lengths=new Map(roads.map(r=>[r.id,roadLength(r)]));
 const add=(p:Point,r:Road,t:number)=>{const at=canonical(p),key=pointKey(at);let n=nodes.get(key);if(!n){n={at,roads:new Map()};nodes.set(key,n);}n.roads.set(r.id,Math.max(0,Math.min(1,t)));};
 for(const r of roads){add(r.from,r,0);add(r.to,r,1);}
 for(let i=0;i<roads.length;i++)for(let j=i+1;j<roads.length;j++){
  const a=roads[i],b=roads[j],ax=a.to.x-a.from.x,az=a.to.z-a.from.z,bx=b.to.x-b.from.x,bz=b.to.z-b.from.z,dx=b.from.x-a.from.x,dz=b.from.z-a.from.z;
  const det=ax*bz-az*bx;if(Math.abs(det)<=E*Math.hypot(ax,az)*Math.hypot(bx,bz))continue;
  const t=(dx*bz-dz*bx)/det,u=(dx*az-dz*ax)/det;
  if(t<-E||t>1+E||u<-E||u>1+E)continue;
  const at={x:a.from.x+ax*t,z:a.from.z+az*t};add(at,a,t);add(at,b,u);
 }
 const perRoad=new Map<string,{node:Node;t:number}[]>(),cuts=new Map<string,[number,number][]>(),layouts=new Map<string,RoadLayout>();
 for(const r of roads){perRoad.set(r.id,[]);cuts.set(r.id,[]);layouts.set(r.id,{intervals:[],junctions:[]});}
 for(const node of nodes.values())for(const [id,t] of node.roads)perRoad.get(id)!.push({node,t});
 for(const list of perRoad.values())list.sort((a,b)=>a.t-b.t);
 const junctions:RoadJunction[]=[];
 for(const n of nodes.values()){
  if(n.roads.size<2)continue;
  const incident=[...n.roads.keys()].map(id=>byId.get(id)!).sort((a,b)=>ROAD_SPECS[b.roadType].rank-ROAD_SPECS[a.roadType].rank||a.id.localeCompare(b.id));
  const owner=incident[0],maxHalf=ROAD_SPECS[owner.roadType].width/2;
  // A degree-two straight continuation is not an intersection. Keep both
  // ribbons, shoulders and markings intact. A width change needs a taper.
  const arms:{road:Road;x:number;z:number}[]=[];
  for(const r of incident){const t=n.roads.get(r.id)!,length=lengths.get(r.id)!;if(length<E)continue;
   const x=(r.to.x-r.from.x)/length,z=(r.to.z-r.from.z)/length;
   if(t>E)arms.push({road:r,x:-x,z:-z});if(t<1-E)arms.push({road:r,x,z});
  }
  const straight=arms.length===2&&Math.abs(arms[0].x*arms[1].z-arms[0].z*arms[1].x)<1e-5&&arms[0].x*arms[1].x+arms[0].z*arms[1].z<-.99999;
  if(straight&&arms[0].road.roadType===arms[1].road.roadType)continue;
  const points:Point[]=[];
  for(const r of incident){
   const t=n.roads.get(r.id)!,length=lengths.get(r.id)!;if(length<E)continue;
   const list=perRoad.get(r.id)!,index=list.findIndex(e=>e.node===n),half=ROAD_SPECS[r.roadType].width/2;
   const dx=(r.to.x-r.from.x)/length,dz=(r.to.z-r.from.z)/length;
   let lo=t*length,hi=lo;
   for(const direction of [-1,1]){
    const other=list[index+direction];if(!other)continue;
    const available=Math.abs(other.t-t)*length;
    const setback=Math.min(available*.45,Math.max(half+1,maxHalf*1.6));
    if(setback<E)continue;
    const u=t*length+direction*setback,x=r.from.x+dx*u,z=r.from.z+dz*u;
    points.push({x:x-dz*half,z:z+dx*half},{x:x+dz*half,z:z-dx*half});
    // A cross section at the node prevents pinched seams at short or acute arms.
    if(!straight)points.push({x:n.at.x-dz*half,z:n.at.z+dx*half},{x:n.at.x+dz*half,z:n.at.z-dx*half});
    lo=Math.min(lo,u);hi=Math.max(hi,u);
   }
   if(hi-lo>E)cuts.get(r.id)!.push([lo,hi]);
  }
  const polygon=convexHull(points);if(polygon.length<3)continue;
  const junction={at:n.at,roadIds:incident.map(r=>r.id),kind:owner.roadType,polygon,ownerId:owner.id};
  junctions.push(junction);layouts.get(owner.id)!.junctions.push(junction);
 }
 for(const r of roads){
  const length=lengths.get(r.id)!,list=cuts.get(r.id)!.sort((a,b)=>a[0]-b[0]);let start=0;
  for(const [a,b] of list){if(a-start>E)layouts.get(r.id)!.intervals.push([start,a]);start=Math.max(start,b);}
  if(length-start>E)layouts.get(r.id)!.intervals.push([start,length]);
 }
 return {layouts,junctions};
}
let cachedRoads:Road[]=[],cachedPlan:RoadPlan|null=null;
export function roadNetwork(roads:readonly Road[]):RoadPlan{
 if(cachedPlan&&roads.length===cachedRoads.length&&roads.every((r,i)=>r===cachedRoads[i]))return cachedPlan;
 cachedRoads=roads.slice();return cachedPlan=planRoadNetwork(roads);
}
/** Convex junction footprint vs rectangular building, using separating axes. */
export function junctionBlocksBuilding(j:RoadJunction,b:Building,level=b.level){
 const s=buildingSpec(b.kind,level),hx=s.width/2,hz=s.depth/2,polygon=j.polygon;
 const axes:Point[]=[{x:1,z:0},{x:0,z:1}];
 for(let i=0;i<polygon.length;i++){const a=polygon[i],c=polygon[(i+1)%polygon.length];axes.push({x:-(c.z-a.z),z:c.x-a.x});}
 for(const axis of axes){const p=polygon.map(v=>(v.x-b.at.x)*axis.x+(v.z-b.at.z)*axis.z),radius=hx*Math.abs(axis.x)+hz*Math.abs(axis.z);
  if(Math.max(...p)<=-radius+E||Math.min(...p)>=radius-E)return false;
 }
 return true;
}
