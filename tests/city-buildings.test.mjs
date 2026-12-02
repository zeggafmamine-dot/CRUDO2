import test from "node:test";
import assert from "node:assert/strict";
import {CITY_KINDS,buildingSpec} from "../src/construction/buildings.ts";
import {IndustrialSimulation} from "../src/simulation/industrial.ts";
import {pipeBlocked} from "../src/construction/pipes.ts";
test("city buildings occupy land but have no oil or upgrade mechanics",async()=>{
 {const sim=new IndustrialSimulation();
  const e=sim.build("refinery",{x:0,z:0},10);assert.ok(e);assert.equal(e.level,1);
  assert.equal(sim.build("cottage",{x:0,z:0}),null);assert.equal(sim.canUpgrade(e.id),false);
  assert.equal(sim.upgrade(e.id),null);assert.equal(sim.toggle(e.id),null);assert.equal(sim.reading(e.id),null);
  assert.ok(pipeBlocked(sim.entities,{x:0,z:0},{x:100,z:0}));
  assert.equal((await sim.connect({x:0,z:0},{x:100,z:0})).status,"invalid");
  assert.ok(sim.build("cottage",{x:100,z:0}));assert.equal(sim.undoLast().removed.kind,"cottage");
  assert.equal(IndustrialSimulation.restore(sim.snapshot()).entities[0].kind,"refinery");
 }
});
