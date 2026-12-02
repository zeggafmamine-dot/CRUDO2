import test from 'node:test';
import assert from 'node:assert/strict';
import {ancestorTile,recoverTile} from '../world/tile-recovery.js';
test('parent crop respects tile coordinates',()=>{assert.deepEqual(ancestorTile(7,10,5,2),{x:1,y:2,z:3,sx:192,sy:128,size:64});});
test('exact retry succeeds without lower resolution',async()=>{let calls=0;const r=await recoverTile(7,10,5,{exact:async()=>{if(++calls===1)throw Error('offline');return 'tile';},ancestor:()=>{throw Error('not expected');}});assert.deepEqual(r,{image:'tile',exact:true});assert.equal(calls,2);});
test('missing exact tile uses nearest available ancestor',async()=>{let calls=0;const r=await recoverTile(7,10,5,{exact:async()=>{const e=Error('404');e.status=404;throw e;},ancestor:async p=>{calls++;return p.z===3?'parent':null;}});assert.equal(calls,2);assert.deepEqual(r,{image:'parent',exact:false});});
test('all failures report the original error',async()=>{await assert.rejects(recoverTile(0,0,0,{exact:async()=>{throw Error('offline');},ancestor:async()=>null}),/offline/);});
