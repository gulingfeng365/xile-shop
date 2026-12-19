// CITY_NATIONAL=1 node --test development/society/world63-post-action-course-shore.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {parkLakeSurface} from '../../site/city2d-geometry.js';
import {world63SingleSwimShore} from './world63-single-swim-course-binding.mjs';
import {createIsolatedPostActionCourseShore,isolatedPostActionCourseShorePolicy} from './world63-post-action-course-shore.mjs';

const owner={},course={courseId:'FixtureCourse',stageId:'FixtureStage',issuerId:'FixtureIssuer',venueId:'FixtureVenue',lakeId:'FixtureLake'};
const tile={key:121,x:7843920,y:8347520,lake:true,water:parkLakeSurface,boxes:[]};
const officialWorld={top:0,w:12000000,h:12000000,at(x,y){
 return x>=tile.x&&x<tile.x+840&&y>=tile.y&&y<tile.y+720?tile:null;
}};
const fields={uid:'fixture-account-A',cid:'fixture-CID-A',generation:1,sessionBinding:'fixture-private-session',
 worldEpoch:'fixture-epoch',epochWorldMs:1000,topologyVersion:'fixture-topology',version:7,processedWorldMs:1025,
 authorityId:'fixture-authority',entityId:'fixture-entity',fence:4,
 commitId:'one-exact-commit',actionId:'one-native-action',actionSequence:3,sceneFrameRevision:10,controlRevision:9,blockerRevision:10,
 room:'street',locomotion:'foot',settledFoot:{x:7844551,y:8347863},
 clock:{protocol:'world63-dual-phase-v1',rate:1.5,paused:false,revision:2,worldMs:1030,motionMs:101}};
const action={...fields,source:'isolated-world63-action-frame-durable-v1',committed:true};
const post={...fields,source:'isolated-world63-post-action-scene-v1',committed:true,maySettle:false,actionClock:fields.clock,
 actionSceneFrameRevision:10,actionControlRevision:9,processedWorldMs:1028,frameRevision:11,sceneFrameRevision:11,controlRevision:10,blockerRevision:11,
 clock:{...fields.clock,motionMs:102,worldMs:1032}};
const grant={...post,...course,mapScope:world63SingleSwimShore,source:'isolated-course-opening-permit-v1',status:'approved',
 approvalRevision:2,courseRevision:3,permissionRevision:4,validFrom:1010,validThrough:1050};
function start(options={}){
 const db=new DatabaseSync(':memory:'),calls={act:0,post:0,head:0,grant:0};
 db.exec('CREATE TABLE private_fixture_evidence(key TEXT PRIMARY KEY,body TEXT NOT NULL)');
 const save=(k,value)=>db.prepare('INSERT OR REPLACE INTO private_fixture_evidence VALUES (?,?)').run(k,JSON.stringify(value));
 const get=(k,caller,commit)=>{
  calls[k]++;
  if(caller!==owner)return null;
  const r=db.prepare('SELECT body FROM private_fixture_evidence WHERE key=?').get(k);
  const p=r?JSON.parse(r.body):null;
  return commit===undefined||p?.commitId===commit?p:null;
 };
 save('act',action);
 const candidate=createIsolatedPostActionCourseShore({policy:isolatedPostActionCourseShorePolicy,enabled:true,owner,
  officialWorld,course,readAtomicActionFrame:(caller,id)=>get('act',caller,id),
  readPostActionScene:(caller,id)=>get('post',caller,id),readCurrentScene:caller=>get('head',caller),
  readIsolatedCoursePermit:caller=>{
   const p=get('grant',caller);
   if(options.revokeOnSecondGrant&&calls.grant===2)save('grant',{...p,status:'revoked'});
   if(options.moveOnSecondGrant&&calls.grant===2)save('head',{...post,active:true,sceneFrameRevision:12});
   return options.revokeOnSecondGrant&&calls.grant===2?get('grant',caller):p;
  },...options});
 return {candidate,save,calls,close:()=>db.close()};
}
function postOnly(f,p=post){
 f.save('post',p);f.save('head',{...p,active:true});
}
test('old atomic and client-shaped input cannot open; current committed scene plus same permission can offer only',async()=>{
 const f=start();
 try{
  const token=await f.candidate.arm(owner,action.commitId);
  assert.ok(token);
  assert.equal((await f.candidate.read(owner,token)).available,false,'atomic action remains pending');
  assert.equal((await f.candidate.read(owner,{...post,...grant})).available,false);
  assert.equal((await f.candidate.read({},token)).available,false);
  postOnly(f);
  assert.equal((await f.candidate.read(owner,token)).available,false,'no course authorization');
  f.save('grant',grant);
  const offer=await f.candidate.read(owner,token);
  assert.deepEqual(offer,{available:true,source:'isolated-post-action-east-course-shore-v1',frameRef:action.commitId,
   sceneFrameRevision:11,mayOfferPractice:true,mayIssue:false,maySettle:false});
  assert.doesNotMatch(JSON.stringify(offer),/session|Fixture|settledFoot|7844551/);
 }finally{f.close()}
});
test('private SQLite post evidence rejects wrong action/session/foot/revision or mismatched current scene',async()=>{
 const f=start();
 try{
  const token=await f.candidate.arm(owner,action.commitId);
  f.save('grant',grant);
  for(const changes of [{actionId:'different-native-action'},{actionSequence:4},{sessionBinding:'different-session'},
   {settledFoot:{...post.settledFoot,x:post.settledFoot.x-1}},{actionSceneFrameRevision:9},
   {sceneFrameRevision:10,frameRevision:10},{topologyVersion:'stale-topology'},{sceneFrameRevision:12},
   {blockerRevision:9},{actionClock:{...post.actionClock,motionMs:0}}]){
   postOnly(f,{...post,...changes});
   assert.equal((await f.candidate.read(owner,token)).available,false);
  }
  postOnly(f);f.save('head',{...post,active:true,sceneFrameRevision:12});
  assert.equal((await f.candidate.read(owner,token)).available,false);
 }finally{f.close()}
});
test('matching but west-side post foot, other stage or read-racing permit withdrawal remain closed',async()=>{
 const f=start();
 try{
  const west={x:7844130,y:8347863},westAction={...action,settledFoot:west},westScene={...post,settledFoot:west};
  f.save('act',westAction);postOnly(f,westScene);f.save('grant',{...grant,settledFoot:west});
  const wrong=await f.candidate.arm(owner,action.commitId);
  assert.equal((await f.candidate.read(owner,wrong)).available,false);
  f.save('act',action);postOnly(f);f.save('grant',{...grant,stageId:'DifferentStage'});
  const token=await f.candidate.arm(owner,action.commitId);
  assert.equal((await f.candidate.read(owner,wrong)).available,false,'superseded handle has no authority');
  assert.equal((await f.candidate.read(owner,token)).available,false);
 }finally{f.close()}
 for(const options of [{revokeOnSecondGrant:true},{moveOnSecondGrant:true}]){
  const r=start(options);
  try{
   const token=await r.candidate.arm(owner,action.commitId);
   postOnly(r);r.save('grant',grant);
   assert.equal((await r.candidate.read(owner,token)).available,false);
   assert.ok(r.calls.grant>=2);
  }finally{r.close()}
 }
});
test('default-off makes no private SQLite evidence calls',async()=>{
 const f=start({enabled:false});
 try{
  assert.equal(await f.candidate.arm(owner,action.commitId),null);
  assert.equal((await f.candidate.read(owner,{})).available,false);
  assert.deepEqual(f.calls,{act:0,post:0,head:0,grant:0});
 }finally{f.close()}
});
