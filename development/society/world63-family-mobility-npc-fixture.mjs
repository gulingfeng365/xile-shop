// Isolated source evidence; no caller-provided database or live bindings.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {sandbox} from './preview.mjs';
import {localFamily} from './world63-family-mobility-fixture.mjs';
import {shiftMs} from '../../site/city2d-jobs.js';
import {readFormalSceneTopology,formalMotionContextAuthority} from './world63-pop-formal-local-scene-feed.mjs';
import {privateBay} from './world63-family-mobility-checkout-fixture.mjs';
import {familyDriveSchema} from './world63-family-mobility-driving-schema.mjs';
import {familyTrafficSchema} from './world63-family-mobility-traffic.mjs';
import {familyRightsSchema,recordFamilyRight,familyLicenceOffice,familyParkingOffice,familyTitleOffice} from './world63-family-mobility-rights.mjs';
import {familyLookupSchema} from './world63-family-mobility-lookup.mjs';
import {familyCheckoutSchema} from './world63-family-mobility-checkout.mjs';
import {familyMarketSchema,approveFamilyPurchase,familyMarketOffice} from './world63-family-mobility-market.mjs';
import {familyNpcBayIndex} from './world63-family-vehicle-feed-national.mjs';
import {familyFeedIndexCandidates} from './world63-family-vehicle-feed-index.mjs';
import {prepareFamilyNpcBank,familyNpcBankReview} from './world63-family-mobility-npc-bank.mjs';
import {prepareFamilyNpcWalk,familyNpcWalkAuthority,advanceNpcBuyer} from './world63-family-mobility-npc-walk.mjs';
import {legalRegisteredPark} from './world63-vehicle-parking.mjs';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {quoteCar} from '../../site/city2d-fleet.js';
import {generatedFormalCidProposal} from './world63-pop-formal-durable.mjs';
import {openFormalNpcPrincipal,commitFormalNpcEconomicReceipt,principalMigrationDDL,
 formalNpcEconomyPrincipalAuthority as economy} from './world63-formal-npc-economy-principal.mjs';
const day=86400000;
export async function npcFixture(t,{amount=150000,remote=false,install=true,finance,dealerFunds,cashLimit=amount,city=0,pose=privateBay,ordinal=1,offset=[0,0]}={}){
 const e=sandbox(),{db,XILE_DB:store}=e;
 t.after(()=>db.close());
 const base=await localFamily(e,{members:[],initialize:s=>{s.firms[0].cash=amount+500000;if(dealerFunds!==undefined)s.districts[city].dealer=dealerFunds}});
 const initial=base.head(),{epochId,epochAt,worldMs:from}=initial;
 const cid=await generatedFormalCidProposal({epochId,epochAt,ordinal});
 const topology=await readFormalSceneTopology(e,initial,formalMotionContextAuthority);
 assert.ok(topology);
 const {topologyHash,map:world}=topology;
 const door=chooseRegisteredDepotBay(world,{city:remote?1:city,model:1}).pickup.door;
 const [x,y]=[Math.round(door.x)+offset[0],Math.round(door.y)+offset[1]];
 db.prepare('INSERT INTO society_pop_generated_ranges VALUES(?,?,?)').run(epochId,epochAt,JSON.stringify([[ordinal,ordinal]]));
 db.prepare('INSERT INTO world63_formal_motion_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
  epochId,epochAt,'generated-npc',String(ordinal),cid,1,'prior-scene',-1,'generated-scene-anchor',2,from,
  Date.now()-4000,topologyHash,x,y,x,y,'fixture-scene','e'.repeat(64));
 const m=await base.addGenerated(ordinal);
 db.exec(readFileSync(new URL('./world63-residential-unit-registration-candidate.sql',import.meta.url),'utf8'));
 for(const ddl of [...principalMigrationDDL,...familyLookupSchema,...familyFeedIndexCandidates,familyNpcBayIndex,
     ...familyDriveSchema,familyTrafficSchema[0],...familyRightsSchema,...familyMarketSchema,...familyCheckoutSchema])db.exec(ddl);
 const employerId='formal-unit:'+createHash('sha256').update(JSON.stringify([epochId,epochAt,'0'])).digest('hex');
 const assignmentId='original-assignment';
 await base.event(m,'appointment',{employerId,assignmentId,roleKey:'base:0',sector:0});
 await base.event(m,'attendance',{assignmentId,duty:'off-duty',siteId:'district-0-0'});
 const v=await openFormalNpcPrincipal(store,{...initial,ordinal},economy);
 assert.equal(v.deposit,0);
 const firmRevision=db.prepare("SELECT revision FROM society_entities WHERE kind='firms' AND entity_id='0'").get().revision;
 const wage=await commitFormalNpcEconomicReceipt(store,{...initial,ordinal,kind:'npc-wage',requestId:'shift-1'},{
  verifyOwner:()=>({verified:true,principalKey:v.principalKey,memberRevision:v.memberRevision,proofId:'completed-shift',
   firmKey:'0',firmRevision,amount,completedWork:true,assignmentId,escrowReservedNotDebited:true,
   attendanceReceipt:v.current.attendance.proofReceipt})},economy);
 assert.ok(wage.ok,wage.code);
 const worldMs=from+30*day;
 db.prepare("INSERT INTO society_receipts VALUES('','settled-month','tick',0,?,?)").run(wage.worldVersion+1,worldMs);
 db.prepare("UPDATE society_world SET version=version+1,body=json_set(body,'$.now',?,'$.tick',?)").run(worldMs,Math.floor(worldMs/shiftMs));
 const scope={...topology,...base.head(),...m,worldMs,world,map:world,topologyHash,clockRunning:true,processedMs:worldMs,
  peers:[],processedClock:{...base.head(),ok:true,source:'formal-committed-processed-clock-v1',readyForActualActivities:true,
   paused:false,processedWorldMs:worldMs,authoritativeWorldMs:worldMs,maxActualEventWorldMs:worldMs}};
 const until=worldMs+day;
 const issue=(office,evidence,extra)=>recordFamilyRight(store,scope,{...m,op:'issue',verified:true,prior:null,evidence,until,...extra},office);
 await issue(familyTitleOffice,'examiner',{holderRevision:1});
 await issue(familyLicenceOffice,'driver');
 await issue(familyParkingOffice,'parking',{pose,model:1,city,monthlyCost:0});
 const proof={...base.head(),worldMs,...m,verified:true,consent:true,budgetApproved:true,stockVerified:true,travelVerified:true,completePeriod:true,
  approval:'approved-decision',driverOrdinal:ordinal,city,model:1,stockRef:'dealer-1',bayKey:legalRegisteredPark(world,{city,model:1},pose).key,
  operatingEstimateRef:'running-1',monthlyFuel:120,serviceVisitsPerYear:1,from,closedAt:worldMs,until,maxPrice:quoteCar(1).total,
  budget:{basisRef:'official-month',revision:1,monthlyEssential:1400,cashLimit,protectedReserve:5000,monthlyFleetCost:0},
  need:{serviceRef:'approved-month',slot:'work',requiredTrips:30,tripsCoveredByCurrentFleet:0,tripsCoveredByAlternatives:4,
   monthlyAlternativeCost:360},finance};
 await approveFamilyPurchase(store,scope,proof,familyMarketOffice);
 async function migrate(database){
  const bank=await prepareFamilyNpcBank(database,familyNpcBankReview);
  const walk=await prepareFamilyNpcWalk(database,familyNpcWalkAuthority);
  assert.ok(bank&&walk,'candidate source');
  const statements=[...bank,...walk];
  if(database===store){
   db.exec('BEGIN');
   try{for(const [sql,...a] of statements)db.prepare(sql).run(...a);db.exec('COMMIT')}
   catch(e){db.exec('ROLLBACK');throw e}
  }else await database.batch(statements.map(([sql,...args])=>args.length?database.prepare(sql).bind(...args):database.prepare(sql)));
 }
 if(install)await migrate(store);
 const q=()=>({...scope,nowMs:Date.now()});
 const step=(database=store,sequence=0,direction='hold')=>advanceNpcBuyer(database,q(),{
  approval:proof.approval,direction,sequence,request:crypto.randomUUID()},familyNpcWalkAuthority);
 const read=(database=store)=>database.prepare(`SELECT b.deposit,p.actor_revision revision,
  json_extract(p.actor_json,'$.caravan') car,(SELECT count(*) FROM users) users,
  (SELECT count(*) FROM society_entities WHERE kind='people') players,
  (SELECT count(*) FROM society_receipts WHERE command='npc-vehicle-buy') sales,
  (SELECT count(*) FROM world63_family_vehicle_checkout_v1) posted,
  (SELECT count(*) FROM world63_family_stock_sales_v1) stock,
  w.version,json_extract(w.body,'$.treasury') treasury,json_extract(w.body,'$.districts['||?||'].dealer') dealer
  FROM bank_accounts b JOIN society_npc_economic_principals p ON b.npc_principal_key=p.principal_key
  CROSS JOIN society_world w WHERE p.ordinal=?`).bind(String(city),ordinal).first();
 return {e,store,base,q,step,approval:proof.approval,proof,read,migrate,principal:v.principalKey};
}
