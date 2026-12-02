import test from 'node:test';
import assert from 'node:assert/strict';
import {elevation,terrainColor,bathymetryPixel} from '../world/terrain-imagery.js';
test('Terrarium elevations decode exactly',()=>{assert.equal(elevation(128,0,0),0);assert.equal(elevation(127,255,128),-.5);assert.equal(elevation(131,232,0),1000);});
test('desert, sea, equatorial forest, ice and mountain shade differ',()=>{
 const color=(h,lon,lat)=>terrainColor(h,lon,lat,0,.78,0);
 const sea=color(-3000,0,0),desert=color(200,13,24),green=color(200,-60,0),ice=color(100,0,80),mountain=color(4500,86,28);
 assert.ok(sea[2]>sea[0]);assert.ok(desert[0]>desert[2]);assert.ok(green[1]>green[0]);assert.ok(ice.every(x=>x>200));assert.notDeepEqual(mountain,green);
 for(const c of [sea,desert,green,ice,mountain])assert.ok(c.every(x=>Number.isFinite(x)&&x>=0&&x<=255));
});

test('Ocean mask overrides zero, positive or missing high-zoom depth',()=>{
 const water=(h,depth)=>terrainColor(h,-30,20,0,.65,0,true,depth);
 assert.deepEqual(water(0,-4000),water(-4000,-4000));
 assert.deepEqual(water(80,-4000),water(-4000,-4000));
 assert.ok(water(0,0)[2]>water(0,0)[0]);
 assert.ok(water(0,-2200)[2]>water(0,-2200)[1]);
});
test('Dry land below sea level stays land',()=>{
 const c=terrainColor(-100,35,31,0,.78,0,false);
 assert.ok(c[0]>c[2]);
});
test('Coarse bathymetry remains aligned through zoom 11 to 13',()=>{
 assert.deepEqual(bathymetryPixel(200,300,10,64,96),{x:200,y:300,z:10,i:64,j:96});
 for(let z=11;z<=13;z++){
  const factor=2**(z-10);
  assert.deepEqual(bathymetryPixel(200*factor+factor/2,300*factor,z,0,0),{x:200,y:300,z:10,i:128,j:0});
  assert.deepEqual(bathymetryPixel(200*factor+factor-1,300*factor+factor-1,z,255,255),{x:200,y:300,z:10,i:255,j:255});
 }
});
