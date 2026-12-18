import assert from 'node:assert/strict';
import test from 'node:test';
import {terminals} from '../../site/city2d-hubs.js';
import {blockKey,national} from '../../site/city2d-grid.js';
import {createWestStationVisitAdapter} from './west-station-visit-adapter.mjs';

const station=terminals.find(s=>s.name==='喜乐西站'),gate='metro-'+blockKey(station.i,station.j),scene=gate+':1';
const actor={world:'live-63',epoch:'live-origin-1995',mapRevision:'survey-current',uid:'site-user',cid:'same-life',generation:3};
const street={scene:'street'},inside=(x,y)=>({scene,x,y});
const makeEvent=(scope=actor,op='enter',sequence=1,from=street,to=inside(420,470))=>
 ({...scope,gate,at:1000,mode:'foot',op,sequence,from,to});
function testRig(){
 let scope={...actor},motionRevision=1,visitRevision=0,visit=null,event=makeEvent(),source='physical-motion-worker-v1',complete=true,writes=0,beforeCommit=null;
 const serverSession={verified:true};
 const adapter=createWestStationVisitAdapter({clock:()=>1000,
  resolveActor:async session=>session===serverSession?{...scope}:null,
  snapshotPhysicalAndVisit:async selected=>{
   assert.deepEqual(selected,scope);return {scope:{...scope},source,complete,motionRevision,visitRevision,visit,event};
  },
  commitIfCurrent:async(selected,expected)=>{
   beforeCommit?.();
   if(Object.keys(selected).some(k=>selected[k]!==scope[k])||expected.motionRevision!==motionRevision||expected.visitRevision!==visitRevision)return false;
   writes++;visit=expected.visit;visitRevision++;return true;
  }
 });
 return {adapter,serverSession,writes:()=>writes,source:v=>{source=v},complete:v=>{complete=v},
  actor:v=>{scope={...scope,...v}},publish:e=>{event=e;motionRevision++},race:f=>{beforeCommit=f}};
}

test('trusted adapter persists only exact physical event head; visual read never issues a proof',{skip:!national},async()=>{
 const r=testRig(),{adapter,serverSession}=r;
 assert.equal(await adapter.readVisual(serverSession),null);
 assert.equal(r.writes(),0);
 assert.deepEqual(await adapter.updateFromMotion(serverSession),{state:'in-hall',motionRevision:1});
 assert.deepEqual(await adapter.readVisual(serverSession),{floor:1,...inside(420,470),motionRevision:1});
 assert.equal(await adapter.updateFromMotion(serverSession),null);
 assert.equal(r.writes(),1);
 r.publish(makeEvent(actor,'walk',2,inside(420,470),inside(420,487)));
 assert.equal(await adapter.readVisual(serverSession),null);
 assert.equal(r.writes(),1);
 assert.deepEqual(await adapter.updateFromMotion(serverSession),{state:'in-hall',motionRevision:2});
 assert.deepEqual(await adapter.readVisual(serverSession),{floor:1,...inside(420,487),motionRevision:2});
 r.publish(makeEvent(actor,'exit',3,inside(420,487),street));
 assert.equal(await adapter.readVisual(serverSession),null);
 assert.deepEqual(await adapter.updateFromMotion(serverSession),{state:'exited',motionRevision:3});
 assert.equal(await adapter.readVisual(serverSession),null);
 assert.equal(r.writes(),3);
});

test('presence, partial feed, cross-epoch/mapping input and concurrent authoritative motion fail closed',{skip:!national},async()=>{
 const r=testRig(),{adapter,serverSession}=r;
 assert.equal(await adapter.updateFromMotion({verified:true,...actor,event:makeEvent()}),null);
 r.source('society_presence');assert.equal(await adapter.updateFromMotion(serverSession,makeEvent()),null);
 r.source('physical-motion-worker-v1');r.complete(false);
 assert.equal(await adapter.updateFromMotion(serverSession),null);
 r.complete(true);r.publish(makeEvent({...actor,epoch:'legacy-world'}));
 assert.equal(await adapter.updateFromMotion(serverSession),null);
 r.publish(makeEvent({...actor,mapRevision:'another-survey'}));
 assert.equal(await adapter.updateFromMotion(serverSession),null);
 r.publish(makeEvent());
 r.race(()=>r.publish(makeEvent(actor,'exit',2,inside(420,495),street)));
 assert.equal(await adapter.updateFromMotion(serverSession),null);
 assert.equal(await adapter.readVisual(serverSession),null);
 assert.equal(r.writes(),0);
});

test('atomic compare prevents a prior visit or role from winning a slow write after a peer update',{skip:!national},async()=>{
 const r=testRig(),{adapter,serverSession}=r;
 assert.deepEqual(await Promise.all([adapter.updateFromMotion(serverSession),adapter.updateFromMotion(serverSession)]),
  [{state:'in-hall',motionRevision:1},null]);
 assert.equal(r.writes(),1);
 r.publish(makeEvent(actor,'walk',2,inside(420,470),inside(420,487)));
 r.race(()=>r.actor({cid:'new-role',generation:4}));
 assert.equal(await adapter.updateFromMotion(serverSession),null);
 assert.equal(await adapter.readVisual(serverSession),null);
 assert.equal(r.writes(),1);
});
