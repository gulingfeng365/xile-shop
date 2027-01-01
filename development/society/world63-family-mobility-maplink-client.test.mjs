import test from 'node:test';
import assert from 'node:assert/strict';
import {createFamilyRoad} from './world63-family-mobility-maplink-client.mjs';

const origin={x:500,y:400,angle:0};
const reserved={phase:'reserved',cabin:{journey:'same',model:1,seat:origin},actions:{depart:'depart'}};
const drive=(sequence=0,pose=origin)=>({phase:'driving',cabin:{journey:'same',model:1},
 drive:{pose,sequence},actions:{sample:'move-'+sequence,park:'stop-'+sequence}});
const done={phase:'door',walk:{journey:'same',position:[500,435],atDoor:true},actions:{}};
function setup(){
 const s={scope:'signed',pose:origin,exits:[],posts:[],accepted:0,view:reserved};
 const host={
  scope:()=>s.scope,enter:()=>true,pose:()=>s.pose,exit:p=>{s.exits.push(p);return true},
  stopped:()=>true,accept:()=>s.accepted++,hold:v=>{s.held=v},tell:()=>{},
  refresh:async()=>{
   if(!await s.road.beforeSample())return false;
   await s.road.ack({...s.pose,room:'street',driving:true,vehicle:true},{});
   return true;
  },
  async withSample(f){assert.ok(await host.refresh());return f()}
 };
 s.host=host;
 s.read=async ref=>{
  if(!ref)return s.view;
  s.posts.push(ref);
  if(ref==='depart'){
   if(!s.denied)s.view=drive();
   if(s.denied||s.lost)throw Error('depart unavailable');
   return {ok:true};
  }
  if(ref===s.view.actions.sample){
   const sequence=s.view.drive.sequence+1;
   if(s.switched)s.scope='different';
   if(s.missing)throw Error('lost receipt');
   s.view=drive(sequence,s.pose);
   return {ok:true,sequence,next:s.view.actions.sample};
  }
  assert.equal(ref,s.view.actions.park);
  assert.equal(await s.road.beforeSample(),false);
  await s.road.ack({...s.pose,room:'street',driving:true,vehicle:true},{});
  s.view=done;
  return {ok:true};
 };
 s.road=createFamilyRoad(host,s.read);
 s.start=()=>s.road.submit('depart',reserved,s.read);
 return s;
}

test('door refusal restores the foot, a lost confirmation re-reads the active cabin exactly once',async()=>{
 for(const flag of ['denied','lost']){
  const s=setup();s[flag]=true;
  await assert.rejects(s.start());
  assert.deepEqual(s.posts,['depart']);
  assert.equal(s.road.active(),flag==='lost');
  assert.deepEqual(s.exits,flag==='lost'?[]:[null]);
 }
});
test('late movement replies and lost sequence receipts cannot restart or replay a journey',async()=>{
 for(const flag of ['switched','missing']){
  const s=setup();await s.start();
  s[flag]=true;
  s.pose={...origin,x:504};
  await s.host.refresh();
  assert.ok(!s.road.active()&&s.held);
  assert.ok(!await s.host.refresh());
  assert.equal(s.accepted,0);
  assert.deepEqual(s.posts,['depart','move-0']);
 }
});
test('a stale panel cannot regress the acknowledged sequence or reuse an old parking token',async()=>{
 const s=setup();await s.start();
 const panel=s.view;
 s.pose={...origin,x:504};
 await s.host.refresh();
 s.road.show(panel);
 await s.road.submit('park',panel,s.read);
 assert.deepEqual(s.posts,['depart','move-0','move-1','move-2','stop-3']);
 assert.deepEqual(s.exits,[done.walk.position]);
 assert.ok(!s.road.active());
});
test('a different journey, moving car or changed account cannot confirm a stop',async()=>{
 const s=setup();await s.start();
 const stop=v=>s.road.submit('park',v,s.read);
 await assert.rejects(stop({...s.view,cabin:{journey:'other'}}));
 s.host.stopped=()=>false;
 await assert.rejects(stop(s.view));
 s.scope='different';
 assert.equal(await s.road.beforeSample(),false);
 assert.ok(s.held);
 s.scope='signed';s.host.stopped=()=>true;
 await assert.rejects(stop(s.view));
 assert.deepEqual(s.posts,['depart']);
});

test('door confirmation stays inside the serialized position request',async()=>{
 let locked=false,posts=0;
 const host={scope:()=>1,withSample:async fn=>{locked=true;try{return await fn()}finally{locked=false}}};
 const road=createFamilyRoad(host);
 await road.submit('preparePickup',{actions:{preparePickup:'door'}},async ref=>{
  assert.ok(locked);assert.equal(ref,'door');posts++;return {ok:true};
 });
 assert.equal(posts,1);assert.equal(locked,false);
});
