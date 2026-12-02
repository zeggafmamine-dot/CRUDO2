import test from "node:test";
import assert from "node:assert/strict";
import {IndustrialSimulation} from "../src/simulation/industrial.ts";
import {ROAD_SPECS,roadPoint} from "../src/construction/roads.ts";
test("road types, intersections, collisions, undo and restoration",()=>{
 {const sim=new IndustrialSimulation();
  const a=sim.buildRoad("road",{x:-80,z:0},{x:80,z:0});assert.ok(a);
  assert.equal(ROAD_SPECS[a.roadType].width,8);assert.equal(sim.buildRoad("road",{x:-40,z:0},{x:40,z:0}),null);
  assert.deepEqual(roadPoint(sim.entities,{x:20,z:2}),{x:20,z:0});
  assert.ok(sim.buildRoad("avenue",{x:0,z:-80},{x:0,z:80}));
  assert.equal(sim.build("cottage",{x:40,z:4}),null);
  assert.ok(sim.build("cottage",{x:40,z:24}));
  assert.equal(sim.buildRoad("dirt_path",{x:20,z:24},{x:60,z:24}),null);
  assert.equal(sim.buildRoad("avenue",{x:1532,z:0},{x:1532,z:100}),null);
  assert.equal(sim.reading(a.id),null);assert.equal(sim.canUpgrade(a.id),false);
  assert.equal(sim.undoLast().removed.kind,"cottage");assert.equal(sim.undoLast().removed.roadType,"avenue");
  assert.deepEqual(IndustrialSimulation.restore(sim.snapshot()).entities,[a]);
 }
});
test("straight extensions trim existing coverage and remain individually undoable",()=>{
 {const sim=new IndustrialSimulation(),p=(x,z=0)=>({x,z});
 const a=sim.buildRoad("road",p(0),p(40));assert.ok(a);
 assert.equal(sim.buildRoad("road",p(10),p(30)),null);
 const b=sim.buildRoad("road",p(20),p(80));assert.deepEqual(b.from,p(40));assert.deepEqual(b.to,p(80));
 const c=sim.buildRoad("road",p(70),p(100));assert.deepEqual(c.from,p(80));
 const reverse=sim.buildRoad("road",p(30),p(-40));assert.deepEqual(reverse.from,p(0));assert.deepEqual(reverse.to,p(-40));
 assert.equal(sim.buildRoad("avenue",p(0),p(40)),null);
 assert.equal(sim.buildRoad("road",p(0,3),p(40,3)),null);
 assert.ok(sim.buildRoad("road",p(0,12),p(40,12)));
 assert.equal(sim.buildRoad("road",p(-60),p(120)),null); // multiple disjoint gaps
 const removed=sim.undoLast();assert.equal(removed.removed.kind,"road");assert.equal(sim.entities.length,4);
 }
});
test("diagonal extensions snap along the existing road axis rather than the grid",()=>{
 const roads=[{id:"r",kind:"road",roadType:"road",from:{x:0,z:0},to:{x:40,z:20}}];
 const origin={x:40,z:20},p=roadPoint(roads,{x:81,z:39},origin);
 assert.ok(Math.abs(p.z-p.x/2)<.00001);
 assert.deepEqual(roadPoint(roads,{x:40,z:60},origin),{x:40,z:60});
});
