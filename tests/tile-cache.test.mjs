import test from 'node:test';
import assert from 'node:assert/strict';
import {TileLRU,tileKey,RAM_LIMIT,DISK_LIMIT,decodeTile,rememberTile,memoryTile,diskTile} from '../world/tile-cache.js';
test('recently accessed tile survives LRU eviction',()=>{
 const c=new TileLRU(2);c.put('a',1);c.put('b',2);assert.equal(c.get('a'),1);c.put('c',3);assert.equal(c.get('b'),undefined);assert.equal(c.get('a'),1);assert.equal(c.get('c'),3);
});
test('replacing a tile does not consume an extra slot',()=>{const c=new TileLRU(2);c.put('a',1);c.put('b',2);c.put('a',3);assert.equal(c.items.size,2);assert.equal(c.get('a'),3);});
test('keys include zoom, coordinates and rendering revision',()=>{assert.equal(new Set([tileKey(1,2,3),tileKey(1,2,4),tileKey(2,1,3)]).size,3);assert.equal(RAM_LIMIT,500);assert.equal(DISK_LIMIT,2147483648);});
test('cache works without IndexedDB',async()=>{const key=tileKey(0,0,0),b=new Blob(['texture']);rememberTile(key,b);assert.equal(memoryTile(key),b);assert.equal(await diskTile(key),undefined);});
