import test from 'node:test';
import assert from 'node:assert/strict';
import {openHouseholdDemand} from './world63-household-demand-owner.mjs';
import {approvedHouseholdOwner} from './world63-household-demand-family.mjs';
import {existingWorld63} from './world63-boundary.mjs';
import {householdTrial,demandRequest} from './world63-household-demand-fixture.mjs';
import {householdExperiencePath,protectedHouseholdExperience} from './world63-household-demand-experience.mjs';
import {householdExperienceClient} from './world63-household-demand-client.mjs';

const origin='https://household.invalid',allowedUid='synthetic-approved';
const mode={'X-Xile-Map-Mode':'national-63'},site={origin,'sec-fetch-site':'same-origin'};
const url=origin+householdExperiencePath;
const read=(headers={},path=url)=>new Request(path,{headers:{...mode,...site,...headers}});
const write=(r,headers={})=>new Request(url,{method:'POST',body:typeof r==='string'?r:JSON.stringify(r),
 headers:{...mode,...site,'Content-Type':'application/json',...headers}});
const options=t=>({enabled:true,origin,allowedUid,authorize:async()=>allowedUid,trial:openHouseholdDemand(t,approvedHouseholdOwner)});

test('isolated owner, approved identity, national map and exact same origin are all required',async ctx=>{
 const t=await householdTrial({employed:false});ctx.after(t.close);
 const bound=options(t),gateway=protectedHouseholdExperience(bound);
 const initial=await t.read();
 for(const deny of [{enabled:false},{trial:{...bound.trial}},{allowedUid:''},{authorize:null},
  {authorize:async()=>t.actor},{authorize:async()=>{throw Error('provider unavailable')}}]){
  assert.equal((await protectedHouseholdExperience({...bound,...deny})(read())).status,404);
 }
 assert.equal((await protectedHouseholdExperience()(read())).status,404);
 for(const req of [read({},url+'?role=admin'),read({},url+'/other'),read({'X-Xile-Map-Mode':'legacy'}),
  read({},url.replace('household','other'))])assert.equal((await gateway(req)).status,404);
 for(const req of [read({'sec-fetch-site':'same-site'}),read({origin:'https://other.invalid'}),
  write({},{origin:''}),write({},{'content-type':'text/plain'})])assert.equal((await gateway(req)).status,403);
 assert.equal((await gateway(new Request(url,{method:'DELETE',headers:mode}))).status,405);
 const response=await gateway(read());assert.equal(response.status,200);
 assert.equal(response.headers.get('cache-control'),'private, no-store');
 const frame=await response.json(),json=JSON.stringify(frame);
 assert.equal(frame.housing.people,4);assert.equal(frame.formal,false);
 for(const field of ['roles','actor','cid','consent','deposit','proof','members','session','epoch'])assert.ok(!(field in frame));
 for(const m of t.h.members)assert.ok(!json.includes(m.actor)&&!json.includes(m.cid));
 const r=demandRequest(frame,'depart','abcdefghijklmnop');
 for(const payload of ['{}','{','x'.repeat(1025),'外'.repeat(400),{...r,requestId:'short'},
  {...r,operation:'pay'},{...r,price:0},{...r,actor:t.actor},{...r,x:0,y:0},{...r,worldMs:0}]){
  assert.equal((await gateway(write(payload))).status,400);
 }
 assert.equal((await gateway(write(r,{'content-length':'1025'}))).status,400);
 const stale=await gateway(write({...r,expectedVersion:r.expectedVersion+1}));
 assert.equal(stale.status,409);assert.equal((await stale.json()).code,'stale-world');
 t.env[existingWorld63]=true;
 assert.equal((await gateway(write(r))).status,404);assert.equal((await gateway(read())).status,404);
 assert.equal((await t.read()).version,initial.version);
});

test('touch client loses the response after commit, blocks competing input and replays exactly once',async ctx=>{
 const t=await householdTrial({employed:false});ctx.after(t.close);t.elapse(14*3600000);
 const gateway=protectedHouseholdExperience(options(t)),posted=[];
 const client=householdExperienceClient({send:async(path,init)=>{
  assert.equal(path,householdExperiencePath);assert.equal(init.cache,'no-store');assert.equal(init.credentials,'same-origin');
  const response=await gateway(new Request(origin+path,{...init,headers:{...site,...init.headers}}));
  if(init.method==='POST'){
   posted.push(JSON.parse(init.body));assert.equal(response.status,200);
   const ack=await response.clone().json();assert.equal(ack.replayed,posted.length===2);
   if(posted.length===1)throw Error('response-lost');
  }
  return response;
 }});
 await assert.rejects(client.act('rest'),/read-first/);
 const before=await client.view(),version=before.version;
 before.version=12345;
 const first=client.act('rest');
 await assert.rejects(client.act('rest'),/pending-request/);await assert.rejects(first,/response-lost/);
 await assert.rejects(client.act('depart'),/unconfirmed-receipt/);
 const updated=await client.view();assert.equal(updated.rested,true);assert.equal(client.pendingOperation(),'rest');
 const final=await client.act('rest');assert.deepEqual(final,updated);assert.equal(client.pendingOperation(),null);
 assert.equal(final.version,version+1);assert.deepEqual(posted[0],posted[1]);assert.equal(posted.length,2);
 const rows=t.env.db.prepare('SELECT delta FROM society_receipts WHERE request_id=?').all(posted[0].requestId);
 assert.equal(rows.length,1);assert.equal(rows[0].delta,0);
});

test('default same-origin client retains the native global fetch receiver',async()=>{
 const old=globalThis.fetch;
 globalThis.fetch=function(path,init){
  assert.equal(this,globalThis);
  assert.equal(path,householdExperiencePath);
  assert.equal(init.method,'GET');
  return Promise.resolve(Response.json({ok:true,formal:false,scope:'isolated-world63-household-demand-v1',version:1}));
 };
 try{
  const x=await householdExperienceClient().view();
  assert.equal(x.version,1);
 }finally{globalThis.fetch=old}
});
