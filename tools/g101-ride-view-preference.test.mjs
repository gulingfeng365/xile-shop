import assert from 'node:assert/strict';
import test from 'node:test';
import {g101RideViewPreference} from '../development/rail/g101-ride-view-preference.mjs';
import {railMotionProtocol} from '../site/city2d-rail-resume.js';
process.env.CITY_NATIONAL='1';
const {connections}=await import('../site/city2d-hubs.js');

const line=connections.find(l=>l.name==='G101'&&l.mode==='高铁');
const scope='a'.repeat(64),depart=1000,arrive=depart+line.seconds*1000;
const leg={line,from:line.path[0],to:line.path[1]};
const incoming={line,from:leg.to,to:leg.from};
const memory=()=>{
 const map=new Map();
 return {map,store:{getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)}}
};
const scenario=(trip=leg)=>{
 const {map,store}=memory();
 const me={cid:'role-a',generation:1,railJourney:{cid:'role-a',worldScope:scope,id:'ride-101',generation:1,line:'G101',
  from:trip.from,to:trip.to,motionProtocol:railMotionProtocol,departMotion:depart,arriveMotion:arrive}};
 const snapshot={readOnly:true,paused:false,visualReturnScope:scope,me,trafficClock:{protocol:railMotionProtocol,paused:false}};
 const context={snapshot,motion:depart+1,scope};
 const make=()=>g101RideViewPreference({storage:()=>store,liveContext:()=>context});
 const rendered=[];
 const reload=(l=trip,o={})=>make().apply(l,{resumed:true,reloaded:true,setInside:v=>rendered.push(v),...o});
 return {map,make,context,snapshot,me,rendered,reload}
};

test('both real G101 directions can restore cabin and exterior independently of character position',()=>{
 for(const trip of [leg,incoming]){
  assert.deepEqual([...line.path],['喜乐西站','云埠东站']);
  const {make,map,reload,rendered}=scenario(trip);
  assert.equal(make().remember(trip,true),true);
  const [p]=[...map.values()].map(v=>JSON.parse(v));
  assert.deepEqual(Object.keys(p),['v','identity','inside']);
  assert.equal(reload(),true);
  assert.equal(make().remember(trip,false),true);
  assert.equal(reload(),true);
  assert.deepEqual(rendered,[true,false])
 }
});

test('new journey, reversed direction, inheritance/generation, and switched world or account cannot inherit the preference',()=>{
 for(const change of [
  ({me})=>{me.railJourney.id='another-journey'},
  ({me})=>{[me.railJourney.from,me.railJourney.to]=[me.railJourney.to,me.railJourney.from]},
  ({me})=>{me.generation=2;me.railJourney.generation=2},
  ({me})=>{me.cid='role-b';me.railJourney.cid='role-b'},
  ({context,snapshot})=>{context.scope='b'.repeat(64);snapshot.visualReturnScope=context.scope;snapshot.me.railJourney.worldScope=context.scope}
 ]){
  const p=scenario(); assert.equal(p.make().remember(leg,true),true);
  change(p); assert.equal(p.reload(),false);assert.deepEqual(p.rendered,[])
 }
});

test('a native journey CID and current read-only official scope are required for saving and restoring',()=>{
 for(const change of [
  ({me})=>{delete me.railJourney.cid},
  ({me})=>{me.railJourney.cid='other-owner'},
  ({me})=>{delete me.railJourney.worldScope},
  ({me})=>{me.railJourney.worldScope='b'.repeat(64)},
  ({snapshot})=>{snapshot.readOnly=false},
  ({context})=>{context.scope=null},
  ({snapshot})=>{snapshot.visualReturnScope='b'.repeat(64)}
 ]){
  const p=scenario(); assert.equal(p.make().remember(leg,true),true);
  change(p);
  assert.equal(p.make().remember(leg,false),false);
  assert.equal(p.reload(),false);
  assert.deepEqual(p.rendered,[])
 }
});

test('same ride cannot restore before departure, after nominal arrival even without a receipt, or without a running clock',()=>{
 for(const change of [
  ({context})=>{context.motion=depart-1},
  ({context})=>{context.motion=arrive},
  ({context})=>{context.motion=arrive+1},
  ({context})=>{context.motion=null},
  ({me})=>{me.railHistory=[{...me.railJourney,arrivedAt:4500}]},
  ({snapshot})=>{snapshot.trafficClock.paused=true},
  ({snapshot})=>{snapshot.paused=true}
 ]){
  const p=scenario();assert.equal(p.make().remember(leg,true),true);
  change(p);assert.equal(p.reload(),false);assert.deepEqual(p.rendered,[])
 }
 const p=scenario();assert.equal(p.make().remember(leg,true),true);
 p.context.motion=arrive-1;assert.equal(p.reload(),true)
});

test('ordinary navigation, new boarding and other transit modes cannot apply it',()=>{
 const p=scenario();assert.equal(p.make().remember(leg,true),true);
 assert.equal(p.reload(leg,{resumed:false}),false);
 assert.equal(p.reload(leg,{reloaded:false}),false);
 for(const q of [{...leg,line:{...line,name:'G102'}},{...leg,line:{...line,name:'K102',mode:'普通铁路'}},
   {...leg,line:{...line,mode:'地铁'}}]){
  assert.equal(p.make().remember(q,true),false);
  assert.equal(p.reload(q),false)
 }
 assert.deepEqual(p.rendered,[])
});

test('malformed or unavailable storage never changes the current display',()=>{
 const p=scenario();assert.equal(p.make().remember(leg,true),true);
 const [key]=p.map.keys();
 p.map.set(key,'{"v":1,"identity":[],"inside":"true"}');
 assert.equal(p.reload(),false);assert.deepEqual(p.rendered,[]);
 const blocked=g101RideViewPreference({storage:()=>{throw Error('blocked')},liveContext:()=>p.context});
 assert.equal(blocked.remember(leg,true),false);
 assert.equal(blocked.apply(leg,{resumed:true,reloaded:true,setInside:()=>assert.fail('must not apply')}),false)
});
