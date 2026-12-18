import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {readPublicClock} from '../../site/city2d-world-calendar.js';
test('Finder waits for authenticated refresh and never opens pickup from a newly expired snapshot',async()=>{
 const source=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
 const block=source.slice(source.indexOf(" const locateVehicle=button("),source.indexOf(" const startMapPick="));
 const build=new Function('button','finder','registeredTitle','markRegisteredPickup','society','document',
  'activeDepotTitle','readPublicClock',block+';return locateVehicle');
 const make=(worldMs)=>({now:4,trafficClock:{protocol:'world63-dual-phase-v1',worldMs,motionMs:0,revision:1,rate:1.5,paused:false},
  me:{cid:'fixture',caravan:{model:0,city:0,plate:'杏·00001',purchased:0,insuredUntil:5}}});
 for(const expires of [true,false]){
  let current=make(4),closed=0,nav=0,reads=0,resolve;
  const finder={open:true,close(){closed++;this.open=false}};
  const society={visualReturnScope:()=>'scope',tradeSnapshot:()=>current,sessionRejected:()=>false,canDrive:()=>true,
   refreshResidents(){reads++;return new Promise(done=>{resolve=()=>{current=make(expires?5:4);done(current)}})}};
  const b=build((_,fn)=>({onclick:fn}),finder,()=>activeDepotTitle(current,()=>true),()=>nav++,society,
   {hidden:false},activeDepotTitle,readPublicClock);
  const waiting=b.onclick();assert.equal(reads,1);assert.equal(closed,0);assert.equal(nav,0);
  resolve();await waiting;assert.equal(closed,expires?0:1);assert.equal(nav,expires?0:1);
 }
});
