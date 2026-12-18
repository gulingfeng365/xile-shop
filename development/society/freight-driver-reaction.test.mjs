import assert from 'node:assert/strict';
import test from 'node:test';
import {create,view} from './model.mjs';
import {progressDrivers,sendDriver} from './traffic.mjs';
import {shiftMs} from '../../site/city2d-jobs.js';
import {readFreightDriverReaction} from './freight-driver-reaction.mjs';

const now=Math.floor(1762512345000/shiftMs)*shiftMs,scope='c'.repeat(64),alternateScope='d'.repeat(64);
function fixture(){
 // Use the exact formal freight scheduling and projection (all synthetic).
 const state=create(now);
 for(const firm of state.firms.filter(x=>x.sector===8))sendDriver(state,firm,1);
 const run=state.couriers?.[0];
 assert.ok(run,'start this test with CITY_NATIONAL=1');
 progressDrivers(state,run.arrive);
 assert.ok(Number.isSafeInteger(run.go),'a server departure was committed in the fixture');
 const publicRun=view(state,'fictional-unrelated-viewer',[run.city]).couriers.find(r=>r.index===run.index&&r.arrive===run.arrive);
 assert.deepEqual(publicRun,run);
 const snapshot={now:state.now,readOnly:true,preview:false,paused:false,visualReturnScope:scope,worldVersion:7,couriers:[publicRun]};
 const checked={scope,worldVersion:7,worldMs:run.go+1000,paused:false};
 const selection={scope,worldVersion:7,city:run.city,arrive:run.arrive,departure:run.go,
  driver:'civic-'+run.index,style:run.style};
 return {snapshot,checked,selection};
}
test('the actual formal freight run yields only a neutral current driver status',()=>{
 const f=fixture(),old=structuredClone(f);
 const reaction=readFreightDriverReaction(f.snapshot,f.checked,f.selection);
 assert.deepEqual(reaction,{kind:'freight-driver-feedback',status:'on-current-duty',
  text:'司机正在执行货运班次，保持原有通行安排。'});
 assert.deepEqual(f,old);
});
test('different world scopes, old view versions, paused or preview state give no driver status',()=>{
 const {snapshot,checked,selection}=fixture();
 assert.equal(readFreightDriverReaction(snapshot,checked,{...selection,scope:alternateScope}),null);
 assert.equal(readFreightDriverReaction(snapshot,{...checked,scope:alternateScope},selection),null);
 assert.equal(readFreightDriverReaction(snapshot,{...checked,worldVersion:8},selection),null);
 assert.equal(readFreightDriverReaction({...snapshot,preview:true},checked,selection),null);
 assert.equal(readFreightDriverReaction({...snapshot,paused:true},checked,selection),null);
});
test('other drivers, other freight legs and ambiguous duplicate vehicle evidence are rejected',()=>{
 const {snapshot,checked,selection}=fixture();
 for(const target of [{driver:'civic-42'},{city:selection.city+1},{arrive:selection.arrive+1},{style:'van'},{departure:selection.departure+1}]){
  assert.equal(readFreightDriverReaction(snapshot,checked,{...selection,...target}),null);
 }
 assert.equal(readFreightDriverReaction({...snapshot,couriers:[...snapshot.couriers,...snapshot.couriers]},checked,selection),null);
});
test('planned, cancelled and completed runs never look active, including at the cutoff',()=>{
 const {snapshot,checked,selection}=fixture(),run=snapshot.couriers[0];
 for(const patch of [{go:undefined},{cancelled:true},{done:true}]){
  assert.equal(readFreightDriverReaction({...snapshot,couriers:[{...run,...patch}]},checked,selection),null);
 }
 assert.equal(readFreightDriverReaction(snapshot,{...checked,worldMs:run.go-1},selection),null);
 assert.equal(readFreightDriverReaction(snapshot,{...checked,worldMs:run.go+65000},selection),null);
 assert.equal(readFreightDriverReaction(snapshot,{...checked,worldMs:run.go+64999},selection)?.status,'on-current-duty');
});
