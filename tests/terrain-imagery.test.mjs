import test from 'node:test';
import assert from 'node:assert/strict';
import {elevation,terrainColor} from '../world/terrain-imagery.js';
test('Terrarium elevations decode exactly',()=>{assert.equal(elevation(128,0,0),0);assert.equal(elevation(127,255,128),-.5);assert.equal(elevation(131,232,0),1000);});
test('desert, sea, equatorial forest, ice and mountain shade differ',()=>{
 const color=(h,lon,lat)=>terrainColor(h,lon,lat,0,.78,0);
 const sea=color(-3000,0,0),desert=color(200,13,24),green=color(200,-60,0),ice=color(100,0,80),mountain=color(4500,86,28);
 assert.ok(sea[2]>sea[0]);assert.ok(desert[0]>desert[2]);assert.ok(green[1]>green[0]);assert.ok(ice.every(x=>x>200));assert.notDeepEqual(mountain,green);
 for(const c of [sea,desert,green,ice,mountain])assert.ok(c.every(x=>Number.isFinite(x)&&x>=0&&x<=255));
});
