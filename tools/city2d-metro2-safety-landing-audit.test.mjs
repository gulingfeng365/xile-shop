import assert from 'node:assert/strict';
import {test} from 'node:test';
import {metro2AutoJourney,metro2Stops,installSilverMetro2Entrance} from '../site/city2d-corridors.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {stops} from '../site/city2d-transit.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {walkingConnectionDistance} from '../site/city2d-traffic-clock.js';
import {journeyGuide} from '../site/city2d-journey-guide.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const [silver,civic]=metro2Stops;
const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops={...streetStops};expand(w,0,()=>{});
const clear=(x,y)=>!blocker('street',x,y,w,true);
const offRoad=(x,y)=>clear(x,y)&&pedestrianRoadPlace(w.at(x,y),x,y)!=='road';
const [x,y]=installSilverMetro2Entrance(w,stops.get(silver),clear);
const s=stops.get(civic),tile=w.at(s.i*width,originY(s.j)),key='metro-'+tile.key;
const registered=tile.stops[key],a={x,y},b={x:tile.x+655,y:tile.y+365};
const near=({x,y})=>Object.keys(tile.stops).find(k=>Math.hypot(x-tile.stops[k][0],y-tile.stops[k][1])<29);

test('one sidewalk interaction point could serve Metro 2 routing in both directions; the official room and stored door remain unchanged',()=>{
 const existing={x:registered[0],y:registered[1]}, modes=new Set(['地铁']);
 const walk=(from,to)=>walkingConnectionDistance(from,to,{width:w.w,walkable:offRoad});
 const gate=(name,landing)=>name===silver?a:name===civic?landing:null;
 assert.equal(pedestrianRoadPlace(tile,existing.x,existing.y),'road');
 assert.ok(offRoad(b.x,b.y));
 assert.equal(near(b),key);
 assert.notEqual(near({x:tile.x+640,y:tile.y+365}),key,'a nearby police doorway must not take priority');
 assert.equal(walk(b,existing),null,'planning at the safe point is insufficient if A exit still lands at the road marker');
 for(const [from,to,start,end] of [[silver,civic,a,b],[civic,silver,b,a]]){
  const q={from:{x:start.x+14,y:start.y},to:{x:end.x-8,y:end.y},modes,walk};
  assert.equal(metro2AutoJourney({...q,gate:n=>gate(n,existing)}),null);
  assert.deepEqual(metro2AutoJourney({...q,gate:n=>gate(n,b)}),{kind:'metro2',from,to,gate:start,longEgress:false,score:22});
  assert.equal(metro2AutoJourney({...q,gate:n=>gate(n,b),modes:new Set(['公交'])}),null);
  assert.equal(metro2AutoJourney({...q,gate:n=>n===civic?null:a}),null);
 }
 assert.equal(tile.stops[key],registered);
 assert.equal(tile.subway.name,civic);
});

test('unified walking guide can target the sidewalk exactly without declaring arrival early or entering the gate itself',()=>{
 let feet=[b.x+14,b.y],requested,marker,state,entered=0;
 const at=()=>Math.hypot(feet[0]-b.x,feet[1]-b.y)<.15;
 const token={};
 const g=journeyGuide({canWalk:()=>true,canDepart:()=>false,atPlatform:at,currentPosition:()=>feet,
  startWalk:p=>(requested=p,token),walkActive:t=>t===token,stopWalk(){},setMarker:m=>marker=m,clearMarker:()=>marker=null,
  publish:p=>state=p?.state
 });
 assert.ok(g.start({name:civic},'步行',b,{onArrival:()=>entered++}));
 assert.equal(requested,b);assert.equal(state,'walking');assert.deepEqual([marker.x,marker.y],[b.x,b.y]);
 feet=[b.x+1,b.y];g.tick();assert.equal(state,'walking');
 feet=[b.x,b.y];g.tick();assert.equal(state,'arrived');assert.equal(marker,null);
 assert.equal(entered,0);
});
