// True source model food-pool isolated staging. Exact original packed model,
// verified original opening, actual v3 simulated elapsed wage-work receipt proof.
// This is a one-window combined-stage candidate; no formal/model production CAS.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fingerprint} from '../current-national-model-baseline/current-phase-owner.mjs';
import {verifyCurrentOpening} from '../current-national-model-baseline/current-phase-opening-adapter.mjs';
import {createCurrentDistrictEconomy,currentEconomicEventAuthority,privateEconomicReceiptAuthority} from '../current-economic-events/events.mjs';
import {createOpeningFoodPool,createFoodAccountStage,currentFoodPoolAuthority as A} from './food-pool.mjs';
const model=process.env.MODEL_FIXTURE,f=process.env.OPENING_FIXTURE,rawModel=readFileSync(model+'/model-build/national-life.mjs');
assert.equal(await fingerprint(rawModel),'33373dd3a8cbb6965150fccdc14713cc9b27b801c892afae42d2900ea19616a1');
const original=rawModel.toString('utf8')+'\nexport{Lg as openingRoster,x8 as planWorksites,n5 as routeFor,E2 as entryStatus,j0 as resting,i1 as child,c1 as senior,C1 as wage,m1 as originalShiftMs,v0 as quote,B8 as closePayroll};';
const roster=await import('data:text/javascript;base64,'+Buffer.from(original).toString('base64'));assert.equal(roster.originalShiftMs,4*3600000);
const m=JSON.parse(readFileSync(f+'/manifest.json')),catalogue=readFileSync(model+'/inputs/catalogue.json'),rows=JSON.parse(catalogue).rows;
assert.equal(await fingerprint(catalogue),m.sourceRoot);assert.equal(m.manifestHash,'14a52b8fcea05c90ed7c5f77304d81d873c48381b4f79e1aab7601a84435dcfd');
const {manifestHash,...body}=m;assert.equal(await fingerprint(new TextEncoder().encode(JSON.stringify(body))),manifestHash);
const entry=process.env.FOOD_REAL_DISTRICT?m.entries.find(x=>x.district===process.env.FOOD_REAL_DISTRICT):m.entries.reduce((a,b)=>a.people<b.people?a:b),row=rows.find(x=>x.district===entry.district),sourceBytes=readFileSync(model+'/inputs/districts/'+entry.district+'.json'),compressed=readFileSync(f+'/'+entry.sha+'.gz');
const [epochId,epoch,,opening]=m.anchor,through=opening+4*3600000;
let book;const capture={...roster,planWorksites(d,b){book=b;return roster.planWorksites(d,b)}};
const v=await verifyCurrentOpening({manifest:m,entry,row,sourceBytes,compressed,roster:capture,epoch,openingWorldMs:opening});assert(book);
const clock=async()=>({ok:true,source:'authoritative-anonymous-model-elapsed-v1',epochId,epochAt:epoch,elapsedWorldMs:through-epoch,clockRevision:1,motionMs:123456,rate:1.5,paused:false,formalWrites:0,clockWrites:0,authorizesPay:false});
const wageOwner=await createCurrentDistrictEconomy({verifiedOpening:v,book,wage:roster.wage,readModelClock:clock,retainPrivateRows:true},currentEconomicEventAuthority);
const r=await wageOwner.advance({expectedSequence:0,through}),proof=wageOwner.privateReceiptProof(privateEconomicReceiptAuthority),cp=await wageOwner.exportPrivateCheckpoint();
assert.equal(r.actualWages,null);assert.equal(r.wageNumeratorDenominator,roster.originalShiftMs);
let verify=()=>false;const pool=await createOpeningFoodPool({verifiedOpening:v,book,wage:roster.wage,quote:roster.quote,closePayroll:roster.closePayroll,verifyAccountStage:args=>verify(args),verifyCombinedCommit:async()=>false},A);
const stage=await createFoodAccountStage({checkpoint:cp,receipt:r,verifiedOpening:v,parentFoodDigest:pool.inspect().digest},A);verify=stage.verifyAccountStage;
const s=await pool.apply({expectedSequence:0,through,proof,accounts:stage.accounts});assert(s.ok);assert.equal(pool.inspect().sequence,0);
assert.equal(s.stockPacks+s.newPoolPurchasedPacks,v.header.openingModelInventory);assert.equal(s.newPoolConsumedServings+s.newPoolPantryServings,2*s.newPoolPurchasedPacks);
assert.equal(s.closingModelHouseholdCash+s.closingModelBusinessFunds+s.unallocatedModelRevenue,v.header.openingModelCash+v.header.openingModelBusinessFunds);
assert.equal(s.actualConsumption,null);assert.equal(s.actualSales,null);assert.equal(s.formalWrites,0);assert(s.events.sales<=s.events.retailServicePacksEarned);
const prepared=pool.exportPreparedState();assert.equal(prepared.foodDigest,s.digest);
await assert.rejects(()=>pool.commit({foodDigest:s.digest,accountStageDigest:s.privateStage.accountStageDigest,economicCombinedHead:'b'.repeat(64)}),/not verified/);assert.equal(pool.inspect().sequence,0);pool.discardUncommitted(s.digest);
const {privateStage,...safe}=s;console.log(JSON.stringify({district:entry.district,population:v.header.population,households:v.header.households,openingStock:v.header.openingModelInventory,actualVerifiedModelWageReceipt:{digest:r.eventDigest,modelPaid:r.events.wageModelPaid,events:r.events.wagePaidEvents},preparedOnly:true,...safe}));
