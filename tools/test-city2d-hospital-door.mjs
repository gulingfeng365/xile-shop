// CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-hospital-door.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate,originY,width,column,row} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {rentalDoorAccess,nearbyDestinations,usableDestination,destinationAccess} from '../site/city2d-destination-search.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {address} from '../site/city2d-jobs.js';
import {nearestSeat} from '../site/city2d-nation.js';
import {cityNames} from '../site/city2d-cities.js';
import {findFootPath} from '../site/city2d-journey-guide.js';
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const q={...address(0,4),city:0};
const tile=world.at(q.i*width,originY(q.j)),p=tile.stops[q.id];
assert.equal(tile.key,241594139);assert.equal(p[2],'喜乐城中心医院');
assert.deepEqual(p.slice(0,2),[7893688,8350736]);
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const streetPlace=(x,y)=>pedestrianRoadPlace(world.at(x,y),x,y);
assert.equal(walkable(...p.slice(0,2)),false);
const before=destinationAccess(p,walkable,{approximate:true});
assert.deepEqual(before.point,[7893736,8350736]);
const near=(x,y)=>Object.entries(world.at(x,y).stops).find(([,v])=>Math.hypot(v[0]-x,v[1]-y)<29)?.[0];
assert.notEqual(near(...before.point),q.id,'the old nearby marker does not open this hospital');
const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const extract=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert(i>=0&&j>i);return src.slice(i,j)};
const domain=extract('const destinationTile=', 'function destinationEntries(){');
const place=extract(" const place=(q,detail,aliases=[],kind='site')=>{", ' const door=(id,name,near,detail,aliases=[])=>{');
const factory=new Function('env',`
 const {world,originY,width,column,row,nearestSeat,cityNames,walkable,pedestrianRoadPlace,rentalDoorAccess}=env;
 ${domain}
 function registered(q){const rows=[];${place}place(q,'正式公共目录');return rows[0]}
 return {tileDestinationEntries,registered};`);
const env={world,originY,width,column,row,nearestSeat,cityNames,walkable,pedestrianRoadPlace,rentalDoorAccess};
const finder=factory(env),search=finder.registered(q),start=[7893680,8350830];
const nearby=finder.tileDestinationEntries(tile).find(t=>t.key===search.key);
assert.ok(nearby);
const results=nearbyDestinations([nearby],start,{resolve:t=>usableDestination(t.point(),walkable)});
assert.equal(results.length,1,'block or display according to the exact same legal door');
assert.deepEqual(search.point(),[7893680,8350740]);
assert.deepEqual(results[0].point,search.point());
assert.deepEqual(destinationAccess(search.point(),walkable,{approximate:true}),{point:search.point(),approximate:false});
assert.equal(streetPlace(...search.point()),null);
assert.equal(near(...search.point()),q.id);
const edge=(x,y,u,v)=>{
 const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/2));
 return Array.from({length:n+1},(_,i)=>walkable(x+(u-x)*i/n,y+(v-y)*i/n)).every(Boolean);
};
const path=findFootPath(start,search.point(),{width:world.w,cell:4,maxNodes:3600,passable:walkable,edgePassable:edge});
assert.ok(path.length>1);
const nodes=[start,...path,search.point()];
assert.ok(nodes.slice(1).every((q,i)=>edge(...nodes[i],...q)));
for(let i=0;i<26;i++){
 const y=search.point()[1]+i/2;
 assert.equal(near(search.point()[0],y),q.id,'the sampled outdoor arrival approach still targets the same door');
}
const fenced=factory({...env,walkable:(x,y)=>Math.hypot(x-p[0],y-p[1])>29&&walkable(x,y)});
assert.equal(fenced.registered(q).point(),null);
assert.equal(fenced.tileDestinationEntries(tile).find(t=>t.key===search.key).point(),null);
const other=finder.tileDestinationEntries(tile).find(t=>t.key!==search.key);
assert.deepEqual(other.point(),tile.stops[other.key.slice(5)]);
console.log(JSON.stringify({name:p[2],oldMarker:before.point,definedDoor:search.point(),accessSteps:path.length,realWebsite:false}));
