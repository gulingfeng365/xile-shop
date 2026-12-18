import assert from 'node:assert/strict';
import {test} from 'node:test';
import {create,act} from './model.mjs';
import {hash} from './worker.mjs';
import {guest,sandbox} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
import {currentWorld63PoliceCaller,bindFreshWorld63PoliceCallerReceipt,
 projectWorld63OwnPoliceCallerReceipt,replayWorld63OwnPoliceCallerReceipt} from './world63-owned-game-call-receipt-candidate.mjs';

const base=1700000000000,location='https://xile-game-receipt.invalid',route='/api/world/world63/society';
const request='fixture-game-only-call-001',cid='fixture-ordinary-registered-game-character';
const command=Object.freeze({type:'legal',op:'call',kind:'help',request});
const sameReceipt={at:base,reason:'请求协助',status:'awaiting-review',locationAttached:false};

// Fixtures are distinct SQLite memory databases; cloned identity means a
// synthetic test UID, not a shell user, site account, credential, or upload.
async function freshSession(db,uid){
 const token=crypto.randomUUID();
 db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(await hash(token),uid);
 return {id:uid,token}
}
async function fixture({originAt=base-60_000,which=1,copiedUid,olderCall,currentCid=cid}={}){
 const env=sandbox(),app=world63OwnerEntry({}),clock={worldMs:base,motionMs:500,
  rate:1.5,paused:false,revision:9,protocol:'world63-dual-phase-v1'};
 try{
  Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
   WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
  const {db,XILE_DB}=env;let a;
  if(copiedUid){
   db.prepare("INSERT INTO users VALUES(?,?,'','',0,'')").run(copiedUid,copiedUid);
   db.prepare("INSERT INTO bank_accounts VALUES(?,?,?,0,'')").run(copiedUid,2000,copiedUid);
   a=await freshSession(db,copiedUid);
  }else a=await guest(db);
  const b=await guest(db),s=create(base);
  for(const u of [a,b])act(s,u.id,{type:'stride',run:false});
  Object.assign(s.people[a.id],{generation:3,...(currentCid?{cid:currentCid}:{}),...(olderCall?{policeCall:structuredClone(olderCall)}:{})});
  Object.assign(s.people[b.id],{cid:'fixture-other-ordinary-character',generation:3});
  assert.equal((await readState(XILE_DB)).version,0);
  if(which===2)await XILE_DB.batch(writeState(XILE_DB,s,1));
  const id='national-initial-world.formal.v'+which;
  const seed=XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('',id,'initial-national-world',0,which,originAt);
  await XILE_DB.batch([seed,...writeState(XILE_DB,s,which,(await readState(XILE_DB)).previous)]);
  async function send(u=a,{body,feed=false}={}){
   const headers={Origin:location,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'};
   if(u)headers.Cookie='__Host-xile_session='+u.token;
   const response=await app.fetch(new Request(location+route+(feed?'?feed=police':''),{
    headers,...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env);
   return {status:response.status,body:await response.json()};
  }
  const read=async()=>({...await readState(XILE_DB),epoch:await readWorld63Epoch(XILE_DB)});
  const count=()=>db.prepare('SELECT count(*) AS n FROM society_receipts WHERE actor=?').get(a.id).n;
  const ledger=()=>db.prepare('SELECT * FROM society_receipts WHERE actor=? AND request_id=?').get(a.id,request);
  const fakeRole=async change=>{
   // Change only a fictional role in the disconnected fixture to simulate a
   // fresh authoritative row. This is not a live migration or an API path.
   const {state,version,previous}=await read();change(state.people[a.id]);
   await XILE_DB.batch(writeState(XILE_DB,state,version+1,previous));
  };
  return {db,a,b,send,read,ledger,count,fakeRole};
 }catch(e){env.db.close();throw e}
}
const scope=(head,uid)=>currentWorld63PoliceCaller(head.state,uid,head.epoch);

async function commit(f){
 const before=await f.read(),post=await f.send(f.a,{body:command}),after=await f.read();
 assert.equal(post.status,200);
 assert.equal(post.body.replay,false);
 assert.equal(post.body.me.policeCall,undefined,'ordinary overview remains redacted');
 const desk=await f.send(f.a,{feed:true});
 assert.deepEqual(desk.body.call,sameReceipt);
 const actual=f.ledger(),evidence=bindFreshWorld63PoliceCallerReceipt({uid:f.a.id,before,after,committed:actual,desk:desk.body});
 assert.ok(evidence);
 return {before,after,desk:desk.body,actual,evidence};
}

test('same authorized fictional citizen and life reopens and replays the exact accepted receipt without another write',async()=>{
 const f=await fixture();
 try{
  const result=await commit(f),session=await freshSession(f.db,f.a.id);
  const active=scope(result.after,f.a.id);
  const read=await f.send(session,{feed:true});
  assert.equal(read.status,200);
  assert.deepEqual(projectWorld63OwnPoliceCallerReceipt(read.body,active,result.evidence),read.body);
  const replay=await f.send(session,{body:command});assert.equal(replay.status,200);assert.equal(replay.body.replay,true);
  assert.deepEqual(replayWorld63OwnPoliceCallerReceipt(active,result.evidence,request),sameReceipt);
  assert.equal(replayWorld63OwnPoliceCallerReceipt(active,result.evidence,'another-fixture-request'),null);
  assert.equal((await f.read()).version,result.after.version);
  assert.equal(f.count(),1);
  assert.ok(!Object.hasOwn(read.body.call,'cid'));
  assert.deepEqual(Object.keys(read.body.call).sort(),['at','locationAttached','reason','status']);
  assert.equal(bindFreshWorld63PoliceCallerReceipt({uid:f.a.id,before:result.after,
   after:await f.read(),committed:result.actual,desk:read.body}),null,'a replay cannot mint a new proof');
  const separate=await f.send(f.b,{feed:true}),anonymous=await f.send(null,{feed:true});
  assert.equal(separate.status,200);assert.equal(separate.body.call,undefined);
  assert.equal(anonymous.status,401);
 }finally{f.db.close()}
});

test('the old same-account view still returns a carried receipt, but new CID or generation alone cannot render or replay it',async()=>{
 for(const change of [p=>{p.cid='fixture-second-character-same-account'},p=>{p.generation++}]){
  const f=await fixture();
  try{
   const result=await commit(f);
   await f.fakeRole(change);
   const current=await f.read(),active=scope(current,f.a.id),raw=await f.send(f.a,{feed:true});
   assert.ok(active);assert.equal(raw.status,200);
   assert.deepEqual(raw.body.call,sameReceipt,'observation of unchanged legacy caller projection (same login)');
   const safe=projectWorld63OwnPoliceCallerReceipt(raw.body,active,result.evidence);
   assert.equal(Object.hasOwn(safe,'call'),false);
   const {call,...unrelated}=raw.body;
   assert.deepEqual(safe,unrelated,'no changes to ordinary read gate or separate desk fields');
   assert.equal(replayWorld63OwnPoliceCallerReceipt(active,result.evidence,request),null);
   assert.deepEqual((await f.read()).state.people[f.a.id].policeCall,result.after.state.people[f.a.id].policeCall);
   assert.equal(f.count(),1);
  }finally{f.db.close()}
 }
});

test('same synthetic UID, CID and generation across new initialized worlds do not make an old report current',async()=>{
 const old=await fixture();
 try{
  const result=await commit(old),oldScope=scope(result.after,old.a.id);
  for(const [which,originAt] of [[1,base-20_000],[2,base-60_000]]){
   const next=await fixture({copiedUid:old.a.id,which,originAt,
    olderCall:result.after.state.people[old.a.id].policeCall});
   try{
    const nextHead=await next.read(),active=scope(nextHead,next.a.id);
    assert.equal(active.uid,oldScope.uid);assert.equal(active.cid,oldScope.cid);assert.equal(active.generation,oldScope.generation);
    assert.equal(active.epochId===oldScope.epochId,which===1);
    assert.equal(active.epochAt===oldScope.epochAt,which===2);
    const raw=await next.send(next.a,{feed:true});
    assert.equal(raw.status,200);assert.deepEqual(raw.body.call,sameReceipt);
    assert.equal(Object.hasOwn(projectWorld63OwnPoliceCallerReceipt(raw.body,active,result.evidence),'call'),false);
    assert.equal(replayWorld63OwnPoliceCallerReceipt(active,result.evidence,request),null);
    assert.equal(next.count(),0);
   }finally{next.db.close()}
  }
 }finally{old.db.close()}
});

test('existing unbound or mismatched data cannot become a receipt by being read, and ordinary app permissions remain unchanged',async()=>{
 const f=await fixture({currentCid:null});
 try{
  const before=await f.read(),sent=await f.send(f.a,{body:command}),after=await f.read(),raw=await f.send(f.a,{feed:true});
  assert.equal(sent.status,200);assert.deepEqual(raw.body.call,sameReceipt);
  assert.equal(scope(after,f.a.id),null);
  assert.equal(bindFreshWorld63PoliceCallerReceipt({uid:f.a.id,before,after,committed:f.ledger(),desk:raw.body}),null);
  assert.equal(Object.hasOwn(projectWorld63OwnPoliceCallerReceipt(raw.body,null,null),'call'),false);
  assert.equal(replayWorld63OwnPoliceCallerReceipt(null,null,request),null);
  assert.equal(f.count(),1,'candidate only suppresses an unverifiable caller receipt, no stored data changed');
 }finally{f.db.close()}
});
