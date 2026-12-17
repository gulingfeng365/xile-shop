import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../development/society/worker.mjs';
import {sandbox,guest} from '../development/society/preview.mjs';
import {presence} from '../development/society/presence.mjs';
import {ordinaryRail,ordinaryRailGate,railAxes,terminals} from '../site/city2d-hubs.js';
import {officialFirstGatedRun,lines,stops,transitPlatformKind} from '../site/city2d-transit.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
import {trainPosition} from '../site/city2d-alignment.js';
import {consist} from '../site/city2d-terminal.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const [from,to]=ordinaryRail.path,n=ordinaryRail.name;
test('ordinary rail uses two existing stations, a distinct gate, and a slower journey on the shared track',()=>{
 const world=region(simulate(0));expand(world,0,()=>{});
 const leg={line:ordinaryRail,from,to};
 assert.deepEqual(officialFirstGatedRun([leg]),[leg]);
 assert.notEqual(transitPlatformKind('普通铁路'),transitPlatformKind('高铁'));
 const high=lines.find(l=>l.name===ordinaryRail.alignment);
 assert.equal(high.km,ordinaryRail.km);
 assert.ok(ordinaryRail.seconds>high.seconds);
 for(const name of ordinaryRail.path){
  const s=stops.get(name),tile=world.at(s.i*width,originY(s.j)),room='metro-'+tile.key+':1';
  assert.equal(tile.terminal.name,name);
  assert.ok(tile.stops['metro-'+tile.key]);
  assert.equal(blocker(room,ordinaryRailGate.x,ordinaryRailGate.y,world,true),undefined);
 }
 const track=railAxes.find(a=>a.name===ordinaryRail.alignment);
 const start=trainPosition(track,from,0,0,consist.pitch);
 const middle=trainPosition(track,from,.5,0,consist.pitch);
 const finish=trainPosition(track,from,1,0,consist.pitch);
 assert.ok(start.at<middle.at&&middle.at<finish.at);
});
test('authenticated platform dispatch and completed ordinary journey leave the official ledger unchanged',async()=>{
 const env=sandbox(),a=await guest(env.db);env.SOCIETY='enabled';
 let now=1000000;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50});
 const term=terminals.find(t=>t.name===from),w=region(simulate(0));expand(w,0,()=>{});
 const t=w.at(term.i*width,originY(term.j));
 const room='metro-'+t.key+':1',g=ordinaryRailGate;
 const origin='https://xn--fjqs1p.shop';
 const send=async(op,patch={})=>{
  const response=await worker.fetch(new Request(origin+'/api/world/society',{method:'POST',
   headers:{origin,cookie:'__Host-xile_session='+a.token,'content-type':'application/json'},
   body:JSON.stringify({type:'railLife',op,line:n,request:crypto.randomUUID(),...patch})
  }),env);
  return response.json();
 };
 const set=async(x,y)=>presence(env.XILE_DB,a.id,{room,x,y},Date.now());
 await set(420,220);
 assert.match((await send('board',{from,to})).error,/02 普铁/);
 await set(g.x,g.y);
 const depart=await send('board',{from,to});
 assert.equal(depart.me.railJourney.from,from);
 assert.equal(depart.me.railJourney.to,to);
 assert.equal(depart.me.railJourney.until,now+ordinaryRail.seconds*50000);
 assert.match((await send('arrive')).error,/尚未到站/);
 now=depart.me.railJourney.until;
 const arrived=await send('arrive');
 assert.equal(arrived.me.railHistory[0].to,to);
 assert.equal(env.db.prepare('SELECT deposit FROM bank_accounts').get().deposit,2000);
});
