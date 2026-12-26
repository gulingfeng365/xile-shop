import {test} from 'node:test';import assert from 'node:assert/strict';
import {fixture,catalog} from './housing-supply-fixture.mjs';
import {fetchFormalHouseholdEconomy as fetcher,formalHouseholdPath as api,readFormalHousingSupply} from '../world63-formal-household-economy.mjs';
export function seedApprovedFullScope(f){
 const p=catalog.fullScope;
 f.db.prepare('UPDATE world63_c38_allocation_manifest SET manifest_id=?').run(p.manifestId);
 f.db.prepare('INSERT INTO society_pop_append_tranche_scope VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').run(p.trancheId,'national-initial-world.formal.v2',1000000,'all-complement',catalog.planningRangeHash,p.oldRangeHash,catalog.planningAllocationHash,p.manifestId,p.sourceCatalogHash,p.sourceBitmapRoot,p.bitmapRoot,24400000,25000000);
 f.db.prepare('INSERT INTO society_pop_append_tranche_activations VALUES(?,?,?,?)').run(p.trancheId,'national-initial-world.formal.v2',1000000,'fixture-approval');
 f.db.prepare('INSERT INTO society_pop_append_tranche_approvals VALUES(?,?)').run('fixture-approval',p.trancheId);
 const ins=f.db.prepare('INSERT INTO society_pop_append_tranche_shards VALUES(?,?,?,?,?)');let cursor=1;
 for(const city of catalog.cities)for(const [d,total,h,first,fh] of city.fullPlanningDistricts){ins.run(p.trancheId,d,cursor,cursor+total-1,total-first);cursor+=total}
 assert.equal(cursor,25000001);
}
test('all 63 cities, source family totals, no new legal property or residents',async t=>{
 const f=fixture();t.after(()=>f.db.close());
 const old=await readFormalHousingSupply(f.binding,'self',0);assert.equal(old.planningStatus,'verified-approved-original-scope');assert.equal(old.planning.people,72000);assert.equal(old.planning.append,null);
 seedApprovedFullScope(f);const count=f.changes(),sum={people:0,households:0},national={people:25000000,historicalHouseholds:13227834,first:{people:600000,historicalHouseholds:317487},append:{people:24400000,historicalHouseholds:12910347}};
 for(const city of catalog.cities){const r=await readFormalHousingSupply(f.binding,'self',city.city);assert.equal(r.planningStatus,'verified-active-full-source-scope');assert.equal(r.planning.people,city.fullPlanningPeople);assert.equal(r.planning.historicalHouseholds,city.fullPlanningHouseholds);assert.equal(r.planning.people,r.planning.first.people+r.planning.append.people);assert.equal(r.planning.historicalHouseholds,r.planning.first.historicalHouseholds+r.planning.append.historicalHouseholds);assert.deepEqual(r.planning.national,national);assert.equal(r.planning.actualLegalDeficit,null);assert.equal(r.planning.currentHouseholdRelationshipsVerified,null);assert.equal(r.stock.verifiedActualCurrentResidents,null);assert.equal(r.permissions.mutations,false);assert.ok(!JSON.stringify(r).includes('private-peer'));sum.people+=r.planning.people;sum.households+=r.planning.historicalHouseholds;}
 assert.deepEqual(sum,{people:25000000,households:13227834});assert.equal(f.changes(),count);
});
test('revoked or mismatched append is never full; C38 revocation clears planning but not stock',async t=>{
 const f=fixture();t.after(()=>f.db.close());seedApprovedFullScope(f);const p=catalog.fullScope,get=()=>readFormalHousingSupply(f.binding,'self',0);
 f.db.exec("INSERT INTO society_pop_append_tranche_revocations VALUES('fixture-approval')");let r=await get();assert.equal(r.planningStatus,'verified-approved-original-scope');assert.equal(r.planning.append,null);f.db.exec("DELETE FROM society_pop_append_tranche_revocations");
 f.db.exec("UPDATE society_pop_append_tranche_scope SET bitmap_root='wrong'");assert.equal((await get()).planningStatus,'verified-approved-original-scope');f.db.prepare("UPDATE society_pop_append_tranche_scope SET bitmap_root=?").run(p.bitmapRoot);
 f.db.exec("INSERT INTO world63_c38_allocation_revocations SELECT manifest_id FROM world63_c38_allocation_manifest");r=await get();assert.equal(r.planning,null);assert.equal(r.stock.offerableToEligibleUnhousedRole,27);
});
test('exact route and session still gate all full-source data',async t=>{
 const f=fixture();t.after(()=>f.db.close());seedApprovedFullScope(f);const before=f.changes();
 const req=f.request(api,{headers:{'X-Xile-Housing-View':'supply-v1','X-Xile-Housing-City':'0'}});
 assert.equal((await fetcher(req,f.env,async()=>null)).status,404);const r=await fetcher(req,f.env,async()=> 'self');assert.equal(r.status,200);assert.equal((await r.json()).planning.people,3000000);assert.equal((await fetcher(f.request(),f.env,async()=> 'self')).status,200);assert.equal(f.changes(),before);
});
