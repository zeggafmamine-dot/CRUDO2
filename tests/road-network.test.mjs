import test from "node:test";
import assert from "node:assert/strict";
import {planRoadNetwork,junctionBlocksBuilding} from "../src/construction/road-network.ts";
const road=(id,roadType,x,z,xx,zz)=>({id,kind:"road",roadType,from:{x,z},to:{x:xx,z:zz}});
test("crossing and T-junction split existing ribbons and give priority to widest road",()=>{
 const a=road("a","road",-60,0,60,0),b=road("b","avenue",0,-60,0,60),c=road("c","dirt_path",30,0,30,40);
 const p=planRoadNetwork([a,b,c]);assert.equal(p.junctions.length,2);
 assert.equal(p.junctions.find(j=>j.at.x===0).kind,"avenue");
 assert.equal(p.layouts.get("a").intervals.length,3);assert.equal(p.layouts.get("b").intervals.length,2);
 assert.equal(p.layouts.get("c").intervals.length,1);assert.ok(p.layouts.get("c").intervals[0][0]>0);
 assert.equal(planRoadNetwork([a]).junctions.length,0);
 assert.deepEqual(planRoadNetwork([a]).layouts.get("a").intervals,[[0,120]]);
});
test("nearby junction setbacks never invert the remaining road segment",()=>{
 const a=road("a","avenue",-40,0,40,0),b=road("b","road",0,-20,0,20),c=road("c","road",4,-20,4,20);
 const p=planRoadNetwork([a,b,c]);assert.equal(p.junctions.length,2);
 assert.ok(p.layouts.get("a").intervals.every(([a,b])=>b>a));
 assert.ok(p.layouts.get("a").intervals.some(([a,b])=>a>=40&&b<=44));
});

test("same-type collinear road segments do not create false intersections",()=>{
 const a=road("a","road",0,0,40,20),b=road("b","road",80,40,40,20),c=road("c","road",-40,-20,0,0);
 const p=planRoadNetwork([a,b,c]);assert.equal(p.junctions.length,0);
 for(const r of [a,b,c])assert.deepEqual(p.layouts.get(r.id).intervals,[[0,Math.hypot(r.to.x-r.from.x,r.to.z-r.from.z)]]);
 const taper=planRoadNetwork([a,road("wide","avenue",40,20,80,40)]);assert.equal(taper.junctions.length,1);assert.equal(taper.junctions[0].polygon.length,4);
});
