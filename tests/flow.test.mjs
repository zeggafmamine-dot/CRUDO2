import test from "node:test";
import assert from "node:assert/strict";
import {simulate,FlowSolver,wellRate,storageCapacity,pipeSpec,PIPE_LEVELS} from "../src/construction/flow.ts";
const p=(x,z=0)=>({x,z});
const w=(id,level,x=0)=>({id,kind:"well",level,at:p(x),running:true});
const t=(id,level,x=40,stock=0)=>({id,kind:"storage",level,at:p(x),running:true,stock});
const pipe=(id,level,from,to)=>({id,kind:"pipeline",level,from,to});
test("five pipe tiers and ten increasing production/storage tiers",()=>{
 assert.equal(PIPE_LEVELS.length,5);for(let i=2;i<=5;i++){assert.ok(pipeSpec(i).capacity>pipeSpec(i-1).capacity);assert.ok(pipeSpec(i).radius>pipeSpec(i-1).radius);}for(let i=2;i<=10;i++){assert.ok(wellRate(i)>wellRate(i-1));assert.ok(storageCapacity(i)>storageCapacity(i-1));}
});
test("normal flow, bottleneck and stopped well",()=>{
 const a=w("w",3),b=t("t",10),c=pipe("p",1,a.at,b.at);
 let r=simulate([a,b,c],1);assert.equal(r.get("w").signal,"yellow");assert.equal(r.get("p").rate,300);assert.equal(b.stock,300);
 c.level=2;r=simulate([a,b,c],1);assert.equal(r.get("w").signal,"green");assert.equal(b.stock,780);
 a.running=false;r=simulate([a,b,c],1);assert.equal(r.get("w").signal,"red");assert.equal(r.get("p").rate,0);assert.equal(b.stock,780);
});
test("full tank receiving excess is yellow; stopped tank is red; no stock overflow",()=>{
 const a=w("w",1),b=t("t",1,40,230),c=pipe("p",1,a.at,b.at);
 let r=simulate([a,b,c],1);assert.equal(b.stock,240);assert.equal(r.get("t").signal,"yellow");assert.equal(r.get("t").blocked,110);assert.equal(r.get("p").rate,10);assert.equal(r.get("w").signal,"yellow");
 a.running=false;r=simulate([a,b,c],1);assert.equal(r.get("t").signal,"green");
 b.running=false;a.running=true;r=simulate([a,b,c],1);assert.equal(r.get("t").signal,"red");assert.equal(r.get("t").rate,0);assert.equal(b.stock,240);
});
test("shared trunk, reverse connections and junctions respect capacity",()=>{
 const a=w("a",3,0),b=w("b",3,8),tank=t("t",10,40);
 const pipes=[pipe("a1",2,p(0),p(20)),pipe("b1",2,p(20),p(8)),pipe("trunk",1,p(40),p(20))];
 const r=simulate([a,b,tank,...pipes],1);assert.equal(tank.stock,300);assert.equal(r.get("trunk").rate,300);assert.equal(r.get("a").rate+r.get("b").rate,300);
});
test("alternate tank prevents false overflow and zero-time refresh never stores oil",()=>{
 const a=w("w",1),full=t("full",1,40,240),empty=t("empty",2,80),pipes=[pipe("a",1,a.at,full.at),pipe("b",1,a.at,empty.at)];
 const r=simulate([a,full,empty,...pipes],0);assert.equal(empty.stock,0);assert.equal(r.get("full").signal,"green");assert.equal(r.get("w").signal,"green");
});

test("reused topology tracks capacity, storage and operating state without rebuilding",()=>{
 const a=w("w",3),b=t("t",10),c=pipe("p",1,a.at,b.at),entities=[a,b,c];
 const solver=new FlowSolver();
 assert.equal(solver.solve(entities,1).get("p").rate,300);
 c.level=2;assert.equal(solver.solve(entities,1).get("p").rate,480);
 b.running=false;assert.equal(solver.solve(entities,1).get("p").rate,0);
 b.running=true;b.stock=0;
 assert.equal(solver.solve(entities,0).get("w").rate,480);
 assert.equal(b.stock,0);assert.equal(solver.topologyBuilds,1);
});
test("topology rebuilds on connection geometry changes, removal and undo",()=>{
 const a=w("w",1),b=t("t",10,40);
 const c=pipe("p",1,p(0),p(20)),d=pipe("q",1,p(20),p(40));
 const entities=[a,b,c,d],solver=new FlowSolver();
 assert.equal(solver.solve(entities,0).get("w").rate,120);
 d.from.x=24;assert.equal(solver.solve(entities,0).get("w").rate,0);
 d.from.x=20;assert.equal(solver.solve(entities,0).get("w").rate,120);
 c.junctions=[p(8)];assert.equal(solver.solve(entities,0).get("w").rate,120);
 entities.pop();assert.equal(solver.solve(entities,0).get("w").rate,0);
 entities.push(d);assert.equal(solver.solve(entities,0).get("w").rate,120);
 assert.equal(solver.topologyBuilds,6);
});
test("cached and fresh solvers agree across hundreds of steps and changing networks",()=>{
 const source=[w("a",3,0),w("b",4,8),t("t",5,40),t("u",3,80),
  pipe("a1",2,p(0),p(20)),pipe("b1",2,p(8),p(20)),
  pipe("trunk",1,p(20),p(40)),pipe("branch",2,p(20),p(80))];
 const cached=structuredClone(source),fresh=structuredClone(source),solver=new FlowSolver();
 for(let i=0;i<200;i++){
  for(const e of [cached,fresh]){
   const tank=e.find(x=>x.id==="t"),well=e.find(x=>x.id==="b"),trunk=e.find(x=>x.id==="trunk"),branch=e.find(x=>x.id==="branch");
   if(i%11===0)tank.stock=0;
   if(i%19===0)well.running=!well.running;
   if(i%23===0)trunk.level=(trunk.level%5)+1;
   if(i===50)branch.junctions=[p(40)];
   if(i===100)branch.junctions=[];
   if(i===150)e.reverse();
  }
  const dt=i%7===0?0:1/16;
  assert.deepEqual(solver.solve(cached,dt),simulate(fresh,dt));
  assert.deepEqual(cached,fresh);
 }
 assert.equal(solver.topologyBuilds,4);
});
