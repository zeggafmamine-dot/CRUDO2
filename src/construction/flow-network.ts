import type {Pipe,Point} from "./sandbox.ts";
import {pipeNodes,pointKey} from "./pipes.ts";

type Edge={to:string;id:number};
type PipeShape={id:string;from:Point;to:Point;junctions:Point[]};
const same=(a:Point,b:Point)=>a.x===b.x&&a.z===b.z;

/** Ordered, undirected topology; each physical segment has one shared capacity. */
export class FlowNetwork {
 readonly adjacency=new Map<string,Edge[]>();
 readonly segments:number[][]=[];
 readonly remaining:Float64Array;
 readonly used:Float64Array;
 private readonly shapes:PipeShape[];
 constructor(pipes:Pipe[]){
  this.shapes=pipes.map(p=>({id:p.id,from:{...p.from},to:{...p.to},junctions:(p.junctions??[]).map(q=>({...q}))}));
  let count=0;
  for(const p of pipes){
   const nodes=pipeNodes(p),ids:number[]=[];
   for(let i=1;i<nodes.length;i++){
    const a=pointKey(nodes[i-1]),b=pointKey(nodes[i]),id=count++;
    ids.push(id);
    for(const [from,to] of [[a,b],[b,a]]){const list=this.adjacency.get(from)??[];list.push({to,id});this.adjacency.set(from,list);}
   }
   this.segments.push(ids);
  }
  this.remaining=new Float64Array(count);this.used=new Float64Array(count);
 }
 /** Compare geometry rather than object identity: joins, undo and in-place edits are safe. */
 matches(pipes:Pipe[]):boolean{
  if(pipes.length!==this.shapes.length)return false;
  for(let i=0;i<pipes.length;i++){
   const p=pipes[i],s=this.shapes[i],j=p.junctions;
   if(p.id!==s.id||!same(p.from,s.from)||!same(p.to,s.to)||(j?.length??0)!==s.junctions.length)return false;
   for(let n=0;n<s.junctions.length;n++)if(!same(j![n],s.junctions[n]))return false;
  }
  return true;
 }
 reset(pipes:Pipe[],dt:number,capacity:(level?:number)=>number){
  this.used.fill(0);
  for(let i=0;i<pipes.length;i++){
   const limit=capacity(pipes[i].level)*dt;
   for(const id of this.segments[i])this.remaining[id]=limit;
  }
 }
}
