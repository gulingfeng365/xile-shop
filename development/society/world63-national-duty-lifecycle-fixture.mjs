import {createNationalDutyLifecycle} from './world63-national-duty-lifecycle.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// Use only the schema, legal scene, appointment and signing setup of the
// original Workerd test. No edits to its source and no injected task, motion,
// current-shift attendance, completion, wage, counter presence or purchase records.
export async function fixture(t,config={}){
 const url=new URL('./world63-npc-bakery-commute-workerd.test.mjs',import.meta.url);
 const source=readFileSync(url,'utf8');
 function part(a,b){
  const i=source.indexOf(a),j=source.indexOf(b,i+1);
  assert.ok(i>=0&&j>i,'commute fixture changed at '+a);
  return source.slice(i,j);
 }
 const schema=part(' const{Miniflare}', ' const cid=await');
 // One synthetic historical off-duty event and one previous pay receipt,
 // using the existing typed account owner before adopting the completion
 // schema. No direct balance changes. All current work uses every guard.
 const legacy=`
 {
  const {cid,q,assignmentId,siteId}=actors[0];
  const old=JSON.parse((await get('SELECT current_json FROM society_pop_members WHERE ordinal=46')).current_json);
  old.attendance={assignmentId,siteId,duty:'off-duty',worldMs:now-1,proofReceipt:'legacy-checkout',revision:3};
  await run('INSERT INTO society_pop_events VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',epochId,epochAt,q.ordinal,cid,1,
    'legacy-attendance','legacy-checkout','attendance',31,now-1,2,3,'{}','2'.repeat(64),'3'.repeat(64),C(old),H(old));
  await run("UPDATE society_pop_members SET revision=3,current_json=?,state_hash=?,last_request='legacy-attendance' WHERE ordinal=46",C(old),H(old));
  await batch(freshPrincipalMealSchema());
  const p=await openFormalNpcPrincipal(db,q,E);
  assert.equal(p.deposit,0);
  const payout=await commitFormalNpcEconomicReceipt(db,{...q,kind:'npc-wage',requestId:'legacy-wage'},
   {verifyOwner:async()=>({verified:true,principalKey:p.principalKey,memberRevision:p.memberRevision,
    proofId:'legacy-shift',firmKey:'402',firmRevision:31,amount:20,completedWork:true,
    assignmentId,attendanceReceipt:'legacy-checkout',escrowReservedNotDebited:true})},E);
  assert.ok(payout.ok,JSON.stringify(payout));
 }
 `;
 const shared=part(' await batch(freshPrincipalMealSchema()', ' const space=workplaceSpace')
   .replace('await batch(freshPrincipalMealSchema());',legacy)
   .replace("'fixture-district'","resolveGeneratedPopulation(46,{epochId,epochAt}).baselineDistrict")
   .replace("46,46,'[[46,46]]'",config.withDependents?"46,49,'[[46,49]]'":"46,47,'[[46,47]]'");
 const appointment=part(' const cid=await',' await batch(freshPrincipalMealSchema()');
 const setup=part(' const space=workplaceSpace',' assert.equal((await reserveFormalNpcWage(db,q,{readApprovedBudget:async()=>{throw')+
   part(' let realMs=10000',' const world=()=>get');
 function actor(s,n){
  return n===46?s:s.replaceAll('46','47').replaceAll('402','414').replaceAll('403','415')
   .replaceAll('33','34').replaceAll('31','32')
   .replace(/synthetic-issuer|fixture-(assignment|post|member|proof|appoint)|actor-choice|appointment-proof|isolated-budget-owner-grant|synthetic-legal-initial-origin/g,k=>k+'-2');
 }
 const prelude=part('import {afterWorkOwner','test(\'actual Workerd')
   .replace(/from\s*'([.][^']+)'/g,(_,path)=>'from '+JSON.stringify(new URL(path,url).href))
   .replace('import.meta.url',JSON.stringify(url.href));
 const body=prelude+`export async function setupFixture(t,init){
 ${schema}
 const actors=[];
 ${[46,47].map(n=>`{
  const q={epochId,epochAt,ordinal:${n},choiceId:'fixture-choice-${n}'};
  ${actor(appointment,n)}
  actors.push({q,cid,assignmentId,siteId,employerId});
 }`).join('\n')}
 ${shared}
 const topologyOverride=await init({db,actors,get,run,map});
 ${[46,47].map((n,i)=>`{
  const person=actors[${i}],{q,cid,assignmentId,siteId,employerId}=person;
  ${actor(setup,n).replace('expiresAt:100000','expiresAt:7200000').replace("topology='9'.repeat(64)","topology=topologyOverride??'9'.repeat(64)").replace('assert.equal(principal.deposit,0)','assert.equal(principal.deposit,q.ordinal===46?20:0)')}
  actualRecord=record;
  Object.assign(person,{pin,record,scene,commute,workflow,publicKey:kp.publicKey,principal});
  assert.equal((await commute.begin(q)).initialPlacement,true);
  realMs+=1000;
  assert.equal((await commute.step(q)).arrived,true);
  assert.equal((await workflow.walk(q)).ok,true);
 }`).join('\n')}
 const advance=ms=>run("UPDATE society_world SET version=version+1,body=json_set(body,'$.now',CAST(? AS INTEGER))",ms);
 for(let i=1;i<30&&actors.some(a=>!a.arrived);i++){
  await advance(now+i*1000);
  for(const a of actors)if(!a.arrived){
   const move=await a.workflow.walk(a.q);
   assert.ok(move.ok,JSON.stringify(move));a.arrived=move.arrived;
  }
 }
 await advance(shiftStart);
 for(const a of actors){
  const on=await a.commute.attendance(a.q,'on-duty');
  assert.ok(on.ok,JSON.stringify(on));
 }
 return {db,run,get,map,actors,advance,shiftStart,shiftEnd};
 }`;
 const mod=await import('data:text/javascript;base64,'+Buffer.from(body).toString('base64'));
 return mod.setupFixture(t,async context=>{
  if(config.beforeWork)await config.beforeWork(context);
  for(const [i,home] of (config.homes??[]).entries())if(!home.skipEvent)await residence(context,context.actors[i],home);
  const topology=typeof config.topology==='function'?await config.topology(context):config.topology;
  if(topology!==undefined)assert.match(topology,/^[a-f0-9]{64}$/);
  return topology;
 });
}

import {readFormalPopMember,prepareFormalPopEventCommit,formalPopDurableAuthority as A} from './world63-pop-formal-durable.mjs';
async function residence({db,get},{q,cid},{homeId,district,proofId}){
 const m=await readFormalPopMember(db,q,A);
 const {worldVersion,worldMs}=await get("SELECT version worldVersion,json_extract(body,'$.now') worldMs FROM society_world");
 const {epochId,epochAt,ordinal}=q;
 const e=await prepareFormalPopEventCommit({epochId,epochAt,ordinal,cid,generation:1,requestId:proofId,proofId,
  type:'residence',data:{homeId,district},populationReference:m.populationReference,expectedRevision:m.overlayRevision,
  worldVersion,worldMs},m,A);
 assert.ok(e,'fixture residence event');
 const d=e.descriptor;
 await db.batch([db.prepare(`INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,
  expected_revision,world_version,payload_hash,authority_domain) VALUES(?,?,?,?,?,?,?,?,?,?,?)`).bind(epochId,epochAt,proofId,
   d.kind,ordinal,cid,1,d.expectedRevision,d.worldVersion,d.payloadHash,d.authorityDomain),
  db.prepare('INSERT INTO society_pop_events VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(...e.eventArgs)]);
}

export async function landedFixture(t,config={}){
 const base=await fixture(t,config);
 const {db,get,actors,advance,shiftStart,shiftEnd}=base;
 const [a,b]=actors,rows=actors.map(x=>x.q);
 let paused=false,realMs=11000,blocked=46;
 const env={SOCIETY:'sandbox',WORLD63_DUAL_PHASE:'isolated-v1',XILE_DB:db,
  WORLD_CLOCK:{async fetch(){
   const {worldMs}=await get("SELECT json_extract(body,'$.now') worldMs FROM society_world");
   return Response.json({worldMs,paused,revision:1,rate:paused?0:50,protocol:'world63-dual-phase-v1',motionMs:worldMs});
  }}};
 const readApprovedTrip=async q=>actors.find(x=>x.q.ordinal===q.ordinal)?.record;
 const readTrustedIssuer=async (id,purpose)=>({valid:true,purpose,publicKey:actors.find(x=>x.record.policy.issuerKeyId===id).publicKey});
 const grants=new Map();
 for(const person of actors){
  const {q,pin,cid,assignmentId,principal,record}=person;
  const budget=await get('SELECT owner_approval_id FROM world63_npc_wage_reservations WHERE reservation_id=?',q.reservationId);
  for(const op of ['produce','off-duty','complete','pay','after-work','daily-counter-meal','return']){
   const approvalId=q.ordinal+'-'+op;
   grants.set(approvalId,{...q,...pin,cid,generation:1,assignmentId,principalKey:principal.principalKey,
    budgetApprovalId:budget.owner_approval_id,approvalDigest:record.approvalDigest,op,approvalId,
    authorityVerified:true,issuedAt:9000,expiresAt:7199000});
  }
 }
 const readGrant=async x=>({...grants.get(x.ordinal+'-'+x.op),revoked:blocked===x.ordinal||blocked===x.op});
 const options={env,isolated:true,readApprovedTrip,readTrustedIssuer,readScene:a.scene,readGrant,now:()=>realMs};
 const owner=createNationalDutyLifecycle(options);
 const both=async op=>{
  const batch=await owner.advance(rows);
  assert.ok(batch.ok,JSON.stringify(batch));
  if(op)assert.deepEqual(batch.results.map(x=>x.op),[op,op]);
  return batch.results;
 };
 const count=async name=>(await get('SELECT count(*) n FROM '+name)).n;
 const failed=async (code,queries=[a.q],instance=owner)=>{
  const batch=await instance.advance(queries);
  assert.ok(batch.results.every(r=>!r.ok&&r.code===code),JSON.stringify(batch));
 };
 await advance(shiftStart+1000);
 paused=true;await failed('clock-unavailable',rows);paused=false;
 realMs=7200000;await failed('trip-expired');realMs=11000;
 await failed('reservation-or-duty-changed',[{...a.q,reservationId:b.q.reservationId}]);
 await failed('trip-changed',[a.q],createNationalDutyLifecycle({...options,readApprovedTrip:async()=>b.record}));
 assert.equal(await count('world63_formal_npc_retail_production_tasks'),0);
 const partial=await owner.advance([...rows,b.q]);
 assert.deepEqual(partial.results.map(x=>x.code||x.op),['grant-required','produce','duplicate-person'],JSON.stringify(partial));
 blocked=null;
 const revokedAfter=createNationalDutyLifecycle({...options,readGrant:async x=>{
  const grant=await readGrant(x);
  return {...grant,revoked:await count('world63_formal_npc_retail_production_tasks')===2};
 }});
 await failed('scope-changed-reread',[a.q],revokedAfter);
 const recovered=await both();
 assert.equal(recovered[0].waiting,true);
 assert.equal(recovered[1].waiting,true);
 assert.ok((await both()).every(r=>r.until===shiftEnd));
 assert.equal(await count('world63_formal_npc_retail_production_tasks'),2);
 await advance(shiftEnd);
 await both('off-duty');
 await both('complete');
 blocked='pay';await failed('grant-required',rows);blocked=null;
 await both('pay');
 await both('after-work');
 assert.equal(await count('world63_npc_work_completion'),2);
 assert.equal((await get("SELECT count(*) n FROM society_receipts WHERE command='npc-wage' AND request_id!='legacy-wage'")).n,2);
 blocked='daily-counter-meal';await failed('grant-required',rows);blocked=null;
 const exit=new Set(),visits=new Set();
 for(let i=1;i<=40&&exit.size<2;i++){
  await advance(shiftEnd+i*1000);
  const active=actors.filter(x=>!exit.has(x));
  const result=await owner.advance(active.map(x=>x.q));
  assert.ok(result.ok,JSON.stringify(result));
  for(const [index,r] of result.results.entries()){
   if(r.phase==='landing')exit.add(active[index]);
   if(r.phase==='counter'){visits.add(active[index]);
    if(active[index]===a)assert.equal(r.purchase?.delta,-18,JSON.stringify(r));
    else assert.equal(r.declined,'insufficient-funds')}
  }
 }
 assert.equal(exit.size,2);assert.equal(visits.size,2);
 await failed('return-owner-required',rows);
 assert.equal((await get("SELECT count(*) n FROM society_receipts WHERE command='npc-meal'")).n,1);


 const readScopes=async()=>{
  const scopes=[];
  const probe=createNationalDutyLifecycle({...options,home:{
   readResidence:async scope=>{scopes.push(scope);return null},
   readJourney:async()=>null,verifyJourney:async()=>false
  }});
  await failed('residence-unconfirmed',rows,probe);
  return scopes;
 };
 return {...base,env,options,rows,scopes:await readScopes(),readScopes,failed,setRealMs:ms=>{realMs=ms}};
}
// For isolated fixtures only. Never part of the owner or a migration runner.
export async function installReturnFixture({db,get}){
 const {returnLedgerDDL}=await import('./world63-national-return-ledger.mjs');
 const {sql}=await get("SELECT sql FROM sqlite_master WHERE type='trigger' AND name='world63_formal_motion_guard'");
 await db.batch((await returnLedgerDDL(sql)).map(s=>db.prepare(s)));
}
