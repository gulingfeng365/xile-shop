import fs from 'node:fs';import pathMod from 'node:path';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';import test from 'node:test';import {pathToFileURL} from 'node:url';
import {lifeCalendar} from './world63-national-life-report.mjs';import {fingerprint} from './world63-national-life-checkpoint.mjs';
// Positive envelope is a contract-only fixture, not an actual original sealed day.
test('Workerd anonymous mobility read contract, no formal assets or original pre-seal cache access',{skip:!process.env.MINIFLARE_PACKAGE},async()=>{
 const {Miniflare}=await import(pathToFileURL(pathMod.resolve(process.env.MINIFLARE_PACKAGE)));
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

const keyBytes=crypto.getRandomValues(new Uint8Array(32)),key=await crypto.subtle.importKey('raw',keyBytes,{name:'HMAC',hash:'SHA-256'},false,['sign']);
const payload=body();payload.overlayDigest=await fingerprint(encode(payload));
const mac=hex(await crypto.subtle.sign('HMAC',key,encode(['mobility-cache-envelope-v1',path,payload]))),envelope={body:payload,mac};
const ref=pathMod.resolve(import.meta.dirname,'../..')+'/',mDir=import.meta.dirname+'/',candidate=new Map([[mDir+'world63-national-life-mobility-anonymous-read.mjs',fs.readFileSync(mDir+'world63-national-life-mobility-anonymous-read.mjs','utf8')],[mDir+'mobility-anonymous-read-entry.mjs',"import {anonymousMobilityReadAuthority as auth,createAnonymousMobilityReader,createOriginalMobilitySealReader} from './world63-national-life-mobility-anonymous-read.mjs';\nimport {fingerprint} from './world63-national-life-checkpoint.mjs';\nimport {lifeNamespace} from './world63-national-life-report.mjs';\nconst encode=x=>new TextEncoder().encode(JSON.stringify(x));\nexport default {async fetch(req){\n const {q,anchor,envelope,keyBytes,mode}=await req.json(),key=await crypto.subtle.importKey('raw',Uint8Array.from(keyBytes),{name:'HMAC',hash:'SHA-256'},false,['verify']);\n let cacheReads=0,sourceReads=0;const bytes=encode(envelope),expected='national-life-mobility-overlay-v1/'+q.epochId+'/'+q.epochAt+'/'+q.root+'/'+anchor.seal+'/complete';\n const cache={async get(k){if(k!==expected)throw Error('bad cache path');cacheReads++;return {size:bytes.length,customMetadata:{digest:await fingerprint(bytes)},arrayBuffer:async()=>bytes.buffer}},put(){throw Error('write forbidden')}};\n const read=mode==='no-seal'?createOriginalMobilitySealReader({enabled:true,root:q.root,epochId:q.epochId,epochAt:q.epochAt,\n  readClock:async()=>({ok:true,source:'formal-committed-processed-clock-v1',epochId:q.epochId,epochAt:q.epochAt,worldVersion:q.worldVersion,processedWorldMs:q.worldMs}),\n  archive:{get:async k=>{if(k!==lifeNamespace(q,q.root)+'progress')throw Error('private source read');sourceReads++;return null}}},auth):\n  Object.assign(async()=>anchor,{recheck:async(_q,s)=>mode!=='stale'&&s.seal===anchor.seal});\n const reader=createAnonymousMobilityReader({enabled:true,cache,key,root:q.root,readVerifiedSeal:read},auth);\n const mobility=await reader.read(q,auth);return Response.json({mobility,cacheReads,sourceReads,fixtureOnly:true});\n}}"]]);
const modules=[],seen=new Set();function add(p){p=pathMod.normalize(p);if(seen.has(p))return;seen.add(p);const s=candidate.get(p)??fs.readFileSync(p,'utf8');modules.push({type:'ESModule',path:p,contents:s});for(const m of s.matchAll(/(?:^|\n)\s*(?:import|export)\s+[^;]*?\sfrom\s*['"]([^'"]+)['"]/g)){assert.ok(m[1].startsWith('.'));add(pathMod.resolve(pathMod.dirname(p),m[1]))}}
add(mDir+'mobility-anonymous-read-entry.mjs');
const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modulesRoot:ref,modules});
const memory=()=>execFileSync('ps',['-eo','pid,ppid,comm'],{encoding:'utf8'}).split('\n').map(x=>x.trim().split(/\s+/)).filter(([pid,ppid,cmd])=>+ppid===process.pid&&cmd==='workerd').map(([pid])=>{const s=fs.readFileSync('/proc/'+pid+'/status','utf8');return {rss:Number(s.match(/VmRSS:\s+(\d+)/)?.[1]),peak:Number(s.match(/VmHWM:\s+(\d+)/)?.[1])}});
try{await mf.ready;const before=memory(),start=performance.now(),call=async(mode,env=envelope)=>{const r=await mf.dispatchFetch('https://life.invalid/',{method:'POST',body:JSON.stringify({q,anchor,envelope:env,keyBytes:[...keyBytes],mode})});assert.equal(r.status,200);return r.json()};
 const good=await call('fixture');assert.equal(good.cacheReads,1);assert.equal(good.sourceReads,0);assert.equal(good.mobility.stock.scenarioVehicles,7475851);assert.equal(good.mobility.actualRegisteredVehicles,null);assert.doesNotMatch(JSON.stringify(good.mobility),/privateMarker|districts|originalClosingCash|protectedCash/);
 const firstMs=Math.round(performance.now()-start),bad=await call('fixture',{body:payload,mac:'0'.repeat(64)});assert.equal(bad.mobility,null);
 const stale=await call('stale');assert.equal(stale.mobility,null);
 const no=await call('no-seal');assert.equal(no.mobility,null);assert.equal(no.cacheReads,0);assert.equal(no.sourceReads,1);
 console.log('actual Workerd anonymous reader contract',JSON.stringify({positiveFixture:true,negativeSignature:true,staleSealDenied:true,actualOriginalVerifierNoSealDenied:true,modules:modules.length,firstMs,cacheBytes:encode(envelope).length,processBefore:before,processAfter:memory(),formal:false}));
}finally{await mf.dispose()}

});
