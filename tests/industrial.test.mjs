import test from "node:test";
import assert from "node:assert/strict";
import {IndustrialSimulation} from "../src/simulation/industrial.ts";

const p=(x,z=0)=>({x,z});
test("headless construction, flow, upgrades, stop and drain",async()=>{
 const sim=new IndustrialSimulation();
 const well=sim.build("well",p(0),1),tank=sim.build("storage",p(40),2);
 assert.ok(well&&tank);
 assert.equal(sim.build("well",p(0)),null);
 const connected=await sim.connect(well.at,tank.at,1);
 assert.equal(connected.status,"ready");
 sim.advance(1);assert.equal(sim.day,1);assert.equal(sim.reading(tank.id).stock,120);
 assert.equal(sim.upgrade(well.id).entity.level,2);
 sim.advance(1);assert.equal(sim.reading(tank.id).stock,360);
 assert.equal(sim.toggle(well.id),false);
 sim.advance(1);assert.equal(sim.reading(tank.id).stock,360);
 assert.equal(sim.drain(tank.id),360);assert.equal(sim.reading(tank.id).stock,0);
 assert.equal(sim.setPipeLevel(connected.pipe.id,5).level,5);
 assert.equal(sim.undoLast().removed.id,connected.pipe.id);
 assert.equal(sim.reading(well.id).rate,0);
});
test("snapshot isolates independent deterministic simulations",async()=>{
 const original=new IndustrialSimulation([
  {id:"w",kind:"well",at:p(0),level:1},
  {id:"t",kind:"storage",at:p(40),level:2},
  {id:"p",kind:"pipeline",from:p(0),to:p(40),level:1}
 ]);
 const initial=original.snapshot(),a=IndustrialSimulation.restore(initial),b=IndustrialSimulation.restore(initial);
 a.advance(2);b.advance(2);assert.deepEqual(a.snapshot(),b.snapshot());
 assert.equal(original.day,0);assert.equal(initial.entities[1].stock,undefined);
 a.drain("t");assert.equal(b.reading("t").stock,240);
 assert.equal(a.reading("t").stock,0);
});
test("clock keeps the existing real-time interval and pause semantics",()=>{
 const sim=new IndustrialSimulation();
 assert.equal(sim.tick(100),false);assert.equal(sim.tick(599),false);
 assert.equal(sim.tick(600),true);assert.equal(sim.day,0.0625);
 sim.setSpeed(4);sim.tick(1100);assert.equal(sim.day,0.3125);
 sim.tick(1600,true);assert.equal(sim.day,0.3125);
 sim.setSpeed(0);sim.tick(2100);assert.equal(sim.day,0.3125);
 sim.setSpeed(1);sim.tick(10000);assert.equal(sim.day,0.4375);
});
test("crossing transaction and undo preserve junctions without a renderer",async()=>{
 const sim=new IndustrialSimulation();
 const old=await sim.connect(p(-40),p(40),1);
 const join=await sim.connect(p(0,-40),p(0,40),1,async()=>"join");
 assert.equal(join.status,"ready");assert.equal(sim.get(old.pipe.id).junctions.length,1);
 assert.equal(sim.undoLast().updated.length,1);assert.equal(sim.get(old.pipe.id).junctions.length,0);
 const cancel=await sim.connect(p(0,-40),p(0,40),1,async()=>"cancel");
 assert.equal(cancel.status,"cancelled");assert.equal(sim.entities.length,1);
 const bridge=await sim.connect(p(0,-40),p(0,40),1,async()=>"bridge");
 assert.equal(bridge.status,"ready");assert.equal(bridge.pipe.bridges.length,1);
 assert.equal(sim.get(old.pipe.id).junctions.length,0);
});
test("concurrent state mutation cancels a stale crossing plan",async()=>{
 const sim=new IndustrialSimulation();const old=await sim.connect(p(-40),p(40));
 const result=await sim.connect(p(0,-40),p(0,40),1,async()=>{sim.remove(old.pipe.id);return "join";});
 assert.equal(result.status,"cancelled");assert.equal(sim.entities.length,0);assert.equal(sim.pendingCrossing,false);
});

test("industrial simulation reuses topology between ticks and updates it on construction",async()=>{
 const sim=new IndustrialSimulation();
 assert.equal(sim.flowTopologyBuilds,1);
 const well=sim.build("well",p(0),1),tank=sim.build("storage",p(40),2);
 assert.ok(well&&tank);
 assert.equal(sim.flowTopologyBuilds,1);
 const result=await sim.connect(well.at,tank.at,1);
 assert.equal(result.status,"ready");assert.equal(sim.flowTopologyBuilds,2);
 for(let i=0;i<100;i++)sim.advance(1/16);
 sim.toggle(well.id);sim.drain(tank.id);sim.setPipeLevel(result.pipe.id,2);
 assert.equal(sim.flowTopologyBuilds,2);
 sim.undoLast();assert.equal(sim.flowTopologyBuilds,3);
});
