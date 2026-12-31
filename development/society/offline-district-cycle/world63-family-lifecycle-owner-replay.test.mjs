import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createIsolatedSingleRenterReplay as openRenter,singleRenterReplayAuthority as renterOwner} from './world63-family-single-renter-replay.mjs';
import {prepareTypedNpcTenancy,typedNpcTenancyAuthority as T} from '../world63-typed-npc-tenancy-proof.mjs';
import {housingTenureSnapshotFromRows,housingTenureShardAuthority as R} from '../world63-housing-tenure-shard.mjs';
import {homeTerm} from '../home-market.mjs';
import catalogue from '../housing-supply/housing-supply-catalogue.json' with {type:'json'};
import {createIsolatedFamilyOwnerReplay as open,familyOwnerReplayAuthority as owner,
  isolatedFamilyLifecycle as legacy,familyLifecycleAuthority as original} from './world63-family-lifecycle.mjs';

const birth=Date.UTC(2026,11,27,16),start=birth;
const CID=n=>'npc-cid-'+n.toString(16).padStart(64,'0'), H=n=>n.toString(16).padStart(64,'0');
const [A,B,C,D]=[1,2,3,4].map(CID);
const epoch={epochId:'synthetic.owner.family',epochAt:1},world={...epoch,worldVersion:100,processedWorldMs:start};
const job={assignmentId:'oldjob',employerId:'shop',sector:3,roleKey:'clerk'};
const member=(cid,ordinal,year,household,homeId,district,occupation=null)=>({cid,ordinal,generation:1,
 sourceBirthMs:Date.UTC(year,11,27,16),household,homeId,district,occupation,attendance:occupation?
 {assignmentId:occupation.assignmentId,duty:'off-duty'}:null,lifeState:'active',retired:false,spouseCid:null,
 ownerAnchor:{revision:3,hash:H(ordinal)}});
const home=(household,homeId,district,tenure,beds,covered)=>({household,homeId,district,tenure,beds,covered});
function initial(){
 return {people:[member(A,1,1961,'west','flat-1','D1',job),member(B,2,1998,'west','flat-1','D1'),
 member(C,3,1980,'east','flat-2','D2'),member(D,4,2018,'east','flat-2','D2')],
 homes:[home('west','flat-1','D1','public-occupancy',2,[A,B]),home('east','flat-2','D2','public-occupancy',2,[C,D])]};
}
function seed(){
 const v=initial();
 return {...world,synthetic:true,formal:false,rosterVerified:true,retirementAge:65,
 members:v.people.map(p=>({...world,ordinal:p.ordinal,materialized:true,registeredCid:p.cid,
 registeredGeneration:p.generation,sourceKind:'generated-npc',overlayRevision:p.ownerAnchor.revision,
 stateHash:p.ownerAnchor.hash,sourceBirthMs:p.sourceBirthMs,retired:p.retired,spouseCid:p.spouseCid,
 current:{household:p.household,homeId:p.homeId,district:p.district,lifeState:p.lifeState,occupation:p.occupation,attendance:p.attendance}})),
 housingLinks:v.homes.map(h=>({...world,ok:true,contract:'initialized-household-existing-housing-link-v1',
 readOnly:true,writes:0,authorizesHousingRights:false,actorStatus:[],originDistrict:h.district,
 households:[{reference:h.household,actualHouseholdId:h.household,actualHouseholdVerified:true,
 basis:'canonical-current-registered-household',actualHouseholdOccupancyVerified:true,currentTenure:h.tenure,
 actualBeds:h.beds,memberCount:h.covered.length,actualLifeMembers:h.covered.length,actualHome:h.homeId,matchCandidate:null}]}))};
}
const id=cid=>({cid,generation:1});
function base(type,rev,who=[]){
 const eventId=type+'.'+rev,processedWorldMs=start+rev+1;
 return {...epoch,type,worldVersion:101+rev,processedWorldMs,expectedRevision:rev,eventId,
 sourceRef:'bundle:'+eventId,synthetic:true,formal:false,verified:true,
 consents:who.map(cid=>({...id(cid),eventId,worldMs:processedWorldMs,expectedRevision:rev,consented:true}))};
}
function grant(e,h){return {eventId:e.eventId,epochId:e.epochId,worldVersion:e.worldVersion,
 processedWorldMs:e.processedWorldMs,actualHouseholdOccupancyVerified:true,actualHouseholdId:h.household,
 members:h.covered.map(id),actualHome:h.homeId,district:h.district,actualBeds:h.beds,currentTenure:h.tenure};}
function receipts(e,pairs){return pairs.map(([kind,subject],i)=>({...scope(e),kind,subject,ref:'receipt:'+e.eventId+':'+i,verified:true,committed:true}));}
function scope(e){return {...epoch,eventId:e.eventId,worldVersion:e.worldVersion,worldMs:e.processedWorldMs};}
function transition(e,p,eventType,data,n,i){
 const r={...scope(e),eventType,data,cid:p.cid,ordinal:p.ordinal,generation:p.generation,
 requestId:'event:'+e.eventId+':'+i,proofId:'proof:'+e.eventId+':'+i,verified:true,committed:true,
 expectedRevision:p.ownerAnchor.revision,revision:p.ownerAnchor.revision+1,priorStateHash:p.ownerAnchor.hash,nextStateHash:H(n)};
 p.ownerAnchor={revision:r.revision,hash:r.nextStateHash};return r;
}
function record(e,before,after,rs,ts){
 return {contract:'world63-committed-family-event-v1',source:'verified-isolated-owner-bundle',verified:true,committed:true,
 synthetic:true,formal:false,event:e,proof:{before,after,receipts:receipts(e,rs),transitions:ts}};
}
function split(){
 const before=initial(),after=structuredClone(before),e=base('form',0,[B]);
 const m=after.people.find(m=>m.cid===B);
 const target=home('solo','flat-3','D2','renter',1,[B]);after.homes.find(h=>h.household==='west').covered=[A];after.homes.push(target);
 const ts=[transition(e,m,'household',{householdId:'solo'},10,0),transition(e,m,'residence',{homeId:target.homeId,district:target.district},11,1)];
 Object.assign(m,{household:'solo',homeId:target.homeId,district:target.district});
 Object.assign(e,{householdId:'solo',members:[id(B)],departureVerified:true,housing:grant(e,target),
 retainedHousing:[grant(e,after.homes.find(h=>h.household==='west'))]});
 return record(e,before,after,[['departure-confirmed','west'],['adult-consent',B],['destination-occupancy','solo'],
 ['retained-occupancy','west']],ts);
}
function move(prior=split()){
 const before=structuredClone(prior.proof.after),after=structuredClone(before),e=base('move',1,[B]);
 const m=after.people.find(m=>m.cid===B),target=home('solo','flat-4','D3','owner',1,[B]);
 after.homes[after.homes.findIndex(h=>h.household==='solo')]=target;
 const ts=[transition(e,m,'residence',{homeId:target.homeId,district:target.district},12,0)];
 Object.assign(m,{homeId:target.homeId,district:target.district});
 Object.assign(e,{householdId:'solo',members:[id(B)],departureVerified:true,housing:grant(e,target)});
 return record(e,before,after,[['departure-confirmed','solo'],['adult-consent',B],['destination-occupancy','solo']],ts);
}
function retire(prior=move()){
 const before=structuredClone(prior.proof.after),after=structuredClone(before),e=base('retire',2);
 const m=after.people.find(m=>m.cid===A),ts=[transition(e,m,'leave',{assignmentId:job.assignmentId},13,0)];
 Object.assign(m,{retired:true,occupation:null,attendance:null});
 Object.assign(e,{member:id(A),retirementConfirmed:true,releasedAssignmentId:job.assignmentId});
 return record(e,before,after,[['retirement-decision',A],['retirement-consent',A],['appointment-release',A]],ts);
}
function rig(db=new DatabaseSync(':memory:'),s=seed()){
 const map=new Map(),reader=async q=>structuredClone(map.get(q.eventRef));
 const api=open({db,seed:s,readCommittedLifecycleEvent:reader},owner);
 const run=async r=>{map.set(r.event.sourceRef,r);return api.replay(r.event.sourceRef);};
 const counts=()=>['family_events','family_owner_source_claims'].map(t=>db.prepare('SELECT count(*) n FROM '+t).get().n);
 return {db,map,reader,run,api,counts};
}
async function ok(x,r){const v=await x.run(r);assert.equal(v.ok,true,JSON.stringify(v));assert.equal(v.replay,false);return v.receipt;}
async function fail(x,r,code){const before=x.api.read(),n=x.counts(),v=await x.run(r);assert.equal(v.ok,false,JSON.stringify(v));
 if(code)assert.equal(v.code,code);assert.deepEqual(x.api.read(),before);assert.deepEqual(x.counts(),n);}
test('split, cross-district move, retirement reuse the real prior reducer and preserve unique members, claims and demand',async()=>{
 const x=rig(),a=split(),b=move(a),c=retire(b);
 const sr=await ok(x,a);assert.deepEqual([sr.counts.people,sr.counts.households],[4,3]);
 assert.equal(sr.delta.D1.people,-1);assert.equal(sr.delta.D2.people,1);
 const mr=await ok(x,b);assert.equal(mr.delta.D2.people,-1);assert.equal(mr.delta.D3.people,1);
 const rr=await ok(x,c);assert.equal(rr.delta.D1.employed,-1);assert.equal(rr.delta.D1.retired,1);
 const current=x.api.read(),solo=current.households.find(h=>h.householdId==='solo');
 assert.equal(solo.homeId,'flat-4');assert.equal(solo.members[0].ownerAnchor.revision,6);
 assert.equal(current.national.people,4);assert.equal(current.national.retired,1);
 assert.equal(current.authorizesHousingRights,false);assert.equal(current.authorizesPayment,false);
 assert.deepEqual(x.counts(),[3,21]);
 assert.deepEqual(await x.run(a),{ok:true,replay:true,receipt:sr});
 assert.deepEqual(x.counts(),[3,21]);x.db.close();
});
test('unavailable reader or permit is closed, no database created; raw synthetic bool, formal data, wrong reference refused',async()=>{
 const db=new DatabaseSync(':memory:');
 for(const [args,permit] of [[{db,seed:seed()},owner],[{db,seed:seed(),readCommittedLifecycleEvent:async()=>split()},Symbol()],
 [{db,seed:{...seed(),formal:true},readCommittedLifecycleEvent:async()=>split()},owner]]){
   const y=open(args,permit);assert.equal(y.available,false);assert.equal((await y.replay('test')).ok,false);
 }
 assert.equal(db.prepare("SELECT count(*) n FROM sqlite_master").get().n,0);
 const x=rig(db);for(const edit of [r=>r.verified=false,r=>r.formal=true,r=>r.event.type='birth',r=>r.event.type='marry',
 r=>r.event.epochId='synthetic.other',r=>r.source='browser',r=>r.proof=null]){const r=split();edit(r);await fail(x,r);}
 x.map.set('unrelated',split());assert.equal((await x.api.replay('unrelated')).ok,false);
 assert.deepEqual(x.counts(),[0,0]);db.close();
});
test('reject incomplete current roster, consent and retained tenure, unknown age, wrong identity generation or evidence clock',async()=>{
 const x=rig();
 for(const edit of [
  r=>r.proof.before.people.pop(),r=>r.proof.before.people[1].generation=2,
  r=>r.proof.before.people[1].ownerAnchor.hash=H(81),r=>r.proof.before.homes[0].tenure='renter',
  r=>r.proof.receipts.pop(),r=>r.proof.receipts[1].committed=false,r=>r.proof.receipts[1].subject=A,
  r=>r.proof.receipts[1].worldVersion++,r=>r.event.consents[0].generation=2,
  r=>r.event.housing.actualHouseholdOccupancyVerified=false,r=>r.event.retainedHousing[0].currentTenure='renter',
  r=>r.proof.after.people[1].sourceBirthMs=null,r=>r.proof.after.people[1].lifeState='deceased',
  r=>r.proof.after.homes[2].beds=0,r=>r.proof.after.people[2].household='solo',
  r=>r.proof.after.people[1].ownerAnchor.hash=H(99)
 ]){const r=split();edit(r);await fail(x,r);}
 const unknown=seed();unknown.members[1].sourceBirthMs=null;const y=rig(new DatabaseSync(':memory:'),unknown);
 const r=split();r.proof.before.people[1].sourceBirthMs=null;r.proof.after.people[1].sourceBirthMs=null;await fail(y,r);
 x.db.close();y.db.close();
});
test('canonical per-life revision and hash chain, exact effect type and unchanged unrelated members enforced',async()=>{
 const x=rig();
 for(const edit of [
 r=>r.proof.transitions.pop(),r=>r.proof.transitions[1].expectedRevision--,
 r=>r.proof.transitions[1].priorStateHash=H(1),r=>r.proof.transitions[0].eventType='leave',
 r=>r.proof.transitions[0].data.householdId='wrong',r=>r.proof.transitions[1].proofId=r.proof.transitions[0].proofId,
 r=>r.proof.transitions[1].worldMs++,r=>r.proof.transitions[0].generation=2,
 r=>r.proof.after.people[0].ownerAnchor.revision++
 ]){const r=split();edit(r);await fail(x,r);}
 await ok(x,split());x.db.close();
});
test('stale event, changed immutable event, reused domain source with a new bundle all leave no writes',async()=>{
 const x=rig(),a=split();await ok(x,a);
 const altered=split();altered.proof.receipts[0].ref='other-source';await fail(x,altered,'event-id-conflict');
 const b=move(a);b.event.expectedRevision=0;b.event.consents[0].expectedRevision=0;await fail(x,b,'stale-world');
 const reuse=move(a);reuse.proof.receipts[0].ref=a.proof.receipts[0].ref;await fail(x,reuse,'source-already-used');
 const reuse2=move(a);reuse2.proof.transitions[0].proofId=a.proof.transitions[0].proofId;await fail(x,reuse2,'source-already-used');
 await ok(x,move(a));x.db.close();
});
test('native SQLite transactional source-claim rollback and reopen two handles preserves checkpoint and exact replay',async()=>{
 // Named shared memory retains actual database bytes while a keeper stays
 // open; no files or confidential records are needed for connection restoration.
 const name='file:g10-family-owner-restore?mode=memory&cache=shared';
 const keeper=new DatabaseSync(name),u=new DatabaseSync(name),v=new DatabaseSync(name);
 try{
  const x=rig(u),y=rig(v),a=split(),b=move(a);await ok(x,a);
  v.exec("CREATE TEMP TRIGGER fail_owner_claim BEFORE INSERT ON family_owner_source_claims BEGIN SELECT RAISE(ABORT,'fixture'); END");
  await fail(y,b,'invalid-owner-event');assert.deepEqual(x.counts(),[1,9]);
  v.exec('DROP TRIGGER fail_owner_claim');const receipt=await ok(y,b);
  const prior=x.api.read();u.close();v.close();
  const w=new DatabaseSync(name);try{
   const z=rig(w);assert.deepEqual(z.api.read(),prior);assert.deepEqual(await z.run(b),{ok:true,replay:true,receipt});
   assert.deepEqual(z.counts(),[2,15]);await ok(z,retire(b));
   assert.deepEqual(z.counts(),[3,21]);
   assert.throws(()=>legacy(w,seed(),original),/dedicated-store/);
  }finally{w.close()}
 }finally{keeper.close()}
});
test('foreign tables, missing canonical anchor or generation fail before projection setup',()=>{
 for(const corrupt of [s=>s.members[0].stateHash=null,s=>s.members[0].registeredGeneration=2,s=>s.members[0].registeredCid='model-ordinal']) {
   const s=seed(),db=new DatabaseSync(':memory:');corrupt(s);assert.throws(()=>rig(db,s));
   assert.equal(db.prepare("SELECT count(*) n FROM sqlite_master").get().n,0);db.close();
 }
 const db=new DatabaseSync(':memory:');db.exec('CREATE TABLE society_world(body TEXT)');
 assert.throws(()=>rig(db),/dedicated-store/);
 assert.equal(db.prepare("SELECT count(*) n FROM sqlite_master").get().n,1);db.close();
});

test('restore refuses missing source claims, checkpoint or event body instead of regenerating prior rights',async()=>{
 for(const [sql,reason] of [
  ["DELETE FROM family_owner_source_claims WHERE source_ref LIKE 'receipt:%'",'owner-source-history-mismatch'],
  ["DELETE FROM family_projection",'missing-owner-checkpoint'],
  ["UPDATE family_events SET result='{}'",'owner-history-replay-mismatch'],
  ["DELETE FROM family_owner_source_claims;DELETE FROM family_events",'owner-history-length-mismatch'],
  ["DROP TABLE family_owner_source_claims",'incomplete-owner-store']
 ]){
   const x=rig();await ok(x,split());x.db.exec(sql);
   assert.throws(()=>rig(x.db),new RegExp(reason));
   // Failure must not silently refill or recreate any lost owner evidence.
   if(sql.startsWith('DROP'))assert.equal(x.db.prepare("SELECT count(*) n FROM sqlite_master WHERE name='family_owner_source_claims'").get().n,0);
   if(sql==='DELETE FROM family_projection')assert.equal(x.db.prepare('SELECT count(*) n FROM family_projection').get().n,0);
   if(sql.startsWith('DELETE FROM family_owner_source_claims WHERE'))assert.equal(x.db.prepare('SELECT count(*) n FROM family_owner_source_claims').get().n,5);
   x.db.close();
 }
});

test('retirement requires a committed registry decision and personal consent, exact labor release, and does not infer eligibility',async()=>{
 const x=rig(),a=split(),b=move(a);await ok(x,a);await ok(x,b);
 for(const edit of [r=>r.proof.receipts.shift(),r=>r.proof.receipts[1].ref=r.proof.receipts[0].ref,
  r=>r.proof.receipts[1].committed=false,r=>r.proof.transitions[0].data.assignmentId='different-job',
  r=>r.event.releasedAssignmentId='different-job',r=>r.event.retirementConfirmed=false,
  r=>r.proof.after.people[0].retired=false,r=>r.proof.after.people[0].attendance={assignmentId:'oldjob',duty:'off-duty'}]){
  const r=retire(b);edit(r);await fail(x,r);
 }
 const r=await ok(x,retire(b));assert.equal(r.counts.retired,1);assert.equal(r.counts.employed,0);x.db.close();
});

const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
async function tenantBundle({occupied=false}={}){
 const record=split(),e=record.event,after=record.proof.after;
 // Same real market listing as the existing typed checkout; entirely
 // synthetic world and members. Membership closure -> lease -> residence.
 const [marketUnit,n,floor]=catalogue.cities[0].listings[0],door='road-'+n,homeId=door+'#'+floor+'01',floorKey=door+':'+floor;
 const district='D2',digest=H(55),scope={...epoch,worldVersion:101,tick:100},auth={...scope,authorityVerified:true};
 const target=after.homes.find(h=>h.household==='solo');target.homeId=homeId;
 after.people.find(m=>m.cid===B).homeId=homeId;
 e.worldVersion=103;e.processedWorldMs=start+3;e.housing=grant(e,target);
 e.retainedHousing=[grant(e,after.homes.find(h=>h.household==='west'))];for(const r of e.consents)r.worldMs=e.processedWorldMs;
 for(const r of record.proof.receipts)Object.assign(r,{worldVersion:e.worldVersion,worldMs:e.processedWorldMs});
 const move=record.proof.transitions.find(r=>r.eventType==='residence');
 move.worldVersion=e.worldVersion;move.worldMs=e.processedWorldMs;move.data.homeId=homeId;
 // Read a complete synthetic aggregate from actual SQLite, then run the
 // existing tenure classifier on these rows. The actual production SQL
 // accepts only its known formal epoch, so this is not a formal query.
 const db=new DatabaseSync(':memory:');
 db.exec('CREATE TABLE rights(kind TEXT);');
 if(occupied)db.prepare('INSERT INTO rights VALUES(?)').run('native-lease');
 const rights=db.prepare("SELECT count(*) n,sum(kind='native-lease') leases FROM rights").get();
 const geo={homeId,door,floor,floorKey,district,exclusiveScope:'floor',geometrySha:digest,settlementClass:'main',
 actualIndependentBeds:target.beds,liveGeometryVerified:true,currentLayoutPersisted:true,legacyMarketUnit:marketUnit,nativeMarketListingExact:true};
 const row={home:homeId,version:scope.worldVersion,tick:scope.tick,nativeRights:rights.n,titles:0,activeLeases:rights.leases??0,
 otherLeases:0,births:0,popResidents:0,exactResidents:0,registeredCount:0,exactRegistration:0,publicAssignments:0,
 exactAssignments:0,assignedMembers:0,assignedMatchedResidents:0,marketProviderOpen:1};
 const snap=await housingTenureSnapshotFromRows({...epoch,homes:[geo]},[row],R);db.close();assert.ok(snap);
 const principalKey='npc-economy:'+await hash([epoch.epochId,epoch.epochAt,B,1]);
 const preCommit={scope,requestId:'isolated-single-renter-lease',state:{tick:scope.tick,people:{fixtureNative:{homeRevision:2,lease:{unit:29,until:999}}},firms:{9:{open:true,cash:10}}},
 principal:{...auth,kind:'generated-npc',cid:B,generation:1,principalKey,actorRevision:3,homeRevision:1,memberRevision:4,
 currentDeposit:100,currency:'联邦币',lifecycleVerified:true,autonomousSyntheticAuthorized:true,sourceDigest:digest},
 household:{...auth,cid:B,generation:1,householdId:'solo',memberCount:1,membersVerified:true,tenureIntent:'rent',district,noCurrentHousingConflict:true,sourceDigest:digest},
 rights:{...auth,cid:B,generation:1,householdId:'solo',currentHolding:'none',memberRightsComplete:true,coTenancyConflicts:0,rightsRevision:2,sourceDigest:digest},
 unit:{...auth,homeId,floorKey,district,geometrySha:digest,nativeMarketListingExact:true,legalExclusiveLayoutVerified:true,marketUnit,verifiedBeds:target.beds,exclusiveScope:'floor'},
 tenureSnapshot:{...auth,...snap},
 consent:{...auth,kind:'original-market-provider-offer',homeId,floorKey,district,providerId:9,providerRevision:4,ownerAuthorityVerified:true,
 offerOpen:true,ownerConsentVerified:true,tenantJurisdictionVerified:true,householdDistrict:district,allowLease:true,sourceDigest:digest},
 marketOccupancy:{...auth,completeCurrentMarketRights:true,sourceDigest:digest,revision:1,activeTypedLeases:[]},
 income:{...auth,cid:B,generation:1,householdId:'solo',source:'settled-household-net-income',completePeriod:true,periodShifts:homeTerm,currency:'联邦币',amount:600,sourceDigest:digest},
 policy:{...auth,approvedForIsolatedSyntheticOnly:true,maximumRentShareBps:3000,sourceDigest:digest}};
 const prepared=await prepareTypedNpcTenancy(preCommit,T);
 if(occupied){assert.equal(prepared.reason,'unit-has-protected-or-ambiguous-right');return {prepared,preCommit};}
 assert.equal(prepared.status,'ready-for-isolated-atomic-writer-review',JSON.stringify(prepared));
 const q=prepared.payload;
 // Existing owner's expected committed receipt contract, entirely synthetic.
 // This is a receipt-verifier fixture, not a real rent debit or acquisition.
 const receipt={authorityVerified:true,atomicCommitted:true,receiptId:'isolated-single-renter-receipt',...q,
 proofDigest:prepared.proofDigest,leaseDigest:await hash(q.originalLease),actorDebit:q.quotedRent,providerCredit:q.quotedRent,
 actorBalanceBefore:q.availableBalance,actorBalanceAfter:q.availableBalance-q.quotedRent,
 providerBalanceBefore:q.providerBalance,providerBalanceAfter:q.providerBalance+q.quotedRent,
 accountRevisionBefore:q.accountRevision,accountRevisionAfter:q.accountRevision+1,providerRevisionBefore:q.providerRevision,
 providerRevisionAfter:q.worldVersion+1,worldVersionAfter:q.worldVersion+1,homeRevisionBefore:q.homeRevision,
 homeRevisionAfter:q.originalHomeRevisionAfter,memberRevisionBefore:q.memberRevision,memberRevisionAfter:q.memberRevision,
 principalLeaseCount:1,unitLeaseCount:1,ledgerReceiptCount:1,membershipUnchanged:true,existingPlayerRightsUnchanged:true,titleCountChanged:0};
 record.proof.receipts.push({...scope,...{eventId:e.eventId,worldVersion:e.worldVersion,worldMs:e.processedWorldMs},kind:'destination-lease',
 subject:'solo',ref:receipt.receiptId,verified:true,committed:true});
 delete record.proof.receipts.at(-1).tick;
 const currentOccupancy={verified:true,committed:true,source:'owner-current-verified-renter-occupancy',...epoch,
 worldVersion:e.worldVersion,worldMs:e.processedWorldMs,tick:scope.tick+1,cid:B,generation:1,householdId:'solo',homeId,district,
 memberCount:1,tenure:'renter',verifiedBeds:target.beds,completeRights:true,otherOccupancyCount:0,leaseReceiptId:receipt.receiptId,
 leaseProofDigest:prepared.proofDigest,untilTick:q.untilTick,receiptId:record.proof.receipts.find(r=>r.kind==='destination-occupancy').ref};
 return {record,prepared,preCommit,receipt,currentOccupancy};
}
function renterRig(db=new DatabaseSync(':memory:')){
 let bundle;
 const api=openRenter({db,seed:seed(),readCommittedRenterSeparation:async()=>bundle},renterOwner);
 const run=async b=>{bundle=b;return api.replay(b?.record?.event?.sourceRef??'missing-source');};
 const counts=()=>['family_events','family_owner_source_claims'].map(t=>db.prepare('SELECT count(*) n FROM '+t).get().n);
 return {db,api,run,counts};
}
test('single renter: existing lawful vacancy/typed lease and separate current occupancy, original household retained on replay and reload',async()=>{
 const b=await tenantBundle(),name='file:g10-single-renter-verified-reload?mode=memory&cache=shared';
 const keep=new DatabaseSync(name),first=new DatabaseSync(name);
 try{
  const x=renterRig(first),v=await x.run(b);assert.equal(v.ok,true,JSON.stringify(v));assert.equal(v.replay,false);
  const s=x.api.read(),west=s.households.find(h=>h.householdId==='west'),solo=s.households.find(h=>h.householdId==='solo');
  assert.deepEqual([s.national.people,s.national.households],[4,3]);assert.equal(west.homeId,'flat-1');
  assert.deepEqual(west.members.map(m=>m.cid),[A]);assert.equal(solo.homeId,b.prepared.payload.homeId);
  assert.deepEqual(solo.members.map(m=>m.cid),[B]);assert.equal(s.authorizesHousingRights,false);assert.equal(s.authorizesPayment,false);
  assert.deepEqual(x.counts(),[1,12]);
  const saved=JSON.parse(first.prepare('SELECT payload FROM family_events').get().payload).ownerEvidence;
  assert.equal(saved.singleRenter.leaseProofDigest,b.prepared.proofDigest);assert.equal(saved.after.homes.find(h=>h.household==='solo').tenure,'renter');
  assert.equal(saved.after.homes.find(h=>h.household==='west').tenure,'public-occupancy');
  assert.equal(JSON.stringify(saved).includes('actorBalanceBefore'),false);
  first.close();
  const second=new DatabaseSync(name);
  try{const y=renterRig(second);assert.deepEqual(y.api.read(),s);assert.deepEqual(await y.run(b),{ok:true,replay:true,receipt:v.receipt});assert.deepEqual(y.counts(),[1,12]);}
  finally{second.close()}
 }finally{keep.close()}
});
test('single renter: stale vacancy/lease or missing owner consent, remaining rights, current occupancy or canonical transition deny zero local writes',async()=>{
 const b=await tenantBundle(),occupied=await tenantBundle({occupied:true}),x=renterRig();
 const cases=[
  z=>z.prepared=occupied.prepared,z=>z.preCommit=occupied.preCommit,
  z=>z.preCommit.consent.ownerConsentVerified=false,z=>z.preCommit.rights.currentHolding='title',
  z=>z.preCommit.marketOccupancy.completeCurrentMarketRights=false,
  z=>z.preCommit.scope.worldVersion++,z=>z.receipt.atomicCommitted=false,z=>z.receipt.unitLeaseCount=2,
  z=>z.receipt.memberRevisionAfter++,z=>z.currentOccupancy=null,z=>z.currentOccupancy.otherOccupancyCount=1,
  z=>z.currentOccupancy.completeRights=false,z=>z.currentOccupancy.tick=z.currentOccupancy.untilTick,
  z=>z.currentOccupancy.leaseReceiptId='other',z=>z.currentOccupancy.leaseProofDigest=H(32),
  z=>z.record.event.consents=[],z=>z.record.event.retainedHousing=[],
  z=>z.record.proof.transitions[0].worldVersion=z.record.event.worldVersion,
  z=>z.record.proof.transitions[1].expectedRevision--,z=>z.record.event.expectedRevision=3,
  z=>z.record.proof.receipts=z.record.proof.receipts.filter(r=>r.kind!=='destination-lease')
 ];
 const before=x.api.read();
 for(const edit of cases){const z=structuredClone(b);edit(z);const v=await x.run(z);
  assert.equal(v.ok,false,JSON.stringify(v));assert.deepEqual(x.api.read(),before);assert.deepEqual(x.counts(),[0,0]);}
 const missing=openRenter({db:x.db,seed:seed()},renterOwner);assert.equal(missing.available,false);assert.equal((await missing.replay('x')).ok,false);
 const raw=await x.run({record:b.record});assert.equal(raw.ok,false);assert.deepEqual(x.counts(),[0,0]);
 assert.equal((await x.run(b)).ok,true);x.db.close();
});
