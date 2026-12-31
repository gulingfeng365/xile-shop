import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {beforeAnchor,afterAnchor,records,composeCustodyExpiryAcknowledgement,restoreCustodyExpiryAcknowledgement} from './compose-world63-g10-custody-exit-packed.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
const [admin,criminal]=records;
const mockProducer=`function sourceRecord(r,t){let n=r.armory,i=n?.case;if(!i)return !1;record(n,t,i.criminal?"${criminal[0]}":"${admin[0]}",0,i.criminal?"${criminal[1]}":"${admin[1]}");delete n.case;return !0}`;
const fixture=mockProducer+'\n'+beforeAnchor+'return [0,"existing other action"]}';
const compiled=()=>{const c=composeCustodyExpiryAcknowledgement(fixture,hash(fixture)).main;return Function('const P1=()=>({items:{}}),t8=()=>{},P=x=>!!x,rs=()=>[0,"existing active case"],Z3={},zi=null;'+c+';return za')()};
const check=(ok,text)=>{if(!ok)throw Error(text)};
const dispatch=(f,p,now,op='release',actor='fixture-actor',owner=p)=>f({now,people:{'fixture-actor':owner}},p,{op},null,check,null,null,actor);
test('exact one-entry forward/inverse; reject unknown prior or missing/altered original automatic completion producer',()=>{
 const c=composeCustodyExpiryAcknowledgement(fixture,hash(fixture));
 assert.equal(c.anchors,1);assert.equal(c.addedBindings,0);
 assert.equal(restoreCustodyExpiryAcknowledgement(c.main,c.candidateSha,c.priorSha),fixture);
 assert.throws(()=>composeCustodyExpiryAcknowledgement(fixture,'0'.repeat(64)),/SHA/);
 for(const s of [fixture.replace(beforeAnchor,''),fixture+beforeAnchor,fixture.replace('delete n.case','void n.case'),fixture.replace('",0,i.criminal?','",1,i.criminal?')])
  assert.throws(()=>composeCustodyExpiryAcknowledgement(s,hash(s)),/entry|producer/);
});
test('a current own automatic in-game administrative or sentence completion yields only the explicit acknowledgement with no state mutation',()=>{
 const f=compiled(),now=123;
 for(const [label,classification] of [['行政拘留期满，自动离所','行政处置'],['刑期届满，自动离所','刑事判决']]){
  const p={armory:{records:[{at:now,label,classification}],items:{}},cid:'fixture-role',generation:1},original=structuredClone(p);
  assert.deepEqual(dispatch(f,p,now),[0,'期限已满，已自动办理离所']);
  assert.deepEqual(p,original);
 }
});
test('wrong identity, stale/latest wrong classification, missing proof, invalid clock or deceased role never confirms',()=>{
 const f=compiled(),now=123;
 const person=(extra={})=>({armory:{records:[{at:now,label:'行政拘留期满，自动离所',classification:'行政处置'}],items:{}},...extra});
 for(const fn of [
  ()=>dispatch(f,person(),now+1),
  ()=>dispatch(f,person(),now,'release','different'),
  ()=>dispatch(f,person(),now,'release','fixture-actor',person()),
  ()=>dispatch(f,person({deceased:true}),now),
  ()=>dispatch(f,person({lifeStatus:'deceased'}),now),
  ()=>dispatch(f,person({incident:{stage:'dead'}}),now),
  ()=>dispatch(f,person({armory:{records:[]}}),now),
  ()=>dispatch(f,person({armory:{records:[{at:now,classification:'刑事判决',label:'行政拘留期满，自动离所'}]}}),now),
  ()=>dispatch(f,person(),NaN)
 ])assert.throws(fn,/没有可确认/);
});
test('active case and non-release action continue through existing entry',()=>{
 const f=compiled(),p={armory:{case:{stage:'custody'},items:{}}};
 assert.deepEqual(dispatch(f,p,123),[0,'existing active case']);
 assert.deepEqual(dispatch(f,{armory:{records:[],items:{}}},123,'other'),[0,'existing other action']);
});
