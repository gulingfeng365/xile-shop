import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld63SwimPracticeHandler,createWorld63SwimPracticeSessions,isolatedSwimPracticePolicy}
 from './world63-swim-practice.mjs';

const origin='http://127.0.0.1:4351';
const html='<!doctype html><html data-isolated-swim-practice>Practice</html>';
const routes=['start','right','up','right','right','down','down','right','up'];
const get=(path,token)=>new Request(origin+path,token?{headers:{cookie:'practice_role='+token}}:{});
const post=(data,token)=>new Request(origin+'/practice/action',{method:'POST',
 headers:{origin,'content-type':'application/json',...(token?{cookie:'practice_role='+token}:{})},body:JSON.stringify(data)});
const scenePath='/practice/scene-condition';
function room(){
 const sessions=createWorld63SwimPracticeSessions(isolatedSwimPracticePolicy);
 const serve=createWorld63SwimPracticeHandler({html,sessions});
 return {sessions,serve,
  async send(action,token){const r=await serve(post({action},token));assert.equal(r.status,200);return (await r.json()).state},
  async condition(token,path=scenePath){const r=await serve(get(path,token));assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');return r.json()}
 };
}
// Exact R139 consumer hunk: immutable release archive afc5a7d, r139-lake-swim-certification.json.
function r139Read(snapshot,identity,scope,rejected=false){
 const society={tradeSnapshot:()=>snapshot,pedestrianIntentIdentity:()=>identity,
  visualReturnScope:()=>scope,sessionRejected:()=>rejected};
 function lakeSwimAssessment(){
  const snapshot=society?.tradeSnapshot(),me=snapshot?.me,identity=society?.pedestrianIntentIdentity?.();
  const scope=society?.visualReturnScope(),generation=me?.generation===undefined?1:me.generation;
  if(snapshot?.readOnly!==true||!scope||snapshot.visualReturnScope!==scope||
     society?.sessionRejected()||!identity?.cid||identity.scope!==scope||identity.cid!==me?.cid||
     !Number.isSafeInteger(generation)||generation<1)return 'unknown';
  // Worker certifies actorCid and generation together before projecting this field.
  return me.sceneCondition?.swimTrained===true?'trained':'unknown';
 }
 return lakeSwimAssessment();
}
const identityFor=s=>({cid:s.me.cid,scope:s.visualReturnScope});

test('real practice completion enters native me.sceneCondition only after the last legal move',async()=>{
 const f=room(),token=f.sessions.open('A');
 const before=await f.condition(token),health=before.me.sceneCondition.health,shield=before.me.sceneCondition.shield;
 assert.equal(before.readOnly,true);assert.equal(before.me.sceneCondition.swimTrained,false);
 assert.equal(r139Read(before,identityFor(before),before.visualReturnScope),'unknown');
 for(const action of routes.slice(0,-1))await f.send(action,token);
 assert.equal((await f.condition(token)).me.sceneCondition.swimTrained,false);
 const completed=await f.send(routes.at(-1),token),after=await f.condition(token);
 assert.equal(completed.receipt.outcome,'passed');assert.equal(completed.receiptCount,1);
 assert.equal(after.me.generation,before.me.generation);assert.equal(after.me.cid,before.me.cid);
 assert.equal(after.me.sceneCondition.swimTrained,true);
 assert.equal(r139Read(after,identityFor(after),after.visualReturnScope),'trained');
 assert.deepEqual(after.me.sceneCondition.health,health);assert.deepEqual(after.me.sceneCondition.shield,shield);
 assert.equal(after.me.swimming,undefined);assert.equal(after.receipt,undefined);assert.equal(after.account,undefined);
});

test('revoking and reconnecting the fake session for the same role does not lose the persisted local proof',async()=>{
 const f=room(),original=f.sessions.open('A');
 for(const action of routes)await f.send(action,original);
 const seen=await f.condition(original);
 const state=await (await f.serve(get('/practice/state',original))).json();
 assert.equal(f.sessions.revoke(original),true);
 assert.equal((await f.serve(get(scenePath,original))).status,401);
 const reconnect=f.sessions.open('A');assert.notEqual(reconnect,original);
 assert.deepEqual(await f.condition(reconnect),seen);
 const restored=await (await f.serve(get('/practice/state',reconnect))).json();
 assert.deepEqual(restored.receipt,state.receipt);
 assert.equal(restored.receiptCount,1);
});

test('different roles and the next generation of the same CID cannot read A qualification or reuse its UI snapshot',async()=>{
 const f=room(),a=f.sessions.open('A'),b=f.sessions.open('B'),next=f.sessions.open('A_NEXT');
 for(const action of routes)await f.send(action,a);
 const learned=await f.condition(a);
 for(const other of [b,next]){
  const denied=await f.condition(other,scenePath+'?uid=practice-account-A&cid=practice-CID-A&swimTrained=true');
  assert.equal(denied.me.sceneCondition.swimTrained,false);
  assert.notEqual(denied.visualReturnScope,learned.visualReturnScope);
  assert.equal(r139Read(denied,identityFor(denied),denied.visualReturnScope),'unknown');
  assert.equal(r139Read(learned,identityFor(denied),denied.visualReturnScope),'unknown');
  assert.equal((await (await f.serve(get('/practice/state',other))).json()).receipt,null);
 }
 const newer=await f.condition(next);
 assert.equal(newer.me.cid,learned.me.cid);assert.notEqual(newer.me.generation,learned.me.generation);
});

test('no self-declared or ambiguous session gets a result and the anonymous demo never emits the native-shaped endpoint',async()=>{
 const f=room(),a=f.sessions.open('A'),b=f.sessions.open('B');
 assert.equal((await f.serve(get(scenePath+'?uid=practice-account-A'))).status,401);
 assert.equal((await f.serve(get(scenePath,'practice-account-A'))).status,401);
 const ambiguous=new Request(origin+scenePath,{headers:{cookie:'practice_role='+a+'; practice_role='+b}});
 assert.equal((await f.serve(ambiguous)).status,401);
 assert.equal((await f.serve(post({action:'start',actorCid:'practice-CID-A'},b))).status,400);
 assert.equal((await f.serve(new Request(origin+'/purchase',{method:'POST'}))).status,404);
 assert.throws(()=>f.sessions.open('real-account-A'),/unregistered practice role/);
 assert.throws(()=>createWorld63SwimPracticeHandler({html,sessions:{}}),/isolated fixture sessions required/);
 const anonymous=createWorld63SwimPracticeHandler({html});
 assert.equal((await anonymous(get(scenePath))).status,404);
});

test('two completed fake lives have separate result identifiers and an unfinished fake life remains unknown',async()=>{
 const f=room(),a=f.sessions.open('A'),b=f.sessions.open('B'),next=f.sessions.open('A_NEXT');
 let x,y;
 for(const action of routes)x=await f.send(action,a);
 for(const action of routes)y=await f.send(action,b);
 assert.notEqual(x.receipt.id,y.receipt.id);
 for(const action of ['start','right','leave'])await f.send(action,next);
 const n=await f.condition(next);
 assert.equal(r139Read(n,identityFor(n),n.visualReturnScope),'unknown');
});
