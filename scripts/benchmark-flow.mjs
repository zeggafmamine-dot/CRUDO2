import {performance} from "node:perf_hooks";
import assert from "node:assert/strict";
import {FlowSolver,simulate} from "../src/construction/flow.ts";

const groups=500,steps=200,entities=[];
for(let i=0;i<groups;i++){
 const a={x:0,z:i*16},b={x:40,z:i*16},m={x:20,z:i*16};
 entities.push({id:"w"+i,kind:"well",at:a,level:3,running:true},
  {id:"t"+i,kind:"storage",at:b,level:10,running:true,stock:0},
  {id:"a"+i,kind:"pipeline",from:a,to:m,level:2},
  {id:"b"+i,kind:"pipeline",from:m,to:b,level:2});
}
function run(cached){
 const state=structuredClone(entities),solver=new FlowSolver();
 let readings;
 const start=performance.now();
 for(let i=0;i<steps;i++)readings=cached?solver.solve(state,1/16):simulate(state,1/16);
 return {ms:performance.now()-start,state,readings,builds:cached?solver.topologyBuilds:steps};
}
// Warm both modes; compare repeated medians to reduce JIT/timing noise.
run(false);run(true);
const fresh=[],reuse=[];
for(let i=0;i<5;i++){const a=run(false),b=run(true);assert.deepEqual(a.state,b.state);assert.deepEqual(a.readings,b.readings);fresh.push(a.ms);reuse.push(b.ms);assert.equal(b.builds,1);}
const median=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)];
const a=median(fresh),b=median(reuse);
console.log(JSON.stringify({entities:entities.length,steps,uncachedTopologyBuilds:steps,cachedTopologyBuilds:1,uncachedMedianMs:a,cachedMedianMs:b,speedup:a/b},null,2));
