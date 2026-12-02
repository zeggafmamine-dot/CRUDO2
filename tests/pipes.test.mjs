import test from "node:test";
import assert from "node:assert/strict";
import {addJunction,intersections,pipePath,bridgeFor,bridgeWidth,pipeBounds,pipeBlocked,upgradeAllowed} from "../src/construction/pipes.ts";
import {simulate} from "../src/construction/flow.ts";
import {canPlace} from "../src/construction/sandbox.ts";
const p=(x,z)=>({x,z}),pipe=(id,from,to)=>({id,kind:"pipeline",from,to,level:2});
test("crossing may join or remain isolated with an elevated vertical bridge",()=>{
 const a=pipe("a",p(-30,0),p(30,0)),b=pipe("b",p(0,-30),p(0,30)),c=intersections(b.from,b.to,[a]).hits[0];assert.deepEqual(c.at,p(0,0));
 const well={id:"w",kind:"well",at:a.from,level:1},tank={id:"t",kind:"storage",at:b.to,level:3};
 assert.equal(simulate([well,tank,a,b],1).get("w").rate,0);
 const joined=[addJunction(a,c.at),addJunction(b,c.at)];
 assert.equal(simulate([well,tank,...joined],1).get("w").rate,120);
 const over={...b,bridges:[bridgeFor(a,c.at)]},path=pipePath(over,1.4);
 assert.ok(path.some((q,i)=>i&&q.x===path[i-1].x&&q.z===path[i-1].z&&q.y>path[i-1].y+1));
 assert.ok(path.some((q,i)=>i&&q.x===path[i-1].x&&q.z===path[i-1].z&&q.y<path[i-1].y-1));
 assert.equal(simulate([well,tank,a,over],1).get("w").rate,0);
});
test("junction at pipe interior, overlapping lines, building obstacle and upgrade space",()=>{
 const a=pipe("a",p(-30,0),p(30,0));assert.equal(intersections(p(0,-30),p(0,0),[a]).hits.length,1);assert.equal(intersections(p(-15,0),p(40,0),[a]).overlap,true);
 const b={id:"b",kind:"well",at:p(0,0),level:1};assert.equal(pipeBlocked([b],a.from,a.to),true);assert.equal(pipeBlocked([b],b.at,a.to),false);
 const other={id:"o",kind:"storage",at:p(12,0),level:1};assert.equal(canPlace([other],"well",b.at,10),false);
 assert.equal(upgradeAllowed([pipe("q",p(-30,12),p(30,12))],b,10),false);
});

test("shallow crossings need a longer bridge and buildings shorten the visible path",()=>{const a=pipe("a",p(-100,0),p(100,0));assert.ok(bridgeWidth(p(-50,-5),p(50,5),a)>20);assert.equal(bridgeWidth(p(0,-50),p(0,50),a),4);const b={id:"w",kind:"well",at:a.from,level:10};assert.ok(pipeBounds(a,[b]).start>.1);});

test("pipeline plan joins or bridges without mutating the existing network",async()=>{
 const {planPipeline}=await import("../src/construction/pipeline-plan.ts");
 const from=p(0,-40),to=p(0,40),old=pipe("old",p(-40,0),p(40,0));
 const plan=intersections(from,to,[old]);
 const before=JSON.stringify(old);
 const joined=await planPipeline("new",from,to,1,[old],plan,()=>[],async()=>"join");
 assert.equal(joined.status,"ready");assert.equal(joined.pipe.junctions.length,1);assert.equal(joined.updates.get("old").junctions.length,1);
 const bridged=await planPipeline("new",from,to,1,[old],plan,()=>[],async(_c,allowed)=>{assert.equal(allowed,true);return "bridge";});
 assert.equal(bridged.status,"ready");assert.equal(bridged.pipe.bridges.length,1);assert.equal(bridged.updates.size,0);
 const cancelled=await planPipeline("new",from,to,1,[old],plan,()=>[],async()=>"cancel");
 assert.equal(cancelled.status,"cancelled");assert.equal(JSON.stringify(old),before);
});
