import assert from 'node:assert/strict';
import test from 'node:test';
import {g101RideViewPreference} from '../development/rail/g101-ride-view-preference.mjs';
import {railMotionProtocol} from '../site/city2d-rail-resume.js';
process.env.CITY_NATIONAL='1';
const {freshOfficialRailJourneyBinding}=await import('../development/society/rail-native-role-binding.mjs');
const {connections}=await import('../site/city2d-hubs.js');

const scope='4'.repeat(64);
function sample(name='G101',reverse=false){
 const line=connections.find(l=>l.name===name);
 const [from,to]=reverse?[...line.path].reverse():line.path;
 const action={type:'railLife',op:'board',request:'board-A',line:name,from,to,cid:'forged',generation:999,worldScope:'f'.repeat(64)};
 const ride={id:action.request,line:name,from,to,generation:3,departMotion:50,
  arriveMotion:50+line.seconds*1000,motionProtocol:railMotionProtocol};
 const role={cid:'formal-CID',generation:3,wallet:173,railJourney:ride};
 return {formal:true,role,previous:null,action,worldScope:scope}
}
test('new high-speed and ordinary formal rides bind only the native CID and authenticated world, preserving generation',()=>{
 for(const name of ['G101','K102'])for(const reverse of [true,false]){
  const x=sample(name,reverse),before=JSON.stringify(x);
  const result=freshOfficialRailJourneyBinding(x);
  assert.deepEqual(result,{cid:'formal-CID',worldScope:scope});
  assert.equal(JSON.stringify(x),before);
  assert.deepEqual({...x.role.railJourney,...result},{...x.role.railJourney,cid:'formal-CID',worldScope:scope});
  assert.equal(x.role.railJourney.generation,3);
  assert.equal(x.role.wallet,173)
 }
});

test('missing native CID or generation is never supplied from the action',()=>{
 for(const mutate of [
  x=>delete x.role.cid,x=>{x.role.cid=' role '},x=>delete x.role.generation,
  x=>{x.role.generation=0},x=>{x.role.generation='3'},x=>{x.role.generation=5}
 ]){
  const x=sample();mutate(x);assert.equal(freshOfficialRailJourneyBinding(x),null)
 }
});

test('reject reused or occupied ride records and do not alter old rides',()=>{
 for(const mutate of [
  x=>{x.previous=x.role.railJourney},
  x=>{x.previous={...x.role.railJourney}},
  x=>delete x.previous,
  x=>{x.role.railJourney.cid='old-CID'},
  x=>{x.role.railJourney.worldScope='f'.repeat(64)},
  x=>{delete x.role.railJourney.motionProtocol;delete x.role.railJourney.id}
 ]){
  const x=sample();mutate(x);
  const before=JSON.stringify(x);assert.equal(freshOfficialRailJourneyBinding(x),null);
  assert.equal(JSON.stringify(x),before)
 }
});

test('reject nonofficial, invalid world evidence, mismatched action and clock intervals',()=>{
 for(const mutate of [
  x=>{x.formal=false},x=>{x.worldScope=null},
  x=>{x.worldScope='bad'},x=>{x.action.op='arrive'},x=>{x.action.type='metro2'},
  x=>{x.action.request='board-B'},x=>{[x.action.from,x.action.to]=[x.action.to,x.action.from]},
  x=>{x.role.railJourney.arriveMotion++}
 ]){
  const x=sample();mutate(x);assert.equal(freshOfficialRailJourneyBinding(x),null)
 }
});

test('new journey binding is the G101 display adapter’s exact world/CID prerequisite',()=>{
 const x=sample(),{role,worldScope:scope}=x, line=connections.find(l=>l.name==='G101');
 const leg={line,from:x.action.from,to:x.action.to};
 const snapshot={readOnly:true,paused:false,visualReturnScope:scope,me:role,trafficClock:{protocol:railMotionProtocol,paused:false}};
 const active={snapshot,scope,motion:50};
 const map=new Map(),storage=()=>({getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)});
 const camera=()=>g101RideViewPreference({storage,liveContext:()=>active});
 assert.equal(camera().remember(leg,true),false);
 const binding=freshOfficialRailJourneyBinding(x);
 Object.assign(role.railJourney,binding);
 assert.equal(camera().remember(leg,true),true);
 const rendered=[];
 const reload=()=>camera().apply(leg,{resumed:true,reloaded:true,setInside:v=>rendered.push(v)});
 assert.equal(reload(),true);
 assert.deepEqual(rendered,[true]);
 const other='6'.repeat(64);
 active.scope=other;snapshot.visualReturnScope=other;
 assert.equal(reload(),false);
 assert.deepEqual(rendered,[true])
});
