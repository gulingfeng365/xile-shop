import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';import {DatabaseSync} from 'node:sqlite';
process.env.CITY_NATIONAL='1';
const R=await import('./world63-residential-unit-registration.mjs'),G=await import('./world63-residential-geometry.mjs'),I=await import('./world63-c38-initial-household-owner.mjs'),U=await import('./world63-residential-urban-quota.mjs'),F=await import('./world63-residential-housing-fit.mjs'),{region,simulate}=await import('../../site/city2d-region.js'),{expand}=await import('../../site/city2d-roam.js');
const read=n=>readFileSync(new URL(n,import.meta.url),'utf8'),unpack=n=>gunzipSync(Buffer.from(read(n).trim(),'base64')).toString();
test('actual existing floor geometry: independent sleep-place verification, never sofa or other room labels',async()=>{
 const raw=unpack('./residential-registration/evidence/geometry-candidates.json.gz.b64'),c=await R.openVerifiedResidentialGeometryCatalogue(raw,R.residentialRegistrationAuthority),u=await U.openVerifiedUrbanQuotaCatalogue(unpack('./residential-registration/evidence/urban-quota-plan.json.gz.b64'),U.urbanQuotaAuthority);
 assert.equal(c.size,5746);const sample=JSON.parse(raw).rows.find(x=>u.classify(x[0]+'#'+x[4]+'01')?.kind==='main'),row=await c.get(sample[0]+'#'+sample[4]+'01'),map=expand(region(simulate(0)),0,()=>{});
 const live=await G.verifyRegisteredFloorGeometry(map,row,{epochId:'fixture',epochAt:1,worldVersion:1});assert.ok(live);assert.equal(live.sleepingPlacesVerified,1);assert.equal(await G.verifyRegisteredFloorGeometry(map,{...row,room:'bad'},{epochId:'fixture',epochAt:1,worldVersion:1}),null);
 assert.equal(F.residentialFit({householdSize:1,verifiedSleepingPlaces:1,settlementClass:'main',modelGroup:5,modelAffordableRent:200}).physicallyFits,true);
 const two=F.residentialFit({householdSize:2,verifiedSleepingPlaces:1,settlementClass:'main',modelGroup:0,modelAffordableRent:20});assert.equal(two.physicallyFits,false);assert.equal(two.modelIncomeAuthorizesPayment,false);assert.equal(two.observedHouseholdIncome,null);assert.equal(two.kinshipVerified,null);
});
test('single-person initial household closure, real boundary rule, no invented kinship or current life',async()=>{
 const epoch={epochId:'national-initial-world.formal.v2',epochAt:1700000000000},summary={...epoch,manifestId:'a'.repeat(64),sourceCatalogManifest:'b'.repeat(64),sourceCutoffWorldMs:1700001000000},worldMs=1700002000000;
 const source=i=>({ordinal:i,uid:'PN'+String(i+1).padStart(9,'0'),profile:{cid:'PN'+String(i+1).padStart(9,'0'),sourceIndex:i,householdIndex:i,birthMs:946684800000,aliveInBaseline:true}}),x=source(100),p={admitted:true,manifestId:summary.manifestId,sourcePn:x.uid,sourceOrdinal:100,formalOrdinal:500,formalCid:'npc-cid-'+('c'.repeat(64)),generation:1,originDistrict:'YD-XL-XLC-YX',sourceHouseholdReference:'c38:'+summary.sourceCatalogManifest+':100',sourceBirthMs:x.profile.birthMs,sourceAliveAtArchive:true};
 const q={bridge:{lookup:async k=>k.formalOrdinal===500||k.sourcePn===x.uid?p:null},readSource:async i=>source(i),summary,formalOrdinal:500,worldMs,readAdmission:async()=>({admissionSource:'append-only-tranche-v1',formalRangeAdmitted:true,registeredCid:p.formalCid,registeredGeneration:1,rangeApprovalId:'approved',materializationOpen:true,materialized:false})};
 const a=await I.closeVerifiedC38Household(q,I.initialC38HouseholdAuthority);assert.equal(a.memberCount,1);assert.equal(a.currentAliveEstablished,false);assert.equal(a.initialFamilyNotPreviouslyEstablished,true);
 assert.equal(await I.closeVerifiedC38Household({...q,readSource:async i=>i===99?null:source(i)},I.initialC38HouseholdAuthority),null);assert.equal(await I.closeVerifiedC38Household(q),null);
});
test('all four additive migrations form one schema; no tables preseeded',()=>{
 const db=new DatabaseSync(':memory:');db.exec("CREATE TABLE society_entities(kind TEXT,body TEXT);CREATE TABLE society_pop_members(current_json TEXT);");
 for(const f of ['./world63-residential-unit-registration-candidate.sql','./world63-residential-urban-quota-candidate.sql','./world63-c38-initial-household-candidate.sql','./world63-initial-housing-batch-candidate.sql'])db.exec(read(f));
 assert.equal(db.prepare('SELECT count(*) n FROM world63_residential_family_assignment_v1').get().n,0);assert.equal(db.prepare('SELECT count(*) n FROM world63_c38_initial_household_receipt_v1').get().n,0);db.close();
});
