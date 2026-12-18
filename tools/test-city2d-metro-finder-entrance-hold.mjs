// CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-metro-finder-entrance-hold.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {metro2Stops,installSilverMetro2Entrance} from '../site/city2d-corridors.js';
import {walkingConnectionDistance} from '../site/city2d-traffic-clock.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const [from,to]=metro2Stops,station={name:from};
const normal=(x,y)=>!blocker('street',x,y,world,true);
const [u,v]=installSilverMetro2Entrance(world,station,normal);
const tile=world.at(u,v),signed=tile.stops['metro-0'];
assert.equal(tile.subway.name,from);assert.deepEqual(signed.slice(0,2),[u,v]);
const origin=[-120,120,-24,24].map(dx=>({x:u+dx,y:v})).find(p=>walkingConnectionDistance(p,{x:u,y:v},{width:world.w,walkable:normal})>0);
assert.ok(origin);
let deny=true,scope='role-isolated',distanceChecks=0,starts=0,cancels=0,entered=0;
let message='';
const trip={state:'metro-approach',metro:true,from,to,scope,destination:{name:'原目的地'}};
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const cut=(a,b)=>{const x=source.indexOf(a),y=source.indexOf(b,x);assert.ok(x>=0&&y>x);return source.slice(x,y)};
const deps={metro2Stops,transportStops:new Map([[from,station]]),document:{hidden:false},autoTrip:trip,
 society:{visualReturnScope:()=>scope,tradeSnapshot:()=>({me:{}})},paused:()=>false,indoor:()=>false,
 transitPlatformPoint:()=>({x:signed[0],y:signed[1],tile}),walkable:(x,y)=>normal(x,y)&&!(deny&&x===u&&y===v),
 transitGuide:{cancel(){cancels++}},tell:x=>{message=x},startAutoWalk:(p,exact)=>{
  starts++;assert.equal(exact,true);assert.equal(p.name,from);assert.deepEqual([p.x,p.y],[u,v]);
  return Number.isFinite(walkingConnectionDistance(origin,p,{width:world.w,walkable:normal}));
 },journeyHud:{hidden:true},x:origin.x,y:origin.y,roadBodies:[],
 pedestrianVehicleBlocked:()=>{distanceChecks++;return false},subway:()=>{entered++},
 cancelAutoTrip:()=>{throw Error('no unexpected trip stop')},
};
const update=Function(...Object.keys(deps),cut('function metroStreetGate(','function metroIndoorWalk(')+
 cut('function updateAutomaticMetro(','function sampleAutomaticTrip(')+'return updateAutomaticMetro')(...Object.values(deps));
update(trip);assert.match(message,/银杏路.*入口暂不可通行/);assert.equal(cancels,1);
update(trip);assert.equal(cancels,1);assert.equal(starts,0);assert.equal(entered,0);
assert.equal(trip.state,'metro-approach');assert.equal(trip.destination.name,'原目的地');
deny=false;update(trip);assert.equal(starts,1);assert.equal(cancels,1);assert.equal(entered,0);
update(trip);assert.equal(starts,1);assert.equal(entered,0);assert.equal(distanceChecks,0);
deny=true;deps.document.hidden=true;update(trip);assert.equal(cancels,1,'other guard unchanged');
console.log(JSON.stringify({entry:[u,v],origin,cancels,starts,entered,finished:false}));
