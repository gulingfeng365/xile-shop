import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../development/society/worker.mjs';
import {sandbox,guest} from '../development/society/preview.mjs';
import {presence} from '../development/society/presence.mjs';
import {metro2Name,metro2Stops,metro2Gate,metro2Dwell,metro2Run,metro2Cycle,metro2Platform,metro2Sample,installSilverMetro2Entrance} from '../site/city2d-corridors.js';
import {lines,stops,officialFirstGatedRun} from '../site/city2d-transit.js';
import {coreX,coreY} from '../site/city2d-grid.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {blocker} from '../site/city2d-geometry.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const [silver,city]=metro2Stops;
const line=lines.find(l=>l.name===metro2Name);
const leg={line,from:city,to:silver};
const unsupported={line,from:city,to:'喜乐大学城'};
test('2号线 has one continuously advancing physical service in both directions',()=>{
 const open=metro2Dwell/2,depart=metro2Dwell,arrive=metro2Dwell+metro2Run;
 assert.equal(metro2Platform(silver,open).doors,1);
 assert.equal(metro2Platform(city,open).doors,0);
 const m=metro2Sample(depart+metro2Run/2);
 assert.equal(m.fraction,.5);assert.equal(m.docked,false);
 assert.equal(metro2Platform(city,arrive).offset,0);
 assert.equal(metro2Platform(city,arrive+open).doors,1);
 assert.deepEqual(metro2Sample(metro2Cycle+open).from,silver);
 assert.deepEqual(officialFirstGatedRun([leg]),[leg]);
 assert.deepEqual(officialFirstGatedRun([unsupported]),[]);
});
test('physical 银杏路 and 市政厅 entrances/platforms are reachable on actual map',()=>{
 const w=region(simulate(0)),canWalk=(x,y)=>!blocker('street',x,y,w,true);
 const core=w.at(coreX,coreY);core.stops={};
 assert.equal(installSilverMetro2Entrance(w,stops.get(silver),canWalk),null);
 expand(w,0,()=>{});
 const x=coreX+565,y=coreY+204,t=w.at(x,y);
 assert.equal(t.key,0);
 assert.deepEqual(installSilverMetro2Entrance(w,stops.get(silver),canWalk).slice(0,2),[x,y]);
 assert.equal(t.subway.name,silver);
 assert.equal(blocker('street',x,y,w,true),undefined);
 const station=stops.get(city),cityTile=w.at(station.i*width,originY(station.j));
 assert.equal(cityTile.subway.name,city);
 const p=cityTile.stops['metro-'+cityTile.key];
 assert.ok(p&&!blocker('street',p[0],p[1],w,true));
 // Include the full NPC exit walk, not just the point behind the sign.
 for(let dx=-30;dx<=48;dx+=2)for(const dy of [0,10]){
  assert.equal(pedestrianRoadPlace(cityTile,p[0]+dx,p[1]+dy),null);
  assert.equal(blocker('street',p[0]+dx,p[1]+dy,w,true),undefined);
 }
 const police=cityTile.stops['district-0-1'];
 assert.ok(Math.hypot(p[0]-police[0],p[1]-police[1])>58);
 for(const id of [0,cityTile.key])assert.equal(blocker('metro-'+id+':1',metro2Gate.x,metro2Gate.y,w,true),undefined);
});
test('authenticated platform boarding, relogin persistence, and precise arrival without bank debit',async()=>{
 const env=sandbox();env.SOCIETY='enabled';
 let now=metro2Dwell+metro2Run+metro2Dwell/2;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50});
 const a=await guest(env.db),origin='https://xn--fjqs1p.shop';
 const w=region(simulate(0));expand(w,0,()=>{});
 const h=stops.get(city),t=w.at(h.i*width,originY(h.j));
 const stand=async(room,x,y)=>presence(env.XILE_DB,a.id,{room,x,y},Date.now());
 const call=async action=>worker.fetch(new Request(origin+'/api/world/society',{
  method:action?'POST':'GET',headers:{origin,cookie:'__Host-xile_session='+a.token,'content-type':'application/json'},
  ...(action?{body:JSON.stringify({type:'metro2',request:crypto.randomUUID(),...action})}:{})
 }),env).then(r=>r.json());
 const service=metro2Sample(now);
 const board={op:'board',from:city,to:silver,service:service.id};
 await stand('metro-'+t.key+':1',420,470);
 assert.match((await call(board)).error,/实际站台/);
 await stand('metro-'+t.key+':1',metro2Gate.x,metro2Gate.y);
 const p=await call(board);
 assert.equal(p.me.metro2Journey.to,silver);
 const stored=(await call()).me.metro2Journey;
 assert.deepEqual(p.me.metro2Journey,stored);
 assert.match((await call({op:'arrive',service:stored.id})).error,/尚未到站/);
 now=stored.until;
 const landed=await call({op:'arrive',service:stored.id});
 assert.equal(landed.me.metro2History.to,silver);
 assert.equal(landed.me.metro2Journey,undefined);
 assert.equal(env.db.prepare('SELECT deposit FROM bank_accounts').get().deposit,2000);
});
