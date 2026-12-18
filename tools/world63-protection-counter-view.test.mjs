import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readWorld63ProtectionCounterView as view} from '../development/society/world63-protection-counter-view.mjs';
import {bindWorld63ProtectionCounterView as bind} from '../site/city2d-protection-counter-view.js';

const me='fixture-ordinary-a',peer='fixture-ordinary-b',cid='fixture-native-life',pcid='fixture-other-life';
const here={room:'district-0-1:1',x:166,y:236},scope='a'.repeat(64),otherScope='b'.repeat(64),epochKey='fixture-counter-epoch';
const vest='kit-1-vest-private1',head='kit-1-head-private1',idle='kit-1-unused-private1',selection={firm:1};
const fixture=()=>({format:2,firms:[null,{city:0,sector:1,open:true}],people:{
 [me]:{cid,generation:2,vitals:{
  privateProtectionCustody:{[vest]:{firm:1,id:'vest-grade-4',issuerRevision:6}},
  protectionSlots:{cid,generation:2,slots:{vest:{id:'vest-grade-4',instanceId:vest,durability:0}}},
  protectionWear:{uid:me,cid,generation:2,worldScope:scope,items:{[vest]:{id:'vest-grade-4',issuerRevision:6,remaining:10}}}
 }},
 [peer]:{cid:pcid,generation:1,vitals:{privateProtectionCustody:{[head]:{firm:1,id:'helmet-grade-5',issuerRevision:3}}}},
 legacy:{},terminal:{cid:'fixture-terminal-life',generation:1,health:0}
 },privateProtectionCounters:{1:{kind:'world63-protection-counter-v1',epochKey,enabled:true,stock:{
  [vest]:{id:'vest-grade-4',revision:6,remaining:46,holder:{uid:me,cid,generation:2,worldScope:scope}},
  [head]:{id:'helmet-grade-5',revision:3,remaining:26,holder:{uid:peer,cid:pcid,generation:1,worldScope:otherScope}},
  [idle]:{id:'helmet-grade-3',revision:1,remaining:14,holder:null}
 },internal:'private-marker'}}});
const context=(state=fixture(),verifiedUid=me,worldScope=scope)=>({
 state,verifiedUid,worldScope,version:15,epochKey,verifiedPresence:here
});
const privateFields=[me,peer,cid,pcid,epochKey,scope,otherScope,vest,head,idle,'private-marker','instance','stock','holder','issuerRevision'];
function safe(response){for(const key of privateFields)assert.equal(JSON.stringify(response).includes(key),false,key)}

test('two ordinary players each see their own worn or held game item and no stock or ids',()=>{
 const state=fixture(),before=structuredClone(state),a=view(context(state),selection),b=view(context(state,peer,otherScope),selection);
 assert.deepEqual(a,{schema:'world63-protection-counter-view-v1',readOnly:true,groups:[
  {slot:'helmet',gradeCount:5},{slot:'vest',gradeCount:5,mine:{grade:4,worn:true,remaining:0,capacity:46}}
 ]});
 assert.deepEqual(b.groups[0].mine,{grade:5,worn:false,remaining:26,capacity:26});
 assert.equal(b.groups[1].mine,undefined);safe(a);safe(b);
 assert.deepEqual(state,before);
});

test('old or unverified roles, a forged identity field, and an unverified cabinet do not expose a panel',()=>{
 const state=fixture(),quiet=context(state);
 for(const who of ['legacy','terminal','unknown-user',''])assert.equal(view(context(state,who),selection),null);
 assert.equal(view(quiet,{...selection,uid:me,cid}),null);
 assert.equal(view({...quiet,verifiedPresence:{...here,x:410}},selection),null);
 assert.equal(view({...quiet,worldScope:'invalid'},selection),null);
 assert.equal(view({...quiet,epochKey:'fixture-wrong-epoch'},selection),null);
 state.privateProtectionCounters[1].enabled=false;assert.equal(view(quiet,selection),null);
 state.privateProtectionCounters[1].enabled=true;
 state.privateProtectionCounters[1].stock={};
 assert.deepEqual(view(quiet,selection).groups,[{slot:'helmet',gradeCount:5},{slot:'vest',gradeCount:5}]);
});

test('return, stale life, and mismatched appearance remove any personal indication',()=>{
 const state=fixture(),quiet=context(state);
 assert.equal(view(context(state,me,otherScope),selection).groups[1].mine,undefined);
 state.people[me].vitals.protectionSlots.slots.vest.id='vest-grade-5';
 assert.equal(view(quiet,selection).groups[1].mine,undefined);
 state.people[me].vitals.protectionSlots.slots.vest.id='vest-grade-4';
 state.privateProtectionCounters[1].stock[vest].holder=null;
 assert.equal(view(quiet,selection).groups[1].mine,undefined);
 state.people[peer].generation=2;
 assert.equal(view(context(state,peer,otherScope),selection).groups[0].mine,undefined);
});

test('missing, background and previous-role responses blank the read-only display',()=>{
 const nodes=new Map(),panel={hidden:true,querySelector(selector){
  if(!nodes.has(selector))nodes.set(selector,{textContent:''});return nodes.get(selector);
 }};
 const paint=bind(panel),read=()=>Array.from(nodes.values()).map(x=>x.textContent).join('\n');
 const data=view(context(),selection),active={capturedScope:scope,activeScope:scope,hidden:false};
 assert.equal(paint(null,active),false);
 assert.equal(paint(data,active),true);assert.equal(panel.hidden,false);
 assert.match(read(),/防弹衣.*已穿戴 4 级 · 耐久 0\/46 · 已耗尽/);
 assert.match(read(),/仅查看本人领用/);
 assert.doesNotMatch(read(),/kit-1-|fixture-ordinary/);
 assert.equal(paint(data,{...active,activeScope:otherScope}),false);assert.equal(panel.hidden,true);assert.equal(read(),'\n\n');
 assert.equal(paint(data,{...active,hidden:true}),false);
 assert.equal(paint({...data,readOnly:false},active),false);
 assert.equal(paint({...data,groups:[data.groups[0],data.groups[0]]},active),false);
});
