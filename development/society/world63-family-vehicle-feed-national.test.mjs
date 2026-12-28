import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {sandbox} from './preview.mjs';
import {world,checkoutFixture} from './world63-family-mobility-checkout-fixture.mjs';
import {principalMigrationDDL,openFormalNpcPrincipal,formalNpcEconomyPrincipalAuthority} from './world63-formal-npc-economy-principal.mjs';
import {familyRightsSchema,recordFamilyRight,familyTitleOffice} from './world63-family-mobility-rights.mjs';
import {familyFeedIndexCandidates} from './world63-family-vehicle-feed-index.mjs';
import {createNationalVehicleRegister,familyNpcBayIndex} from './world63-family-vehicle-feed-national.mjs';
import {familyVehicleReadAuthority} from './world63-family-vehicle-feed-core.mjs';
import {readStockFile} from '../../tools/world63-family-mobility-stock.mjs';
import {national} from '../../site/city2d-grid.js';

async function fixture(t,file){
 const e=sandbox(file);t.after(()=>e.db.close());
 const s=await checkoutFixture(e);
 e.db.exec(readFileSync(new URL('./world63-residential-unit-registration-candidate.sql',import.meta.url),'utf8'));
 for(const ddl of [...principalMigrationDDL,...familyFeedIndexCandidates,...familyRightsSchema,familyNpcBayIndex])e.db.exec(ddl);
 const register=createNationalVehicleRegister({world,manifestId:s.head().manifestId},familyVehicleReadAuthority);
 const buyer=await s.context(0);
 await s.service.confirm(e.XILE_DB,buyer,await s.draft(buyer));
 const npc=await s.addGenerated(4);
 const q=s.head();
 const account=await openFormalNpcPrincipal(e.XILE_DB,{...q,ordinal:4},formalNpcEconomyPrincipalAuthority);
 assert.ok(account.ok&&account.nativeMarketAccount);
 const evidence=crypto.randomUUID();
 const decision={...npc,op:'issue',prior:null,evidence,verified:true,holderRevision:account.actorRevision,until:q.worldMs+86400000};
 return {e,s,register,q,decision};
}
async function check(db,{q,register,decision,s}){
 const read=()=>register.readRegistry({XILE_DB:db},q);
 assert.equal((await read()).completeTitleRead,false);
 await recordFamilyRight(db,q,decision,familyTitleOffice);
 const r=await read();
 assert.equal(r.garage?.registered,1);
 assert.equal(r.garage.parked,1);
 assert.equal(r.garage.mapVehicles,null);
 assert.equal(r.garage.cars[0].id,s.title().vehicleInstanceId);
 const total=await (await register.openStock(db,q)).advance(1);
 assert.equal(total.done,true);
 assert.equal(total.byDistrict.length,296);assert.equal(total.byCity.length,63);
 assert.equal(total.linked.verifiedParked,1);
 assert.equal(total.linked.registeredOwned,1);
 assert.equal(total.linked.reviewedEmptySlots,1);
 assert.equal(total.linked.explicitEmptySlots,2);
 assert.equal(total.nationwideOwnedVehicles,null);
 for(const secret of [decision.evidence,decision.cid,...s.ids,s.title().plate,s.title().vehicleInstanceId])
  assert.equal(JSON.stringify(total).includes(secret),false);
 return total;
}
if(national)test('immutable national stock file uses original registrations, separately reviewed absences, real bay keys, no guessed map visibility',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'family-stock-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const file=join(dir,'snapshot.db');
 const f=await fixture(t,file);
 const {e,s,register,q,decision}=f;
 const result=await check(e.XILE_DB,f);
 const total=()=>e.db.prepare('SELECT total_changes() n').get().n;
 const before=total();
 assert.deepEqual(await readStockFile(file,q.manifestId),result);
 assert.equal(total(),before);
 await assert.rejects(readStockFile(file,'unknown'));
 const read=()=>register.readRegistry(e,q);
 const car=s.title();
 for(const change of [{plate:car.plate},{vehicleInstanceId:car.vehicleInstanceId},{vehicleParking:car.vehicleParking}]){
  e.db.prepare("INSERT INTO society_entities VALUES('people','other',2,?)").run(JSON.stringify({caravan:change}));
  assert.equal((await read()).completeTitleRead,false);
  e.db.exec("DELETE FROM society_entities WHERE kind='people' AND entity_id='other'");
 }
 e.db.prepare("UPDATE society_world SET body=json_set(body,'$.districts[1].preowned',json_array(json(?)))").run(JSON.stringify(car));
 assert.equal((await read()).completeTitleRead,false);
 e.db.exec("UPDATE society_world SET body=json_remove(body,'$.districts[1].preowned')");
 await recordFamilyRight(e.XILE_DB,q,{...decision,evidence:crypto.randomUUID(),op:'revoke',prior:decision.evidence},familyTitleOffice);
 assert.equal((await read()).completeTitleRead,false);
 e.db.exec('DROP INDEX world63_family_vehicle_npc_bay_v1');
 await assert.rejects(readStockFile(file,q.manifestId));
});
if(national&&process.env.MINIFLARE_MODULE)test('Workerd D1 register checks mixed original typed and player holders',async t=>{
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_MODULE));
 const {initializeFamilyD1}=await import('../../tools/world63-family-mobility-d1-fixture.mjs');
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
  modules:true,script:'export default {fetch(){return new Response(null,{status:404})}}',d1Persist:false,d1Databases:{DB:'stock-test'}});
 t.after(()=>mf.dispose());
 const f=await fixture(t),db=await mf.getD1Database('DB');
 await initializeFamilyD1(db,f.e);
 await check(db,f);
});
