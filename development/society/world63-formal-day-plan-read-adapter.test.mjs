import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash,randomUUID} from 'node:crypto';
import {statisticsFixture} from './world63-statistics-fixture.mjs';
import {copyFixture} from './world63-statistics-d1-fixture.mjs';
import {planGeneratedAdmission} from './world63-pop-formal-generated-admission.mjs';
import {readUnifiedGeneratedAdmission,unifiedGeneratedAdmissionAuthority} from './world63-pop-unified-generated-admission.mjs';
import {createFormalDayPlanReadAdapter,formalDayPlanReadAuthority} from './world63-formal-day-plan-read-adapter.mjs';
import {formalPopulationStateAuthority} from './world63-pop-initial-simulation-state.mjs';
import * as R from './world63-residential-unit-registration.mjs';
import * as U from './world63-residential-urban-quota.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const unpack=n=>gunzipSync(Buffer.from(readFileSync(new URL(n,import.meta.url),'utf8').trim(),'base64')).toString();
const raw=unpack('./residential-registration/evidence/geometry-candidates.json.gz.b64');
const epoch={epochId:'national-initial-world.formal.v2',epochAt:1111111110000};
const plan=planGeneratedAdmission(epoch,[]);
const a=plan.districts.find(d=>d.ranges.some(([lo,hi])=>hi-lo>=5)).ranges.find(([lo,hi])=>hi-lo>=5)[0];
const ords=Array.from({length:6},(_,i)=>a+i);
async function setup(){
 const f=await statisticsFixture({sample:false,reserved:ords});
 const {sqlite,scope}=f,{epochId,epochAt,worldVersion,worldMs}=scope,stamp=[epochId,epochAt];
 sqlite.exec("ALTER TABLE society_pop_generated_policy ADD COLUMN approval_id TEXT; UPDATE society_pop_generated_policy SET approval_id='fixture-range'; CREATE TABLE society_pop_generated_ranges(epoch_id TEXT,epoch_at INTEGER,origin_district TEXT,ranges_json TEXT,PRIMARY KEY(epoch_id,epoch_at,origin_district));");
 const district=plan.districts.find(d=>d.ranges.some(([lo,hi])=>a>=lo&&a<=hi));
 f.insert('society_pop_generated_ranges',...stamp,district.originDistrict,JSON.stringify(district.ranges));
 const cat=await R.openVerifiedResidentialGeometryCatalogue(raw,R.residentialRegistrationAuthority),quota=await U.openVerifiedUrbanQuotaCatalogue(unpack('./residential-registration/evidence/urban-quota-plan.json.gz.b64'),U.urbanQuotaAuthority);
 const sample=JSON.parse(raw).rows.find(x=>quota.classify(x[0]+'#'+x[4]+'01')?.kind==='main');
 const row=await cat.get(sample[0]+'#'+sample[4]+'01'),family='fixture-family',ordinal=ords[0];
 const initial=await readUnifiedGeneratedAdmission(f.db,{...scope,ordinal},unifiedGeneratedAdmissionAuthority);
 assert.ok(initial?.materialized,'real materialized range owner');
 await f.event(ordinal,'life-state',{lifeState:'active',age:31});
 await f.event(ordinal,'household',{householdId:family});
 const before=f.get(ordinal),members=[{ordinal,cid:before.cid,generation:1,revision:before.revision,stateHash:before.state_hash}];
 const hx='1'.repeat(64);
 // Isolated snapshots only; original guarded residence event consumes its actual proof.
 f.insert('world63_residential_unit_registration_v1',...stamp,row.homeId,row.door,row.floor,row.room,row.floorKey,row.legacyMarketUnit,row.legacyMarketFloor,1,row.city,row.district,'fixture-approval',worldVersion,R.residentialGeometryProofSha,row.geometrySha,'fixture-issuer','fixture-reg-decision','fixture-reg-grant',1,99,2,hx+hx,hash(['unit',ordinal]));
 f.insert('world63_residential_family_assignment_v1',...stamp,'fixture-assignment',row.homeId,family,1,JSON.stringify(members),hash(members),'fixture-available','fixture-approval','fixture-issuer','fixture-assignment-decision','fixture-assignment-grant',1,99,2,worldVersion,worldMs,hx+hx,hash(['assignment',ordinal]));
 await f.event(ordinal,'residence',{homeId:row.homeId,district:row.district});
 // Original guarded appointment event; existing selection snapshot itself has no work authority.
 const m=f.get(ordinal),start=worldMs+1000,end=worldMs+600000;
 f.insert('world63_formal_job_choice_receipts',...stamp,'fixture-job',ordinal,m.cid,1,m.revision,'first-batch-range-v1','fixture-range',worldVersion,worldMs,'402',worldVersion,33,6,0,'base:0','fixture-employer','fixture-post','fixture-site',start,end,'fixture-choice','apply','candidate-selected',12,100,'fixture-q','fixture-worksite','fixture-b',hx);
 await f.event(ordinal,'appointment',{assignmentId:'fixture-role',employerId:'fixture-employer',roleKey:'base:0',sector:6});
 const after=f.get(ordinal),s={epochId,epochAt,worldVersion,worldMs,ordinal,cid:after.cid,generation:1,populationReference:after.population_ref,memberRevision:after.revision,day:Math.floor((worldMs+28800000)/86400000),district:row.district,householdId:family,homeId:row.homeId};
 f.queries.length=0;return {...f,s,row};
}
function snapshot(sqlite){return sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all().map(({name})=>[name,sqlite.prepare('SELECT * FROM '+name).all()])}
async function verify(f,db){
 const q={...f.scope,receiptId:'f'.repeat(64),processedWorldMs:f.scope.worldMs};
 let digest='c'.repeat(64),worksite=true;
 const stateOwner={async readInitializedPartition(env,query,authority){assert.equal(authority,formalPopulationStateAuthority);assert.deepEqual(query,q);return {...q,ok:true,contract:'formal-population-simulation-partition-v1',rightsAuthority:false,stateId:'a'.repeat(64),stateHash:'b'.repeat(64),currentOverlayDigest:digest,firstOrdinal:ords[0],lastOrdinal:ords.at(-1),count:ords.length,currentOverlayOrdinals:ords}}};
 const env={XILE_DB:db};const adapter=createFormalDayPlanReadAdapter({geometryCatalogueRaw:raw,stateOwner,readCurrentWorksite:async(_,p)=>worksite?{...p,source:'formal-worksite-shift-owner',committed:true,currentlyRevalidated:true,actualSiteVerified:true,slotReserved:true,legacyWindowClear:true}:null});
 const read=adapter.readers(env,formalDayPlanReadAuthority);
 assert.equal(adapter.readers(env),null);
 const home=await read.readVerifiedHome(f.s);
 assert.ok(home,'home owner reads actual catalogue/current geometry and consumed receipt');
 assert.equal(home.siteId,f.row.door);assert.equal(home.actualOccupancy,null);
 assert.equal(await read.readVerifiedHome({...f.s,memberRevision:f.s.memberRevision-1}),null);
 const work=await read.readVerifiedWorkShift(f.s);
 assert.ok(work,'appointment and fresh independent current-site callback');
 assert.equal(work.actualAttendance,null);assert.equal(work.authorizesPayment,false);
 worksite=false;assert.equal(await read.readVerifiedWorkShift(f.s),null);
 assert.equal(await read.readVerifiedJobCandidate(f.s),null);assert.equal(await read.readVerifiedSchoolSession(f.s),null);assert.equal(await read.readVerifiedShoppingNeed(f.s),null);
 const first=await adapter.readBatch(env,q,null,formalDayPlanReadAuthority);
 assert.equal(first.ok,true,JSON.stringify(first));assert.equal(first.examined,4);assert.equal(first.requests.length,1);assert.equal(first.unavailable,3);assert.equal(first.dispatchAllowed,false);assert.equal(first.writes,0);
 const second=await adapter.readBatch(env,q,first.nextCursor,formalDayPlanReadAuthority);
 assert.equal(second.ok,true);assert.equal(second.examined,2);assert.equal(second.requests.length,0);assert.equal(second.nextCursor,null);
 digest='d'.repeat(64);assert.equal((await adapter.readBatch(env,q,first.nextCursor,formalDayPlanReadAuthority)).code,'cursor-changed');
}
test('native source-only materialized NPC evidence & bounded request cursor',async()=>{
 const f=await setup();try{const before=snapshot(f.sqlite);await verify(f,f.db);assert.deepEqual(snapshot(f.sqlite),before)}finally{f.sqlite.close()}
});
test('actual isolated Workerd D1 repeats current source evidence without mutations',async()=>{
 const f=await setup(),{Miniflare,convertV4MiniflareOptions}=await import('miniflare');
 const opts={modules:true,script:'export default {fetch(){return new Response("ok")}}',d1Databases:{DB:randomUUID()},compatibilityDate:'2026-12-17'};
 const mf=new Miniflare(typeof convertV4MiniflareOptions==='function'?convertV4MiniflareOptions(opts):opts);
 try{const db=await mf.getD1Database('DB');await copyFixture(f.sqlite,db);
 const before=(await db.prepare("SELECT count(*) n FROM society_pop_events").first()).n;await verify(f,db);assert.equal((await db.prepare("SELECT count(*) n FROM society_pop_events").first()).n,before)}finally{await mf.dispose();f.sqlite.close()}
});
