import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFile} from 'node:fs/promises';
import {createPreboardBusIntentOwner} from './intent-owner.mjs';
const db=new DatabaseSync(':memory:');
db.exec(await readFile(new URL('./intent-schema.sql',import.meta.url),'utf8'));
// TEST FIXTURE ONLY. A production fence must use the actual official owner,
// not create this table or grant the following synthetic actors anything.
db.exec(`CREATE TABLE authority(uid TEXT PRIMARY KEY,cid TEXT,generation INTEGER,epoch TEXT,scope TEXT,authority_revision INTEGER,elapsed_ms INTEGER,position_revision INTEGER,position_proof TEXT,x REAL,y REAL,available INTEGER);
CREATE TABLE money_sentinel(value INTEGER);INSERT INTO money_sentinel VALUES(1234);
CREATE TABLE ride_sentinel(value INTEGER);INSERT INTO ride_sentinel VALUES(0);`);
const scope='a'.repeat(64),scope2='b'.repeat(64),scope3='c'.repeat(64);
const put=db.prepare('INSERT INTO authority VALUES(?,?,?,?,?,?,?,?,?,?,?,1)');
put.run('actor-a','cid-a',7,'world-epoch-1',scope,10,1000,11,'proof1',20,40);
put.run('actor-b','cid-b',3,'world-epoch-1',scope2,5,1000,5,'proof-b',20,40);
const roleKey=ctx=>[ctx.uid,ctx.cid,ctx.generation,ctx.epoch,ctx.scope];
const authArgs=ctx=>[...roleKey(ctx),ctx.authorityRevision,ctx.elapsedMs,ctx.position.revision,ctx.position.proof];
const fence='EXISTS(SELECT 1 FROM authority WHERE uid=? AND cid=? AND generation=? AND epoch=? AND scope=? AND authority_revision=? AND elapsed_ms=? AND position_revision=? AND position_proof=? AND available=1)';
const exact='owner_uid=? AND owner_cid=? AND generation=? AND epoch=? AND scope=?';
const columns=['owner_uid','owner_cid','generation','epoch','scope','revision','state','route_json','route_proof','saved_elapsed','expires_elapsed','saved_wall','expires_wall','position_revision','position_proof'];
const snapshot=r=>r?{uid:r.owner_uid,cid:r.owner_cid,generation:r.generation,epoch:r.epoch,scope:r.scope,revision:r.revision,state:r.state,route:JSON.parse(r.route_json),routeProof:r.route_proof,savedElapsed:r.saved_elapsed,expiresElapsed:r.expires_elapsed,savedWall:r.saved_wall,expiresWall:r.expires_wall,positionRevision:r.position_revision,positionProof:r.position_proof}:null;
const store={
 read:async ctx=>{
  if(!db.prepare('SELECT '+fence+' AS ok').get(...authArgs(ctx)).ok)throw Error('fence lost');
  return snapshot(db.prepare('SELECT * FROM preboard_bus_intent WHERE '+exact).get(...roleKey(ctx)));
 },
 cas:async(ctx,expected,next)=>{
  const values=[next.uid,next.cid,next.generation,next.epoch,next.scope,next.revision,next.state,JSON.stringify(next.route),next.routeProof,next.savedElapsed,next.expiresElapsed,next.savedWall,next.expiresWall,next.positionRevision,next.positionProof];
  const query='INSERT INTO preboard_bus_intent('+columns.join(',')+') SELECT '+columns.map(()=>'?').join(',')+
    ' WHERE '+fence+' AND ((?=0 AND NOT EXISTS(SELECT 1 FROM preboard_bus_intent WHERE '+exact+')) OR EXISTS(SELECT 1 FROM preboard_bus_intent WHERE '+exact+' AND revision=?))'+
    ' ON CONFLICT(owner_uid,owner_cid,generation,epoch,scope) DO UPDATE SET '+columns.slice(5).map(col=>col+'=excluded.'+col).join(',')+' WHERE preboard_bus_intent.revision=?';
  return db.prepare(query).run(...values,...authArgs(ctx),expected,...roleKey(ctx),...roleKey(ctx),expected,expected).changes===1;
 }
};
let wall=10000,calendar='1999-01-01',unreachable=false,invalidProof=false,mutateAfterProof=false,sessionChanged=false,changeSessionAfterProof=false;
let readCount=0;
const readContext=async(_env,uid)=>{
 const r=db.prepare('SELECT * FROM authority WHERE uid=?').get(uid);
 if(!r||!r.available)return null;
 readCount++;
 return{source:'official-self-travel-context-v1',uid,cid:r.cid,generation:r.generation,epoch:r.epoch,scope:r.scope,
  authorityRevision:r.authority_revision,elapsedMs:r.elapsed_ms,displayCalendar:calendar,
  admitted:true,paused:false,live:true,onFoot:true,rideActive:false,
  position:{source:'official-own-footing-proof-v1',proof:r.position_proof,revision:r.position_revision,x:r.x,y:r.y}};
};
const route={itinerary:'approved-remaining-plan-1',route:'test-route',from:'curb-a',to:'curb-b',destination:'dest-1',revision:'map-rev-3'};
const sessions={'profile-1':'actor-a','profile-2':'actor-a','foreign-profile':'actor-b'};
const owner=createPreboardBusIntentOwner({
 authorize:async req=>sessionChanged?null:sessions[req.headers.get('X-Test-Session')],
 readContext,store,wallNow:()=>wall,
 verifyRoute:async(_env,ctx,asked)=>{
  if(unreachable||JSON.stringify(asked)!==JSON.stringify(route))return null;
  if(changeSessionAfterProof){changeSessionAfterProof=false;sessionChanged=true}
  if(mutateAfterProof){mutateAfterProof=false;db.prepare('UPDATE authority SET position_revision=position_revision+1 WHERE uid=?').run(ctx.uid)}
  return{approved:true,source:'official-bus-route-proof-v1',scope:ctx.scope,authorityRevision:ctx.authorityRevision,
   positionRevision:ctx.position.revision,positionProof:invalidProof?'fake':ctx.position.proof,proof:'canonical-test-reachability',route};
 }
});
const call=async(profile,body,origin='https://isolated.invalid')=>owner(new Request('https://isolated.invalid/preboard',{method:body===undefined?'GET':'POST',
 headers:{'X-Test-Session':profile,'Origin':origin,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})}),{});
const save=(p,r=route,expectedRevision=0)=>call(p,{action:'save',expectedRevision,route:r});
const claim=(p,expectedRevision)=>call(p,{action:'claim',expectedRevision});
const rows=()=>db.prepare('SELECT COUNT(*) n FROM preboard_bus_intent').get().n;
let n=0,r;
r=await save('profile-1');assert.equal(r.status,200);assert.equal(r.body.intent.revision,1);assert.equal(rows(),1);n++;
r=await call('profile-2');assert.equal(r.status,200);assert.deepEqual(r.body.intent.route,route);assert.equal(r.body.intent.revision,1);assert(!('positionProof'in r.body.intent)&&!('uid'in r.body.intent)&&!('scope'in r.body.intent));n++;
assert.deepEqual((await call('foreign-profile')).body,{intent:null});assert.equal((await claim('foreign-profile',1)).status,409);n++;
assert.equal((await call('profile-1',{action:'save',expectedRevision:1,route,uid:'actor-b'})).status,400);
assert.equal((await call('profile-1',{action:'claim',expectedRevision:1,seat:'fake',fare:0})).status,400);assert.equal(rows(),1);n++;
assert.equal((await call('profile-1',{action:'claim',expectedRevision:1},'https://other.invalid')).status,403);n++;
assert.equal((await call('bad-profile')).status,401);n++;
// Verified movement before reopening: no old coordinates applied; new
// authoritative footing must independently verify the same route.
db.prepare('UPDATE authority SET position_revision=12,position_proof=?,x=25,y=50 WHERE uid=?').run('proof2','actor-a');
r=await call('profile-2');assert.equal(r.body.intent.revision,1);n++;
unreachable=true;assert.equal((await call('profile-2')).body.intent,null);assert.equal((await claim('profile-2',1)).status,409);unreachable=false;n++;
invalidProof=true;assert.equal((await claim('profile-2',1)).status,409);invalidProof=false;n++;
const concurrent=await Promise.all([claim('profile-1',1),claim('profile-2',1)]);assert.equal(concurrent.filter(x=>x.status===200).length,1);
const won=concurrent.find(x=>x.status===200).body;assert.equal(won.resumeOnly,true);assert.equal(won.intent.state,'claimed');
assert(!('fare'in won.intent)&&!('receipt'in won.intent)&&!('seat'in won.intent));assert.equal((await claim('profile-2',1)).status,409);n++;
assert.deepEqual((await call('profile-2')).body,{intent:null,revision:2});n++;
// New legitimate explicitly accepted route after previous claim.
assert.equal((await save('profile-2',route,2)).body.intent.revision,3);n++;
mutateAfterProof=true;assert.equal((await claim('profile-2',3)).body.error,'authority-or-revision-conflict');
assert.equal((await call('profile-2')).body.intent.revision,3);n++;
assert.equal((await save('profile-1',{...route,revision:'old-map'},3)).body.error,'route-proof-unavailable');n++;
changeSessionAfterProof=true;assert.equal((await claim('profile-2',3)).body.error,'session-changed');sessionChanged=false;
assert.equal((await call('profile-2')).body.intent.revision,3);n++;
changeSessionAfterProof=true;const refusedRead=await call('profile-2');assert.equal(refusedRead.body.error,'read-context-changed');assert(!('intent'in refusedRead.body));sessionChanged=false;n++;
// Clock duration, not displayed date. Rollback of elapsed cursor is denied.
db.prepare('UPDATE authority SET elapsed_ms=999 WHERE uid=?').run('actor-a');assert.equal((await call('profile-2')).body.intent,null);
calendar='2009-01-01';db.prepare('UPDATE authority SET elapsed_ms=2000 WHERE uid=?').run('actor-a');assert.equal((await call('profile-2')).body.intent.revision,3);n++;
wall=10000+30*60*1000+1;assert.equal((await claim('profile-2',3)).body.error,'no-current-intent');wall=10000;n++;
db.prepare('UPDATE authority SET elapsed_ms=1000+4*60*60*1000+1 WHERE uid=?').run('actor-a');assert.equal((await claim('profile-2',3)).body.error,'no-current-intent');n++;
// Role generation changes: old intent private and inaccessible; old revision
// can't claim. New approved role owns an independent row.
db.prepare('UPDATE authority SET generation=8,scope=?,elapsed_ms=2000 WHERE uid=?').run(scope3,'actor-a');
assert.equal((await call('profile-2')).body.intent,null);assert.equal((await claim('profile-2',3)).status,409);
assert.equal((await save('profile-2')).body.intent.revision,1);assert.equal(rows(),2);n++;
db.prepare('UPDATE authority SET epoch=? WHERE uid=?').run('world-epoch-2','actor-a');
assert.equal((await call('profile-2')).body.intent,null);assert.equal((await claim('profile-2',1)).status,409);n++;
r=await save('profile-2');assert.equal(r.status,200);r=await call('profile-2',{action:'cancel',expectedRevision:1});assert.equal(r.body.intent.state,'cancelled');assert.equal((await claim('profile-2',2)).status,409);n++;
db.prepare('UPDATE authority SET available=0 WHERE uid=?').run('actor-a');assert.equal((await call('profile-1')).body.error,'current-owner-footing-unavailable');n++;
assert.equal(db.prepare('SELECT value FROM money_sentinel').get().value,1234);assert.equal(db.prepare('SELECT value FROM ride_sentinel').get().value,0);n++;
assert.equal(n,24);console.log('PASS',n,'Native SQLite, synthetic authority fixture; no production or real fare/seat interaction');
