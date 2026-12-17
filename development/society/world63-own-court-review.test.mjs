import assert from 'node:assert/strict';
import test from 'node:test';
import {ownCourtReview} from './personal-legal-history.mjs';
import {courtReviewGuide} from '../../site/city2d-personal-journal.js';

const clock={worldMs:64000,paused:false,rate:1.5,motionMs:1200,revision:4,protocol:'world63-dual-phase-v1'};
const calendar={revision:'fixture',displayInstantMs:Date.parse('1995-01-01T00:01:00.000+08:00'),localIso:'1995-01-01T00:01:00.000+08:00'};
const valid={
 stage:'sentence',city:0,docket:14,hearing:60000,until:87000,
 station:{id:'district-0-1',name:'私人字段不应返回'},
 judgment:{at:60000,term:43,charged:['私人案情'],factors:[['私有原因',1]]},
 testimony:{locals:[{name:'只供测试的证人姓名',temper:'不展示'}],players:2},
 offences:[{at:50000,evidence:'私人证据',room:'私人位置'}]
};
const state=(file=valid,person={})=>({
 now:62000,docketSequence:21,people:{
  owner:{...person,armory:{case:file}},
  other:{armory:{records:[{classification:'刑事判决',at:59000,label:'已有历史判决但无当前案'}]}}
 }
});

test('only a real current sentence of the authenticated actor gives the existing review window, not raw testimony',()=>{
 const candidate=ownCourtReview(state(),'owner',clock);
 assert.deepEqual(candidate,{docket:14,status:'open',checkedAt:64000,until:87000});
 assert.equal(ownCourtReview(state(),'other',clock),null);
 assert.equal(ownCourtReview(state(),'not-authenticated',clock),null);
 assert.equal(ownCourtReview(state(),'constructor',clock),null);
 for(const patch of [
  {stage:'criminalHold'},{stage:'custody'},{docket:undefined},{docket:22},{docket:0},{docket:'14'},
  {city:63},{station:{id:'another-building'}},{judgment:undefined},{until:NaN},
  {judgment:{...valid.judgment,at:61000}},{hearing:65000,judgment:{...valid.judgment,at:65000}},
  {appealed:'true'},{appealed:true},{judgment:{...valid.judgment,reviewSeconds:0}}
 ]){
  assert.equal(ownCourtReview(state({...valid,...patch}),'owner',clock),null,JSON.stringify(patch))
 }
 assert.equal(ownCourtReview({...state(),now:70000},'owner',clock),null);
 assert.equal(ownCourtReview(state(),'owner',{...clock,paused:undefined}),null)
});

test('pause, deadline, concurrent gameplay event and an already completed review are distinct',()=>{
 const status=(s,m)=>ownCourtReview(s,'owner',m)?.status;
 assert.equal(status(state(),{...clock,paused:true,rate:0}),'paused');
 assert.equal(status(state(),{...clock,worldMs:86999}),'open');
 assert.equal(status(state(),{...clock,worldMs:87000}),'expired');
 assert.equal(status(state(valid,{incident:{stage:'another-case'}}),clock),'blocked');
 const reviewed=state({...valid,appealed:true,judgment:{...valid.judgment,reviewSeconds:0}});
 assert.equal(status(reviewed,clock),'reviewed');
 assert.equal(status(reviewed,{...clock,worldMs:88800}),'reviewed');
});

test('the read-only guide uses a freshly matching game clock and gives the real desk, not an automatic filing',()=>{
 const current=ownCourtReview(state(),'owner',clock);
 assert.deepEqual(courtReviewGuide({...current,witness:'不应展示'},clock,calendar,64900),{
  title:'本人法院复核 · 第 14 号',
  detail:'截至最近同步仍在复核期限内。关闭此页，到羁押区一楼值班台查看本人法院判决，再由你本人选择「申请复核」。',
  deadline:'游戏内办理截止：1995-01-01 00:01:23。'
 });
 assert.equal(courtReviewGuide(current,clock,null,64900).deadline,undefined);
 assert.match(courtReviewGuide(current,clock,calendar,87000).detail,/期限已过/);
 assert.match(courtReviewGuide({...current,status:'reviewed'},clock,calendar).detail,/不能重复申请/);
 for(const [row,sample] of [
  [{...current,checkedAt:63000},clock],[{...current,docket:0},clock],[{...current,status:'made-up'},clock],
  [{...current,until:63000},clock],[{...current,status:'expired'},clock],
  [{...current,status:'paused'},clock],[current,{...clock,paused:true,rate:0}],
  [current,null],[null,clock]
 ])assert.equal(courtReviewGuide(row,sample,calendar),null);
});
