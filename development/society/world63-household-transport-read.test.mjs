import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sandbox} from './preview.mjs';
import {createHouseholdTransportReader as setup} from './world63-household-transport-read.mjs';

const epoch='national-initial-world.formal.v2', cid='isolated-cid-19', permission=Symbol('internal-test');
function fixture(t,{formalCid=cid}={}){
 const {db,XILE_DB}=sandbox(':memory:');t.after(()=>db.close());
 db.exec(`
 INSERT INTO society_receipts VALUES ('','national-initial-world.formal.v1','initial-national-world',0,1,9);
 INSERT INTO society_world VALUES (1,1,'{"format":2}');
 INSERT INTO society_receipts VALUES ('','national-initial-world.formal.v2','initial-national-world',0,2,10);
 UPDATE society_world SET version=2 WHERE singleton=1;
 `);
 db.prepare("INSERT INTO society_entities VALUES ('npcs','19',2,?)")
  .run(JSON.stringify({household:7,name:'宋子涵',funds:90000,cid:formalCid}));
 let count=0;
 const providers={db:XILE_DB,authorize:c=>c===permission?{scope:'npc-household-transport-read',actorId:'civic-19',epoch}:null,
  membership:async p=>(count++,{...p,active:true,transportBudgetAccess:true,householdId:'isolated-household-A',
   membershipRef:'link-proof-2',membershipRevision:2}),
  ledger:async p=>(count++,{...p,complete:true,periodKind:'month',currency:'federation-game-credit',ledgerRef:'settled-book-2',
   closedPeriod:'observed-month-12',revision:12,liquidCash:100000,protectedReserve:10000,realizedIncome:6900,
   essentialPayments:3400,ongoingFleetCost:700}),
  mobility:async p=>{
   count++;
   assert.deepEqual(Object.keys(p).sort(),['cid','epoch','householdId','worldRevision']);
   return {...p,need:{slot:'two-closing-shifts',serviceRef:'closed-transit-observation',requiredTrips:20,
    tripsCoveredByCurrentFleet:0,tripsCoveredByAlternatives:8,monthlyAlternativeCost:950},
    offers:[{quoteRef:'current-quote-1',unitId:'isolated-staged-car',bayRightRef:'isolated-car-right',
     operatingEstimateRef:'maintenance-receipts',condition:'used',stockVerified:true,rightVerified:true,
     total:31123,monthlyOwnershipCost:624}]}
  }};
 return {db,providers,calls:()=>count};
}
test('unauthorized capability and official-style numeric scene household fail before any private provider lookup',async t=>{
 const {db,providers,calls}=fixture(t,{formalCid:null});
 const read=setup(providers),before=db.prepare('SELECT total_changes() AS n').get().n;
 assert.equal((await read('civic-19')).reason,'not-authorized');
 assert.equal((await read(permission)).reason,'no-authoritative-npc-identity');
 assert.equal(calls(),0);assert.equal(db.prepare('SELECT total_changes() AS n').get().n,before);
});

test('a protected exact household reader uses closed ledger and mobility evidence but exposes no private facts or order',async t=>{
 const {db,providers,calls}=fixture(t),before=db.prepare('SELECT total_changes() AS n').get().n;
 const result=await setup(providers)(permission);
 assert.deepEqual(result,{status:'candidate-only',epoch,worldRevision:2,membershipRevision:2,budgetRevision:12,
  necessitySlot:'two-closing-shifts',quoteRef:'current-quote-1',vehicleId:'isolated-staged-car',condition:'used'});
 assert.equal(calls(),3);
 assert.equal(db.prepare('SELECT total_changes() AS n').get().n,before);
 for(const value of [100000,31123,'宋子涵',cid,'isolated-household-A','isolated-car-right'])
  assert.equal(JSON.stringify(result).includes(String(value)),false);
});

test('membership from another record, incomplete budget, insufficient funds and changed world all fail closed',async t=>{
 const {db,providers}=fixture(t);
 const check=override=>setup({...providers,...override})(permission);
 assert.equal((await check({membership:async p=>({...await providers.membership(p),entityId:'20'})})).reason,'unverified-household-membership');
 assert.equal((await check({ledger:async p=>({...await providers.ledger(p),complete:false})})).reason,'unverified-household-ledger');
 assert.equal((await check({ledger:async p=>({...await providers.ledger(p),liquidCash:11000})})).reason,'no-affordable-verified-car-and-bay');
 assert.equal((await check({mobility:async p=>{
  db.exec('UPDATE society_world SET version=3 WHERE singleton=1');return providers.mobility(p)
 }})).reason,'world-changed-during-read');
});
