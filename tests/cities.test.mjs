import test from "node:test";
import assert from "node:assert/strict";
import {compile,TerritoryIndex} from "../src/geography/territory-index.ts";
import {CityIndex,industrialization,INDUSTRIAL_THRESHOLD} from "../src/simulation/cities.ts";
import {CITY_SEEDS} from "../src/simulation/city-catalog.ts";
const territory=(name,west,east)=>compile({type:"Feature",properties:{name},geometry:{type:"Polygon",coordinates:[[[west,25],[west,50],[east,50],[east,25],[west,25]]]} },"#aaa");
test("industrialization unlocks one city per historical territory at its threshold",()=>{
 const index=new CityIndex(new TerritoryIndex([territory("West",-125,-90),territory("East",-90,-65)]),[["Early",-80,40,1860],["Later",-75,40,1880],["Western",-100,40,1900],["Outside",20,10,1800]]);
 assert.equal(index.forYear(1859).length,0);assert.equal(index.forYear(1860)[0].name,"Early");assert.equal(index.forYear(1880).length,1);assert.equal(index.forYear(1900).length,2);
 assert.equal(industrialization(1900,1899),18);assert.equal(industrialization(1900,1900),INDUSTRIAL_THRESHOLD);assert.equal(industrialization(1900,2000),100);
});
test("city ownership changes with historical borders and catalogue coordinates are valid",()=>{
 const seeds=[["A",-100,40,1860],["B",-80,40,1860]];
 assert.equal(new CityIndex(new TerritoryIndex([territory("Union",-125,-65)]),seeds).forYear(1866).length,1);
 assert.equal(new CityIndex(new TerritoryIndex([territory("West",-125,-90),territory("East",-90,-65)]),seeds).forYear(1866).length,2);
 assert.ok(CITY_SEEDS.length>=150);assert.ok(CITY_SEEDS.every(([name,lon,lat,year])=>name&&Math.abs(lon)<=180&&Math.abs(lat)<=90&&Number.isInteger(year)));assert.equal(new Set(CITY_SEEDS.map(c=>c[1]+":"+c[2])).size,CITY_SEEDS.length);
});
