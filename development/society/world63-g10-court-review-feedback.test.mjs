import assert from 'node:assert/strict';
import {test} from 'node:test';
import {ownCourtReview} from './personal-legal-history.mjs';
import {courtReviewGuide} from '../../site/city2d-personal-journal.js';

const clock={worldMs:64_000,paused:false,rate:1.5,motionMs:1200,revision:4,protocol:'world63-dual-phase-v1'};
const calendar={revision:'fixture',displayInstantMs:Date.parse('1995-01-01T00:01:00.000+08:00'),localIso:'1995-01-01T00:01:00.000+08:00'};
const file={stage:'sentence',city:0,docket:14,hearing:60_000,until:87_000,
 station:{id:'district-0-1'},judgment:{at:60_000,term:43}};
const state=(person={},patch={})=>({now:62_000,docketSequence:21,people:{
 syntheticOwner:{...person,armory:{case:{...file,...patch}}}
}});
const status=(sample,person={},patch={})=>ownCourtReview(state(person,patch),'syntheticOwner',sample);
const blocked={incident:{stage:'synthetic-other-event'}};
const deadline='游戏内办理截止：1995-01-01 00:01:23。';
const guide=(row,sample=clock,scene=sample.worldMs)=>courtReviewGuide(row,sample,calendar,scene);

test('the real simultaneous-event projection reports the deadline even while filing is blocked',()=>{
 const row=status(clock,blocked);
 assert.equal(row.status,'blocked');
 assert.equal(row.until,87_000);
 const view=guide(row);
 assert.match(view.detail,/先处理当前游戏事件/);
 assert.doesNotMatch(view.detail,/由你本人选择「申请复核」/);
 assert.equal(view.deadline,deadline);
});

test('local elapsed time is a provisional estimate for both an open and a blocked review until a fresh server response',()=>{
 for(const person of [{},blocked]){
  const row=status(clock,person);
  assert.match(guide(row,clock,87_000).detail,/地图时钟估算，复核期限已过/);
  assert.match(guide(row,clock,87_000).detail,/刷新办理状态，以正式世界最新记录为准/);
  assert.equal(guide(row,clock,87_000).deadline,deadline);
  const nextClock={...clock,worldMs:87_000};
  const next=status(nextClock,person);
  assert.equal(next.status,'expired');
  assert.match(guide(next,nextClock).detail,/此处不能补交申请/);
  assert.equal(guide(next,nextClock).deadline,undefined);
 }
});

test('paused time preserves the deadline without a spurious countdown; previously reviewed takes priority',()=>{
 const pause={...clock,paused:true,rate:0};
 const row=status(pause,blocked);
 assert.equal(row.status,'paused');
 const view=guide(row,pause,999_999);
 assert.match(view.detail,/正式世界已暂停/);
 assert.equal(view.deadline,deadline);
 assert.doesNotMatch(view.detail,/期限已过/);
 const pastPause={...pause,worldMs:87_000};
 const reviewed=status(pastPause,blocked,{appealed:true,judgment:{...file.judgment,reviewSeconds:0}});
 assert.equal(reviewed.status,'reviewed');
 assert.match(guide(reviewed,pastPause,999_999).detail,/已经办理复核/);
 assert.equal(guide(reviewed,pastPause).deadline,undefined);
});

test('the read-only guide fails closed on snapshots outside the existing server status order',()=>{
 const row=status(clock,blocked);
 const pause={...clock,paused:true,rate:0};
 assert.equal(guide({...row,until:64_000}),null);
 assert.equal(guide({...row,status:'open',until:64_000}),null);
 assert.equal(guide({...row,status:'paused'}),null);
 assert.equal(guide({...row,status:'expired'}),null);
 assert.equal(guide({...row,status:'blocked'},pause),null);
 assert.equal(guide({...row,status:'open'},pause),null);
 assert.equal(guide({...row,status:'paused',until:64_000},pause),null);
 assert.match(courtReviewGuide(row,clock,null).detail,/先处理/);
 assert.equal(courtReviewGuide(row,clock,null).deadline,undefined);
});
