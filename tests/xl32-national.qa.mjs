import test from 'node:test';
import assert from 'node:assert/strict';
import {expressLines,expressPlan,expressOptions,expressJourney,confirmedContinuation} from '../site/city2d-rail-express.js';
import {proposedStations} from '../site/city2d-rail-stations.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {nearest,itinerary} from '../site/city2d-transit.js';
import {blocker} from '../site/city2d-geometry.js';
import {railAxes,terminals,connections} from '../site/city2d-hubs.js';
import {fixture,command} from './xl32-fixture.mjs';
import {surveyedCuts} from '../site/city2d-rail-survey.js';
test('25 real railway stations, surveyed track cuts and physical entrances',()=>{
 assert.equal(expressLines.length,3);
 assert.equal(new Set(expressLines.flatMap(s=>s.path)).size,25);
 assert.equal(terminals.filter(t=>t.mode==='高铁').length,25);
 assert.equal(railAxes.length,27);
 for(const r of railAxes.slice(10)){
  assert.equal(surveyedCuts[r.name][0][0],0);
  assert.equal(surveyedCuts[r.name].at(-1)[1],r.length);
 }
 for(const year of [0,12]){
  const w=expand(region(simulate(0)),year,()=>{});
  for(const p of proposedStations){
   const t=w.at(p.i*width,originY(p.j)),door=t.stops['metro-'+t.key];
   assert.equal(t.terminal.name,p.name);assert.equal(door[2],p.name);
   assert.equal(nearest(...door).name,p.name);
   assert.ok(!blocker('street',door[0],door[1],w,true),p.name);
   assert.ok(connections.some(l=>l.mode==='地铁'&&l.city===p.city&&l.path.includes(p.name)));
   assert.ok(itinerary(p.name,'喜乐西站').length>0);
  }
 }
});
for(const {path,forward,reverse} of expressLines){
 for(const service of [forward,reverse]){
  const route=service===forward?path:[...path].reverse();
  test(service+' through all intermediate stations, one gate check and no transfers',async t=>{
   const {db,req,clock,gate,env}=await fixture();t.after(()=>db.close());
   env.XL32_RAIL='isolated-v1';
   const [origin]=route,terminal=route.at(-1),plan=expressPlan(origin,terminal,service);
   assert.ok(expressOptions(origin).some(p=>p.terminal===terminal&&p.service===service));
   assert.equal(plan.legs.length,route.length-1);
   gate(origin);
   let result=await req(command('board',{type:'railLife',line:plan.legs[0].line.name,from:origin,to:route[1],terminal,service}));
   assert.equal(result.status,200,result.error);
   const start=clock.motionMs;
   for(const [index,leg] of plan.legs.entries()){
    const j=result.me.railJourney;
    assert.equal(expressJourney(j,2).service,service);
    assert.equal(j.from,route[index]);assert.equal(j.to,route[index+1]);
    assert.equal(j.departMotion,start+leg.depart);assert.equal(j.arriveMotion,start+leg.arrive);
    clock.motionMs=j.arriveMotion;
    const last=leg.to===terminal;
    result=await req(command(last?'arrive':'onward',{type:'railLife',journey:j.id,line:j.line}));
    assert.equal(result.status,200,result.error);
    if(!last)assert.ok(confirmedContinuation(j,result.me));
   }
   assert.equal(result.me.railJourney,undefined);
   assert.equal(result.me.railHistory[0].to,terminal);assert.equal(result.balance,30);
   t.diagnostic(service+' '+origin+' → '+terminal+' '+plan.duration/1000+' s');
  });
 }
}

test('every station pair connects through real interchange halls',async t=>{
 const {railConnections}=await import('../site/city2d-rail-express.js');
 const names=new Set(expressLines.flatMap(r=>r.path));
 let pairs=0,indirect=0;
 for(const from of names){
  const table=railConnections(from);
  assert.equal(table.size,names.size-1);
  for(const [to,{rides,duration}] of table){
   assert.ok(to!==from&&names.has(to));
   let previous=from,total=0;
   for(const r of rides){
    assert.equal(r.origin,previous);
    assert.ok(r.legs.every(l=>l.line.path.includes(l.from)&&l.line.path.includes(l.to)));
    previous=r.terminal;total+=r.duration;
   }
   const direct=expressLines.some(r=>r.path.includes(from)&&r.path.includes(to));
   assert.equal(rides.length,direct?1:2);
   assert.equal(previous,to);assert.equal(total,duration);
   if(!direct)indirect++;
   pairs++;
  }
 }
 assert.equal(pairs,600);t.diagnostic(JSON.stringify({pairs,indirect}));
});
