import test from 'node:test';
import assert from 'node:assert/strict';
import {landedFixture,installReturnFixture} from './world63-national-duty-lifecycle-fixture.mjs';
import * as api from './world63-national-return-ledger.mjs';
test('requires exact prior guard',async()=>{
 await assert.rejects(api.returnLedgerDDL('changed guard'),/exact bakery guard/);
});
test('atomic original head for two authorized return journeys',{skip:!process.env.MINIFLARE_PACKAGE},async t=>{
 const homes=[46,47].map(n=>({homeId:'unit-'+n,district:'YD-BC-01-D01',proofId:'residence-'+n}));
 const base=await landedFixture(t,{homes});
 await installReturnFixture(base);
 const {db,env,get,run,readScopes,advance}=base;
 for(const s of base.scopes)assert.ok(await get('SELECT * FROM npc_return_eligible WHERE reservation_id=?',s.reservationId));

 const head=s=>get("SELECT * FROM world63_formal_motion_heads WHERE subject_kind='generated-npc' AND subject_key=?",String(s.ordinal));
 const before=await Promise.all(base.scopes.map(head));
 const residences=base.scopes.map((q,i)=>({...homes[i],verified:true,principalKey:q.principalKey,
  memberRevision:q.memberRevision,doorId:'door-'+q.ordinal,door:[before[i].x+30,before[i].y],inside:[20,4],floor:2}));
 let allowed=true,ms=base.scopes[0].worldMs;
 const opts={env,isolated:true,verifyStep:async(q,s)=>allowed&&s.grantId==='permit-'+q.ordinal};
 const ledger=api.createReturnLedger(opts,api.returnLedgerAuthority);
 const current=async()=>{
  await advance(ms+=1000);
  const scopes=await readScopes();
  return Promise.all(scopes.map(async(q,i)=>{
   const scope={...q,residence:residences[i]};
   const journey=await ledger.readJourney(scope);
   assert.ok(journey,'live journey '+i);
   return {...scope,journey};
  }));
 };
 let [a,b]=await current();
 const step=(q,n,phase,point,floor=0,realMs=12000+n*1000)=>({
  phase,receiptId:'home-'+q.ordinal+'-'+n,worldMs:q.worldMs,realMs,position:point,
  from:q.journey.steps.at(-1)?.position??[q.landing.x,q.landing.y],
  floor,room:floor?'room-'+floor:'street',grantId:'permit-'+q.ordinal,grantDigest:'e'.repeat(64),
  surfaceReceipt:'surface-'+q.ordinal+'-'+n,topologyHash:q.journey.head.topology_hash
 });
 const door=q=>q.residence.door;
 const start=q=>step(q,1,'street',[q.journey.head.x,q.journey.head.y]);
 const denied=async(q,s)=>assert.equal((await ledger.commit(q,s)).ok,false);
 const ok=async(q,s)=>{
  const result=await ledger.commit(q,s);
  assert.ok(result.ok,JSON.stringify({s,result}));
 };
 assert.equal(await api.createReturnLedger(opts).readJourney(a),null);
 assert.equal(await ledger.readJourney({...a,residence:b.residence}),null);
 allowed=false;await denied(a,start(a));allowed=true;
 await denied(a,start(b));
 await denied(a,step(a,1,'street',door(a)));
 await denied(a,step(a,1,'door',door(a)));
 assert.deepEqual(await head(a),before[0]);
 assert.equal((await get('SELECT count(*) n FROM npc_return_approvals')).n,0);
 await ok(a,start(a));
 assert.equal((await ledger.commit(a,start(a))).replayed,true);
 await ok(b,start(b));
 [a,b]=await current();
 const [x,y]=a.journey.steps[0].position;
 await denied(a,step(a,2,'street',[x+33,y]));
 await denied(a,step(a,2,'street',[x+1,y+1]));
 await denied(a,step(a,2,'street',[x+10,y],0,16001));
 await denied(a,step(a,2,'door',[x+10,y]));
 await ok(a,step(a,2,'street',[x,y],0,16001));
 await ok(b,step(b,2,'door',door(b)));
 [a,b]=await current();
 await ok(a,step(a,3,'street',[x+15,y],0,17001));
 await denied(b,step(b,3,'inside',b.residence.inside,2));
 await ok(b,step(b,3,'lobby',[1,1],1));
 const lobby=await head(b);
 [a,b]=await current();
 await ok(a,step(a,4,'door',door(a),0,18001));
 await denied(b,step(b,4,'floor',[4,1],3));
 await ok(b,step(b,4,'floor',[4,1],2));
 [a,b]=await current();
 await denied(b,step(b,5,'inside',[1,2],2));
 await ok(b,step(b,5,'inside',b.residence.inside,2));
 assert.deepEqual(await head(b),lobby);
 assert.deepEqual([lobby.x,lobby.y],door(b));
 assert.equal((await ledger.readJourney(b)).steps.at(-1).phase,'inside');
 assert.equal((await get("SELECT kind FROM world63_formal_motion_receipts WHERE request_id=?",lobby.last_request)).kind,'hold');
 assert.equal((await get("SELECT count(*) n FROM npc_return_steps")).n,9);
 await assert.rejects(run('DELETE FROM npc_return_steps'));
 await assert.rejects(run('UPDATE npc_return_approvals SET step=1'));
 await assert.rejects(run('INSERT OR REPLACE INTO npc_return_steps(receipt,reservation,step,body,destination,version,previous,seq,payload) SELECT * FROM npc_return_approvals'));
});
