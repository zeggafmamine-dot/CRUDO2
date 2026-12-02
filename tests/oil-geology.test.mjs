import test from "node:test";
import assert from "node:assert/strict";
import {OilField,GEO_COUNT,cellCentre,cellIndex,drillSpec} from "../src/construction/oil-geology.ts";
import {FlowSolver} from "../src/construction/flow.ts";
import {IndustrialSimulation} from "../src/simulation/industrial.ts";
const well=(at,level=1,id="w")=>({id,kind:"well",at,level,running:true});
test("seeded closed pockets have variable roof depths and finite volumes",()=>{
 const a=new OilField(123),b=new OilField(123),c=new OilField(124);
 assert.deepEqual(a.depth,b.depth);assert.notDeepEqual(a.depth,c.depth);
 assert.equal(a.depth.length,GEO_COUNT);assert.equal(new Set(a.pocket).size,10);
 assert.ok(a.depth.some(v=>v>0&&v<=180));assert.ok(a.depth.some(v=>v>3500));
 assert.ok(a.pocket.some(v=>v===0));assert.ok(a.totalRemaining>0);
 for(let i=0;i<GEO_COUNT;i++)assert.equal(cellIndex(cellCentre(i)),i);
 for(let i=1;i<10;i++){assert.ok(drillSpec(i+1).maxDepth>drillSpec(i).maxDepth);assert.ok(drillSpec(i+1).radius>drillSpec(i).radius);}
});
test("drilling requires an intersected pocket, then radius and depth limit accessible reserves",()=>{
 const f=new OilField(432),dry=f.pocket.findIndex(v=>!v),deep=f.depth.findIndex(v=>v>500),shallow=f.depth.findIndex(v=>v>0&&v<130);
 assert.equal(f.offer(well(cellCentre(dry),10),1).survey.status,"dry");
 assert.equal(f.offer(well(cellCentre(deep),1),1).survey.status,"deep");
 const a=f.offer(well(cellCentre(shallow),1),1),b=f.offer(well(cellCentre(shallow),10),1);
 assert.equal(a.survey.status,"active");assert.ok(b.cells.length>a.cells.length);assert.ok(b.cells.every(c=>f.pocket[c.index]===f.pocket[shallow]));
});
test("only delivered petroleum depletes shared reserves; forecasts and disconnected wells do not",()=>{
 const f=new OilField(321),i=f.depth.findIndex(v=>v>0&&v<150),at=cellCentre(i),w=well(at,1);
 const tank={id:"t",kind:"storage",at:{x:at.x+100,z:at.z},level:1,stock:0},pipe={id:"p",kind:"pipeline",from:at,to:tank.at,level:2};
 const solver=new FlowSolver(),before=f.totalRemaining;
 solver.solve([w],1,f);assert.equal(f.totalRemaining,before);
 solver.solve([w,tank,pipe],0,f);assert.equal(f.totalRemaining,before);
 const result=solver.solve([w,tank,pipe],1,f);assert.ok(result.get("w").rate>0);
 assert.ok(Math.abs(before-f.totalRemaining-tank.stock)<1e-6);
 const ledger=f.begin(),offer=f.offer(w,1,ledger);f.withdraw(offer,offer.volume,ledger);assert.ok(ledger.every((v,i)=>v<=f.begin()[i]&&v>=0));
 const copy=IndustrialSimulation.restore(new IndustrialSimulation([w,tank,pipe],0,1,f).snapshot());assert.equal(copy.field.totalRemaining,f.totalRemaining);assert.deepEqual(copy.field.depth,f.depth);
});
