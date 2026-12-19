import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {cleanerFirm,cleanerLobbyRoom,cleanerRole} from '../site/city2d-jobs.js';
import {createCleanerLobbyWorkOrderFixture,cleanerLobbyStain,paintCleanerLobbyStain} from './cleaner-lobby-work-order-fixture.mjs';

const id=cleanerLobbyStain.id;
const eligible={firm:cleanerFirm,role:cleanerRole,activeShift:true};
const position=(worldMs,extra={})=>({worldMs,paused:false,room:cleanerLobbyRoom,x:420,y:490,vehicle:0,...extra});
function renderLog(){
 const seen=[];
 const ctx={save(){},beginPath(){},ellipse(...args){seen.push(args.slice(0,4));},fill(){},restore(){}};
 return {ctx,seen}
}
test('stable lobby dirt is visible, claimed once, and removed only after fixture-authorized work',()=>{
 const f=createCleanerLobbyWorkOrderFixture(),good=f.issueTestRole(eligible),second=f.issueTestRole(eligible);
 const {ctx,seen}=renderLog();
 const available=f.project(cleanerLobbyRoom);
 assert.equal(available.target,cleanerLobbyStain);
 assert.equal(createCleanerLobbyWorkOrderFixture().project(cleanerLobbyRoom).target.id,id);
 assert.equal(paintCleanerLobbyStain(ctx,available),true);
 assert.deepEqual(seen,[[420,490,16,8]]);
 assert.equal(f.project('other-room'),null);
 assert.equal(f.issueTestRole({...eligible,role:0}),null);
 assert.equal(f.dispatch({},id,'claim').code,'not-authorized');

 f.sampleByController(good,position(100,{room:'district-0-9:2'}));
 assert.equal(f.dispatch(good,id,'claim').code,'wrong-room-or-target');
 f.sampleByController(good,position(200));
 assert.equal(f.dispatch(good,id,'claim').phase,'claimed');
 assert.equal(f.dispatch(good,id,'claim').replay,true);
 f.sampleByController(second,position(200));
 assert.equal(f.dispatch(second,id,'claim').code,'already-claimed');
 assert.equal(f.dispatch(second,id,'complete').code,'not-claimant');
 assert.equal(f.dispatch(good,id,'complete').code,'cleaning-in-progress','one click cannot finish');
 assert.equal(paintCleanerLobbyStain(ctx,f.project(cleanerLobbyRoom)),true);
 for(const ms of [5200,10200,15200,20200])f.sampleByController(good,position(ms));
 const done=f.dispatch(good,id,'complete');
 assert.deepEqual(done,{ok:true,replay:false,phase:'completed',message:'门厅污渍已清理。未触发工资或物品结算。'});
 assert.equal(paintCleanerLobbyStain(ctx,f.project(cleanerLobbyRoom)),false);
 assert.deepEqual(f.dispatch(good,id,'complete'),{ok:true,replay:true,phase:'completed'});
 assert.equal(f.dispatch(second,id,'complete').code,'work-order-closed');
 assert.ok(!('wage' in done)&&!('receipt' in done)&&!('inventory' in done));
});
test('clock pause, stale movement and wrong position cannot create cleaning progress',()=>{
 const f=createCleanerLobbyWorkOrderFixture(),actor=f.issueTestRole(eligible);
 f.sampleByController(actor,position(100)); f.dispatch(actor,id,'claim');
 f.sampleByController(actor,position(5100));
 f.sampleByController(actor,position(10100,{paused:true}));
 assert.equal(f.dispatch(actor,id,'complete').code,'world-paused');
 assert.equal(f.sampleByController(actor,position(5100)).code,'sample-rejected');
 f.sampleByController(actor,position(30000));
 assert.equal(f.dispatch(actor,id,'complete').code,'cleaning-in-progress');
 f.sampleByController(actor,position(35000,{x:447}));
 assert.equal(f.dispatch(actor,id,'complete').code,'wrong-room-or-target');
 f.sampleByController(actor,position(40000));
 for(const ms of [45000,50000,55000])f.sampleByController(actor,position(ms));
 assert.equal(f.dispatch(actor,id,'complete').code,'cleaning-in-progress');
 f.sampleByController(actor,position(60000));
 assert.equal(f.dispatch(actor,id,'complete').phase,'completed');
});

test('a position sample becomes stale as the controller clock advances elsewhere',()=>{
 const f=createCleanerLobbyWorkOrderFixture(),actor=f.issueTestRole(eligible),other=f.issueTestRole(eligible);
 f.sampleByController(actor,position(100));
 f.sampleByController(other,position(5200,{room:'street'}));
 assert.equal(f.dispatch(actor,id,'claim').code,'sample-stale');
 assert.equal(f.sampleByController(actor,position(5000)).code,'sample-rejected');
 assert.equal(f.project(cleanerLobbyRoom).phase,'available');
});

test('the work-order adapter and pure state core do not gain bank or settlement access',()=>{
 const src=readFileSync(new URL('./cleaner-lobby-work-order-fixture.mjs',import.meta.url),'utf8');
 const refs=[...src.matchAll(/^import .+ from '(.*)';$/mg)].map(x=>x[1]);
 assert.deepEqual(refs,['../site/city2d-jobs.js','../site/city2d-cleaner-trial-art.js','./isolated-cleanup-order.mjs']);
 const core=readFileSync(new URL('./isolated-cleanup-order.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(core,/^import\s|\bimport\s*\(/m);
 assert.doesNotMatch(src+core,/\bfetch\(|\bdb\.|\bprocessWorld\(|\b(?:checkAuthority|collectFullShift|finishShift)\b|INSERT INTO|UPDATE bank_accounts/);
});
