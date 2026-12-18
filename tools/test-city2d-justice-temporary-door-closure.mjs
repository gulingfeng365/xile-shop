// CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-justice-temporary-door-closure.mjs
// Test-only. One real geometry tile gets a temporary blocking fixture in this instance.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate,originY,width} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {address} from '../site/city2d-jobs.js';
import {rentalDoorAccess,destinationAccess,usableDestination,nearbyDestinations} from '../site/city2d-destination-search.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {nearestSeat} from '../site/city2d-nation.js';
const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const q={...address(0,2),city:0},tile=world.at(q.i*width,originY(q.j));
assert.equal(tile.key,241573311);assert.equal(q.id,'district-0-2');
const p=tile.stops[q.id],lot=tile.lots.find(l=>l.plotId===q.id);
assert.equal(lot.use,'civic');assert.equal(p[2],'喜乐城司法中心');
assert.deepEqual(p.slice(0,2),[7894474,8350028]);
assert.deepEqual(Object.keys(tile.stops).filter(id=>world.venues.get(id)===lot),[q.id],
 'only one registered outside access ID for this actual building; no assumed left/rear entry');
const [x,y]=[7894800,8350224];
assert.equal(nearestSeat(x,y),q.city);
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const streetPlace=(x,y)=>pedestrianRoadPlace(world.at(x,y),x,y);
const near=(x,y)=>Object.entries(world.at(x,y).stops).find(([,v])=>Math.hypot(v[0]-x,v[1]-y)<29)?.[0];
const map=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const take=(a,b)=>{const i=map.indexOf(a),j=map.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return map.slice(i,j)};
const source=take('function resolveMapAccess(', 'function openCivicRoute(')+take(' const select=entry=>{', ' let shownMatches=');
const fixture=new Function('params',`
 const {world,x,y,walkable,nearestSeat,destinationAccess}=params;
 const walkStarts=[],count={textContent:''};
 const $=id=>id==='motorwayMode'?{checked:false}:null;
 const blockIndoorFinderRoute=()=>false;
 const selectFormalDestination=(name,point)=>walkStarts.push({name,point});
 ${source}
 return {select,walkStarts,count};
`);
const record={key:'door:'+q.id,city:q.city,name:p[2],near:p,point:()=>tile.stops[q.id]};
const before=world.at(p[0],p[1]).boxes.length;
try{
 tile.boxes.push([p[0]-tile.x-34,p[1]-tile.y-34,68,68,'temporary-fixture']);
 assert.equal(walkable(...p.slice(0,2)),false);
 assert.equal(rentalDoorAccess(tile,q.id,walkable,streetPlace,p),null,
  'the physical entrance is temporarily not reachable, including all same-door exterior standing points');
 assert.deepEqual(nearbyDestinations([record],[x,y],{resolve:s=>usableDestination(s.point(),walkable)}),[]);
 const f=fixture({world,x,y,walkable,nearestSeat,destinationAccess});
 f.select(record);
 assert.equal(f.walkStarts.length,1,'existing search chooses its expressly labeled nearby fallback');
 const {name,point}=f.walkStarts[0];
 assert.equal(name,'喜乐城司法中心（附近）');
 assert.ok(walkable(...point),'the fallback location is physically walkable');
 assert.ok(Math.hypot(point[0]-p[0],point[1]-p[1])>=29);
 assert.notEqual(near(...point),q.id,'no new same-building interaction where the marker lands');
 console.log(JSON.stringify({registeredExteriorDoors:1,blockedExactDoor:true,fallbackName:name,
  nearbyFallbackIsWalkable:true,fallbackPoint:point,fallbackInteractsWithBuilding:false,realWebsite:false}));
}finally{tile.boxes.splice(before)}
