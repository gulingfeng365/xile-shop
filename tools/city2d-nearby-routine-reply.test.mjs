import assert from 'node:assert/strict';
import test from 'node:test';
import {simulate,region} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {identity,locate,nearbyRoutineReply} from '../site/city2d-routine.js';
import {blocker} from '../site/city2d-geometry.js';

const world=expand(region(simulate(0)),0,()=>{});
const p=identity('ginkgo-0'),companies=[],changes={};
const buying=1700034320000,inside=1700035880000,visit=1700038160000,home=1700045480000;
const sample=(t,other=changes)=>locate(world,p,t,companies,other);
const ask=(t,observer=sample(t),other=changes)=>nearbyRoutineReply(world,p,t,companies,other,observer);

test('answers from the real map route and same 1.5x-compatible world time as the visible NPC',()=>{
 const way=sample(buying),arrived=sample(inside);
 assert.equal(way.room,'street');
 assert.equal(way.destination,'喜乐超市');
 assert.deepEqual(way.door,[7843720,8347160]);
 assert.equal(ask(buying,way),'我正要去喜乐超市。');
 assert.equal(arrived.room,'shop:1');
 assert.equal(ask(inside,arrived),'我正在喜乐超市买东西。');
 assert.equal(ask(inside,way),null,'open conversation cannot remotely follow someone into a different room');
});

test('distance, walls, unsupported visitor identities, forged displayed names and invalid clock do not yield private data',()=>{
 const seen=sample(buying);
 assert.equal(ask(buying,{...seen,x:seen.x-96}),null);
 assert.equal(blocker('street',seen.x,seen.y-50,world),'stone');
 assert.equal(ask(buying,{...seen,y:seen.y-50}),null);
 assert.equal(nearbyRoutineReply(world,{...p,visitor:true},buying,companies,changes,seen),null);
 assert.equal(nearbyRoutineReply(world,{...p,peer:true},buying,companies,changes,seen),null);
 assert.equal(nearbyRoutineReply(world,{...p,room:'bad',destination:'私人住所'},buying,companies,changes,seen),'我正要去喜乐超市。');
 assert.equal(ask(NaN,seen),null);
});

test('real family/household routes and a stopped schedule do not expose names, private addresses or falsely claim motion',()=>{
 const destinations=[sample(visit).destination,sample(home).destination];
 assert.deepEqual(destinations,['中学门前','银杏路小院']);
 for(const t of [visit,home]){
  const reply=ask(t);
  assert.equal(reply,'我正要去办点私事。');
  for(const privateName of destinations)assert.equal(reply.includes(privateName),false);
 }
 const note={label:'正在交谈',delay:5000,until:buying+1000,end:buying+25000};
 const pausedCase={[p.id]:note};
 assert.equal(ask(buying,sample(buying,pausedCase),pausedCase),'我现在先在这儿待一会儿。');
});
