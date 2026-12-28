// Isolated authorized player sale using the original bank, session and clock.
import {readFileSync} from 'node:fs';
import bank from '../../site/_worker.js';
import {shiftMs} from '../../site/city2d-jobs.js';
import {quoteCar} from '../../site/city2d-fleet.js';
import {testMembers} from './world63-family-mobility-fixture.mjs';
import {gatewayScene,origin} from './world63-family-mobility-gateway-fixture.mjs';
import {world,privateBay} from './world63-family-mobility-checkout-fixture.mjs';
import {familyDriveSchema} from './world63-family-mobility-driving-schema.mjs';
import {familyTrafficSchema} from './world63-family-mobility-traffic.mjs';
import {familyRightsSchema,recordFamilyRight,familyLicenceOffice,familyParkingOffice} from './world63-family-mobility-rights.mjs';
import {familyMarketSchema,approveFamilyPurchase,familyMarketOffice} from './world63-family-mobility-market.mjs';
import {bindFamilySource} from './world63-family-mobility-service.mjs';
import {createFamilyVehicleRuntime,familyRuntimeAuthority} from './world63-family-mobility-runtime.mjs';
import {familyNpcBayIndex} from './world63-family-vehicle-feed-national.mjs';
import {familyFeedIndexCandidates} from './world63-family-vehicle-feed-index.mjs';
import {legalRegisteredPark} from './world63-vehicle-parking.mjs';
import {principalMigrationDDL} from './world63-formal-npc-economy-principal.mjs';
import {familyFinanceAuthority,familyFinancePath,familyBankCarSchema,createFamilyFinance} from './world63-family-mobility-loans.mjs';
const day=86400000;
export async function loansFixture({principal=600,maximumInterest=9,weeks=12,wage=8000,finance=true,extraReceipts=[],pending=true}={}){
 const s=await gatewayScene(),{db,uid,env,cookie}=s;
 const from=s.head().worldMs,worldMs=from+30*day,until=worldMs+day;
 const total=quoteCar(1).total,cashLimit=total-(finance?principal:0)+5000;
 db.prepare('UPDATE bank_accounts SET deposit=? WHERE user_id=?').run(cashLimit-wage,uid);
 for(const file of ['./world63-residential-unit-registration-candidate.sql','../../database/migrations/youdan-loans.sql'])
  db.exec(readFileSync(new URL(file,import.meta.url),'utf8'));
 for(const ddl of [...principalMigrationDDL,...familyFeedIndexCandidates,familyNpcBayIndex,
  ...familyDriveSchema,familyTrafficSchema[0],...familyRightsSchema,...familyMarketSchema,...familyBankCarSchema])db.exec(ddl);
 db.prepare("INSERT INTO society_receipts VALUES(?,?,?,?,?,?)")
  .run(uid,'test-wage',JSON.stringify({type:'pay',request:'test-wage'}),wage,3,from);
 db.exec('UPDATE society_world SET version=3');
 for(const [i,{type,amount}] of extraReceipts.entries()){
  db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
   .run(uid,'supplement-'+i,JSON.stringify({type}),amount,4+i,from);
  db.exec('UPDATE society_world SET version=version+1');
 }
 db.prepare("UPDATE society_world SET body=json_set(body,'$.now',?,'$.tick',?)").run(worldMs,Math.floor(worldMs/shiftMs));
 Object.assign(s.clock,{worldMs:worldMs+125,motionMs:worldMs});
 const m=testMembers[0],q={...s.head(),worldMs,map:world};
 const issue=(office,evidence,extra)=>recordFamilyRight(env.XILE_DB,q,{...m,op:'issue',verified:true,prior:null,evidence,until,...extra},office);
 await issue(familyLicenceOffice,'driver');
 await issue(familyParkingOffice,'parking',{pose:privateBay,model:1,city:0,monthlyCost:0});
 const proof={...s.head(),worldMs,...m,verified:true,consent:true,budgetApproved:true,stockVerified:true,travelVerified:true,
  completePeriod:true,approval:'approved-decision',driverOrdinal:m.ordinal,city:0,model:1,stockRef:'dealer-1',
  bayKey:legalRegisteredPark(world,{city:0,model:1},privateBay).key,
  operatingEstimateRef:'running-1',monthlyFuel:120,serviceVisitsPerYear:1,from,closedAt:worldMs,until,maxPrice:total,
  budget:{basisRef:'official-month',revision:1,monthlyEssential:1400,cashLimit,protectedReserve:5000,monthlyFleetCost:0},
  need:{serviceRef:'approved-month',slot:'work',requiredTrips:30,tripsCoveredByCurrentFleet:0,tripsCoveredByAlternatives:4,
   monthlyAlternativeCost:360},
  finance:finance?{kind:'bank',consent:true,holdTitle:true,principal,weeks,maximumInterest}:undefined};
 if(pending)await approveFamilyPurchase(env.XILE_DB,q,proof,familyMarketOffice);
 const decision={...proof,uid,personalConfirmation:true,receipt:proof.approval,payment:finance?'bank':'cash'};
 const files={playerOrder:decision};
 const channels=['playerOrder','withdrawal'].map(kind=>bindFamilySource(kind,async(_,scope,id)=>{
  const record=files[kind];
  return record?.receipt===id?{...scope,...record}:null;
 },familyMarketOffice));
 const start=()=>createFamilyVehicleRuntime({site:bank,manifestId:'test',channels},familyRuntimeAuthority);
 const publish=(kind='playerOrder',ordinal=m.ordinal,receipt=files[kind]?.receipt)=>
  start().service.apply(env,{kind,receipt,ordinal});
 const handle=createFamilyFinance({bank,manifestId:'test',readPeers:async()=>[]},familyFinanceAuthority);
 const call=(ref,extra={})=>handle(new Request(origin+familyFinancePath,{
  ...(ref?{method:'POST',body:JSON.stringify({actionRef:ref,...extra})}:{}),
  headers:{cookie,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json',origin}
 }),env);
 const read=()=>env.XILE_DB.prepare(`SELECT u.balance wallet,b.deposit,
  (SELECT count(*) FROM bank_events) events,(SELECT count(*) FROM bank_loans) loans,
  (SELECT count(*) FROM world63_family_bank_cars_v1) liens,
  (SELECT count(*) FROM world63_family_stock_sales_v1) stock,
  (SELECT count(*) FROM bank_loan_payments) payments,(SELECT count(*) FROM world63_family_bank_payments_v1) posted,
  (SELECT count(*) FROM bank_loans WHERE closed_at IS NULL) active,
  (SELECT paid FROM bank_loans) paid,json_extract(e.body,'$.caravan.vehicleInstanceId') car
  FROM users u JOIN bank_accounts b ON b.user_id=u.id JOIN society_entities e ON e.entity_id=u.id AND e.kind='people'
  WHERE u.id=?`).bind(uid).first();
 return {...s,proof,handle,call,read,q,m,bank,total,files,start,publish};
}
