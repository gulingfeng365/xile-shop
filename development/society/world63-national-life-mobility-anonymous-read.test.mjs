// Contract-only positive envelope built from prior actual isolated #1538
// national model aggregate counters. The trusted seal callback is a test
// fixture, not an actual production or original archive acceptance.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import {anonymousMobilityReadAuthority as auth,createAnonymousMobilityReader,createOriginalMobilitySealReader} from './world63-national-life-mobility-anonymous-read.mjs';
import {lifeCalendar,lifeNamespace} from './world63-national-life-report.mjs';
import {fingerprint} from './world63-national-life-checkpoint.mjs';
const root='a3bdaddd5a666f73c5cdba4efb56d01e1c54ac7963c0fdddf28e76d4882221e5',seal='3d0c472f6c42fd2a69e8eb0d84c16bb26fc8b8ae0d651cf00264f69805aa2820',
 reportHash='4afa63ac5b0ba25b7d6613db2fb9b3c08cbd5e0361bab397790e0a8e97e0141a';
const q={root,epochId:'national-initial-world.formal.v2',epochAt:1699804800000,worldVersion:1,worldMs:1700064000000};
const anchor={verifiedOriginalSeal:true,modelOnly:true,formal:false,...q,day:2,through:lifeCalendar(q.epochAt,q.worldMs).start+2*86400000,seal,reportHash,
 population:25000000,households:13227834,worked:10667633,commuteLegs:21335266,busRiders:8820};
const encode=x=>new TextEncoder().encode(JSON.stringify(x)),hex=x=>Buffer.from(x).toString('hex');
const path='national-life-mobility-overlay-v1/'+q.epochId+'/'+q.epochAt+'/'+root+'/'+seal+'/complete';
const groups=[
 ['低收入',2391599,394666,2001840,378831],['中低收入',2279796,796610,1495335,743054],['中等收入',4617650,2789767,1921805,2750650],
 ['中高收入',1916108,1520539,485717,1519421],['高收入',1871217,1798799,256967,1789851],['极高收入',151464,175470,9882,181564]];
function body(){
 // Prior isolated aggregate totals were actual. Per-group operability
 // below is a synthetic contract-only allocation, never a published result.
 let prior=0,unfunded=0;
 const byIncome=groups.map(([group,households,scenarioVehicles,noCarHouseholds,scenarioTransportAllocation])=>{
  prior+=scenarioVehicles;const through=Math.floor(prior*696636/7475851),unfundedUpkeepVehicles=through-unfunded;unfunded=through;
  const twoCarHouseholds=scenarioVehicles-(households-noCarHouseholds),oneCarHouseholds=households-noCarHouseholds-twoCarHouseholds;
  return {group,households,noCarHouseholds,oneCarHouseholds,twoCarHouseholds,scenarioVehicles,scenarioOperableVehicles:scenarioVehicles-unfundedUpkeepVehicles,unfundedUpkeepVehicles,scenarioTransportAllocation}
 });
 return {modelOnly:true,counterfactual:true,formalIdentityLink:false,actualRegisteredVehicles:null,actualDriverLicences:null,actualParkingRights:null,
  actualCarJourneys:null,formalBudget:null,formalDebit:0,writes:0,authorizesAssets:false,authorizesMovement:false,authorizesPurchase:false,authorizesParking:false,actualAssignment:false,
  source:'sealed-household-mobility-national-overlay-v1',sourceRoot:root,sourceSeal:seal,sourceDay:2,policy:'national-life-household-mobility-overlay-v1',
  incomeBasis:'opening-calibration-provisional-stock-and-observed-period-daily-income',completeMonth:false,monthlyStockAvailable:false,observedIncomeDays:2,referenceMedian:528,
  moneyUnit:'legacy-model-unit',capitalBasis:'assumed-opening-stock-scenario-no-cash-debit',originalCashUnchanged:true,households:13227834,people:25000000,adults:19176433,
  tenureUnknownHouseholds:13227834,noCarHouseholds:6171546,oneCarHouseholds:6636725,twoCarHouseholds:419563,scenarioVehicles:7475851,assumedCapitalValue:61057990752,
  originalPeriodIncome:446347870,originalClosingCash:2478804455,originalWorked:10667633,originalBusLegs:17640,originalWalkLegs:21317626,
  scenarioCarLegsFromExactBus:4180,scenarioCarLegsFromAggregateLongWalk:579976,scenarioBusLegs:13460,scenarioWalkLegs:20737650,scenarioCarLegs:584156,
  originalCommuteLegs:21335266,scenarioOperableVehicles:6779215,scenarioUpkeepAllocation:6779215,scenarioVariableTripAllocation:584156,
  scenarioTransportAllocation:7363371,protectedCash:440694403,hypotheticalUnallocatedCash:2030746681,unfundedUpkeepVehicles:696636,
  longWalkAllocatedWorkers:289988,sourceLongWalkCapacityWorkers:599746,originalWalkInference:'settlement-flow-quota-not-individual-route',
  scenarioTransportRecipient:'hypothetical-mobility-business-not-original-firm',byIncome,
  districts:Array.from({length:296},(_,i)=>({district:'synthetic-cache-contract-'+i,digest:createHash('sha256').update('fixture-'+i).digest('hex')})),
  privateMarker:'never exposed even if present in an authenticated future owner envelope'}
}
async function fixture(){
 const raw=crypto.getRandomValues(new Uint8Array(32)),algorithm={name:'HMAC',hash:'SHA-256'};
 const sign=await crypto.subtle.importKey('raw',raw,algorithm,false,['sign']),verify=await crypto.subtle.importKey('raw',raw,algorithm,false,['verify']);
 let original=anchor,after=null,reads=0,active=true,cacheObject;
 const cache={get:async key=>{assert.equal(key,path);reads++;return cacheObject},put(){throw Error('read-only route attempted write')}};
 const file=async b=>({size:b.length,customMetadata:{digest:await fingerprint(b)},arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)});
 const publish=async v=>{const payload={...v,overlayDigest:await fingerprint(encode(v))},mac=hex(await crypto.subtle.sign('HMAC',sign,encode(['mobility-cache-envelope-v1',path,payload])));
  cacheObject=await file(encode({body:payload,mac}));return {payload,mac}};
 const trusted=Object.assign(async(_q,a)=>{assert.equal(a,auth);return original},{recheck:async(_q,expected,a)=>{assert.equal(a,auth);return JSON.stringify(after??original)===JSON.stringify(expected)}});
 const opts={enabled:true,cache,key:verify,root,readVerifiedSeal:trusted};
 await publish(body());
 return {opts,sign,verify,publish,file,get reads(){return reads},setOriginal(v){original=v},setAfter(v){after=v},setObject(v){cacheObject=v},reader:()=>createAnonymousMobilityReader(opts,auth)}
}
test('verify-only private anonymous read, exact modeled conservation, explicit absence of formal title, whitelist and one cache read',async()=>{
 const f=await fixture(),reader=f.reader();assert.ok(reader);
 const v=await reader.read(q,auth);assert.ok(v);assert.equal(f.reads,1);
 assert.equal(v.population,25000000);assert.equal(v.households,13227834);assert.equal(v.stock.scenarioVehicles,7475851);assert.equal(v.stock.noCarHouseholds,6171546);
 assert.equal(v.actualRegisteredVehicles,null);assert.equal(v.actualDriverLicences,null);assert.equal(v.formalDebit,0);assert.equal(v.authorizesAssets,false);
 assert.equal(v.scenarioCost.notGDP,true);assert.equal(v.scenarioCost.notActualHouseholdSpending,true);assert.equal(v.commute.originalTotalLegs,21335266);
 assert.equal(v.commute.scenarioCarLegs+v.commute.scenarioBusLegs+v.commute.scenarioWalkLegs,v.commute.originalTotalLegs);
 assert.equal(v.byIncome.length,6);assert.equal(v.byIncome.reduce((n,g)=>n+g.scenarioVehicles,0),v.stock.scenarioVehicles);
 assert.doesNotMatch(JSON.stringify(v),/privateMarker|districts|synthetic-cache-contract|originalClosingCash|protectedCash|hypotheticalUnallocatedCash|scenarioTransportRecipient/);
 assert.equal(createAnonymousMobilityReader({...f.opts,key:f.sign},auth),null);
 assert.equal(createAnonymousMobilityReader({...f.opts,enabled:false},auth),null);
 assert.equal(await reader.read({...q,household:'test'},auth),null);assert.equal(await reader.read({...q,district:'test'},auth),null);assert.equal(await reader.read(q,Symbol()),null);
 assert.equal(f.reads,1)
});
test('wrong original source, missing seal, altered cache body/hash/signature, changed seal and invalid modeled budget all withhold',async()=>{
 const f=await fixture(),reader=f.reader();
 f.setOriginal(null);assert.equal(await reader.read(q,auth),null);assert.equal(f.reads,0);
 f.setOriginal({...anchor,root:'f'.repeat(64)});assert.equal(await reader.read(q,auth),null);assert.equal(f.reads,0);
 f.setOriginal(anchor);
 const {payload,mac}=await f.publish(body());f.setObject(await f.file(encode({body:{...payload,scenarioVehicles:payload.scenarioVehicles+1},mac})));
 assert.equal(await reader.read(q,auth),null);
 await f.publish({...body(),scenarioTransportAllocation:7363372});assert.equal(await reader.read(q,auth),null);
 const ok=await f.publish(body());f.setObject(await f.file(encode({body:ok.payload,mac:'0'.repeat(64)})));assert.equal(await reader.read(q,auth),null);
 await f.publish(body());f.setAfter({...anchor,seal:'e'.repeat(64)});assert.equal(await reader.read(q,auth),null);
});
test('real original verifier refuses before national seal and never requests individual checkpoint',async()=>{
 const touched=[],clock=async()=>({ok:true,source:'formal-committed-processed-clock-v1',epochId:q.epochId,epochAt:q.epochAt,worldVersion:q.worldVersion,processedWorldMs:q.worldMs});
 const archive={get:async k=>{touched.push(k);assert.equal(k,lifeNamespace(q,root)+'progress');return null}};
 const original=createOriginalMobilitySealReader({enabled:true,archive,readClock:clock,root,epochId:q.epochId,epochAt:q.epochAt},auth);
 assert.ok(original);assert.equal(await original(q,auth),null);assert.equal(touched.length,1);
 const f=await fixture(),reader=createAnonymousMobilityReader({...f.opts,readVerifiedSeal:original},auth);
 assert.equal(await reader.read(q,auth),null);assert.equal(f.reads,0);
 // If genuine local original largest checkpoint is supplied, its presence
 // cannot create a national seal or cause the reader to request it.
 if(process.env.WORLD63_MOBILITY_LARGEST_CHECKPOINT){const bytes=fs.readFileSync(process.env.WORLD63_MOBILITY_LARGEST_CHECKPOINT);assert.equal(createHash('sha256').update(bytes).digest('hex'),'becbbf5a3e99a19b003720f63649e2f740ec53d6c463867a5794e1514a9383d0')}
 assert.ok(touched.every(k=>k.endsWith('/progress')))
});
