import test from "node:test";
import assert from "node:assert/strict";
import {initialSnapshot,parseSnapshot} from "../src/simulation/state.ts";
import {CityIndex} from "../src/simulation/cities.ts";
import {compile,TerritoryIndex} from "../src/geography/territory-index.ts";
import {foundHeadquarters,getHeadquarters,PLAYER_ID,HEADQUARTERS_ID} from "../src/simulation/headquarters.ts";
const territory=compile({type:"Feature",properties:{name:"United States"},geometry:{type:"Polygon",coordinates:[[[-125,25],[-125,50],[-65,50],[-65,25],[-125,25]]]}},"#aaa");
test("a new company can found exactly one headquarters in an active city",()=>{
 const state=initialSnapshot("1866","1866-01-01"),active=new CityIndex(new TerritoryIndex([territory])).forYear(1866);
 assert.equal(getHeadquarters(state),null);assert.equal(foundHeadquarters(state,"55.27:25.2",active),null);
 assert.equal(foundHeadquarters(state,"-80:40.44",[]),null);
 const hq=foundHeadquarters(state,"-80:40.44",active);assert.equal(hq.name,"Pittsburgh");assert.equal(state.industry.companies.length,1);assert.equal(state.industry.companies[0].id,PLAYER_ID);
 assert.deepEqual(state.industry.installations,[{id:HEADQUARTERS_ID,companyId:PLAYER_ID,modelId:"headquarters",lon:-80,lat:40.44}]);
 assert.equal(foundHeadquarters(state,"-80:40.44",active),null);
 assert.deepEqual(getHeadquarters(parseSnapshot(JSON.stringify(state))),hq);
 state.date="2024-12-31";assert.deepEqual(getHeadquarters(state),hq);
 assert.equal(getHeadquarters(parseSnapshot(JSON.stringify(initialSnapshot("old","1866-01-01")))),null);
});
