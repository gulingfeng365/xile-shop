import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {address} from '../../../site/city2d-jobs.js';
import {region,simulate,width,originY} from '../../../site/city2d-region.js';
import {national} from '../../../site/city2d-grid.js';
import {expand} from '../../../site/city2d-roam.js';
import {blocker} from '../../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../../site/city2d-streets.js';
import {findFootPath} from '../../../site/city2d-journey-guide.js';
import {civicDestination,destinationAccess,ginkgoWorksDoor,searchDestinations} from '../../../site/city2d-destination-search.js';

const source=readFileSync(new URL('../../../site/city2d.js',import.meta.url),'utf8');
function clip(start,end){
 const a=source.indexOf(start),b=source.indexOf(end,a+start.length);
 assert.ok(a>=0&&b>a,'original Finder callback/source');return source.slice(a,b)
}
const getResolver=new Function('ctx','with(ctx){'+clip('function resolveCivicFinderDoor(','function openCivicRoute(')+'return resolveCivicFinderDoor}');
const getSelect=new Function('ctx','with(ctx){'+clip(' const select=entry=>{',' let shownMatches=[]')+'return select}');
(national?test:test.skip)('the registered company door is physically reachable and opens the original building in both Find Places paths',()=>{
 const world=expand(region(simulate(0)),0,()=>{},true),q={...address(0,9),city:0};
 const lookup=(i,j)=>world.at(i*width,originY(j)),tile=lookup(q.i,q.j),door=tile.stops[q.id];
 const walkable=(x,y)=>!blocker('street',x,y,world,true),street=(x,y)=>pedestrianRoadPlace(world.at(x,y),x,y);
 const locate=(u,v)=>Object.entries(world.at(u,v).stops).find(([,p])=>Math.hypot(p[0]-u,p[1]-v)<29)?.[0];
 assert.equal(q.id,ginkgoWorksDoor);assert.equal(door[2],'喜乐城营造社');
 assert.equal(world.venues.get(q.id).levels,3);
 assert.equal(walkable(...door),false);
 const baseline=destinationAccess(door,walkable,{approximate:true});
 assert.equal(baseline.approximate,true);
 assert.equal(Math.hypot(baseline.point[0]-door[0],baseline.point[1]-door[1]),48);
 assert.notEqual(locate(...baseline.point),q.id,'old nearby fallback cannot interact with this door');
 const calls=[],ctx={world,walkable,pedestrianRoadPlace,width,originY,civicDestination,ginkgoWorksDoor,address,
  blockIndoorFinderRoute:()=>false,resolveMapAccess(){assert.fail('no nearby fallback for this exact work door')},
  $:()=>null,selectFormalDestination:(...x)=>calls.push(x),count:{}};
 ctx.resolveCivicFinderDoor=getResolver(ctx);
 const resolved=ctx.resolveCivicFinderDoor(q);
 assert.ok(resolved);assert.equal(resolved.id,q.id);
 assert.equal(locate(...resolved.point),q.id);
 assert.equal(street(...resolved.point),null);
 assert.ok(Math.hypot(resolved.point[0]-door[0],resolved.point[1]-door[1])+16<29);
 const path=findFootPath([resolved.point[0]+30,resolved.point[1]+30],resolved.point,{width:world.w,maxNodes:200,passable:walkable});
 assert.ok(path?.length,'existing step path can reach exact doorway from the same legal frontage');
 const entry={key:'door:'+q.id,name:q.name,near:door,point:()=>lookup(q.i,q.j).stops[q.id]};
 const select=getSelect(ctx),row=searchDestinations([entry],q.name,door)[0];
 assert.equal(row.key,entry.key);select(row);assert.deepEqual(calls,[[q.name,resolved.point]]);
 ctx.blockIndoorFinderRoute=()=>true;select(row);assert.equal(calls.length,1);
 const blocked=civicDestination(q,{lookup,walkable:(x,y)=>x>=door[0]+40&&walkable(x,y),streetPlace:street,approximate:true});
 assert.equal(blocked,null,'no invented remote fallback when the real working foot area fails');
 const fake=civicDestination(q,{lookup:()=>({...tile,lots:tile.lots.map(l=>l.plotId===q.id?{...l,site:true}:l)}),walkable,streetPlace:street,approximate:true});
 assert.equal(fake,null,'construction lot never masquerades as the original entrance');
});
