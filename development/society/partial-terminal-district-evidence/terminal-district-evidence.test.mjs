// Pure checksum tests with invented small metadata fixtures only. This never
// runs the game, model, worker, data owner, archive or production source.
import assert from 'node:assert/strict';
import {PARTIAL_DISTRICT_SOURCE as P,verifyTerminalDistrictEvidence,createTerminalDistrictProjection} from './terminal-district-evidence.mjs';
const enc=new TextEncoder(),dec=new TextDecoder(),json=x=>enc.encode(JSON.stringify(x)),parse=x=>JSON.parse(dec.decode(x));
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const H=x=>x.repeat(64),counts=n=>[n,...Array(11).fill(0)];
const roster=Array.from({length:296},(_,i)=>({district:'YD-TST-'+String(i).padStart(3,'0'),population:i===0?65537:i===295?25000000-65537-294*80000:80000}));
const first=roster[0],lastThrough=P.openingWorldMs+3600000,target=lastThrough+3600000;
const prior={kind:'anonymous-current-national-seal-v3',manifestHash:P.manifest,target:lastThrough,sequence:1,parent:P.manifest,population:25000000,
 counts:counts(25000000),districts:roster.map(x=>[x.district,H('a')]),modelOnly:true,formalWrites:0,financialEvents:0};
const district={kind:'anonymous-current-district-seal-v3',manifestHash:P.manifest,district:first.district,target,population:first.population,counts:counts(first.population),
 lanes:[[0,65536,2,H('b')],[65536,1,2,H('c')]],modelOnly:true,formalWrites:0,financialEvents:0};
const scope={epochId:P.epochId,epochAt:P.epochAt,worldVersion:2,topologyRevision:9,district:first.district,mapDigest:H('d'),worldMs:target+60000};
const clock={ok:true,source:'authoritative-anonymous-model-elapsed-v1',paused:false,epochAt:P.epochAt,elapsedWorldMs:target-P.epochAt+60000,rate:50};
async function fixture(){const previousNationalSeal=json(prior),districtSeal=json(district),
 h={kind:'anonymous-current-national-head-v3',manifestHash:P.manifest,target:lastThrough,sequence:1,digest:await sha(previousNationalSeal),modelOnly:true},
 run={kind:'anonymous-current-run-v1',manifestHash:P.manifest,status:'active',sequence:1,lastThrough,target,runId:await sha(json([P.manifest,1,lastThrough,target])),
 done:{[first.district]:{district:first.district,target,digest:await sha(districtSeal),population:first.population,counts:counts(first.population),modelOnly:true}}};
 return {coordinatorSha:P.coordinatorSha,sealerSha:P.sealerSha,roster:structuredClone(roster),scopeBefore:{...scope},scopeAfter:{...scope,worldMs:scope.worldMs+1},clockBefore:{...clock},clockAfter:{...clock,elapsedWorldMs:clock.elapsedWorldMs+1},runBefore:json(run),runAfter:json(run),headBefore:json(h),headAfter:json(h),previousNationalSeal,districtSeal}
}
const both=(e,k,fn)=>{const a=parse(e[k+'Before']);fn(a);e[k+'Before']=json(a);e[k+'After']=json(a)};
async function rewriteDistrict(e,fn){const d=parse(e.districtSeal);fn(d);e.districtSeal=json(d);const digest=await sha(e.districtSeal);both(e,'run',r=>r.done[first.district].digest=digest)}
async function rewriteParent(e,fn){const d=parse(e.previousNationalSeal);fn(d);e.previousNationalSeal=json(d);const digest=await sha(e.previousNationalSeal);both(e,'head',h=>h.digest=digest)}
let tests=0;
const ok=await verifyTerminalDistrictEvidence(await fixture());assert.ok(ok);assert.equal(ok.nationalSealed,false);assert.equal(ok.scopeAuthorized,false);assert.equal(ok.mayRender,false);
assert.equal(ok.routeVerified,false);assert.equal(ok.formalPresence,false);assert.equal(ok.lanes.length,2);assert.equal(createTerminalDistrictProjection(),null);tests++;
async function bad(fn){let e=await fixture();await fn(e);assert.equal(await verifyTerminalDistrictEvidence(e),null);tests++}
await bad(e=>e.coordinatorSha=H('1'));await bad(e=>e.sealerSha=H('1'));
await bad(e=>e.roster[1].district=e.roster[0].district);
await bad(e=>e.roster[1].population++);
await bad(e=>e.runAfter=json({...parse(e.runAfter),irrelevant:true}));
await bad(e=>e.headAfter=json({...parse(e.headAfter),target:lastThrough+1}));
await bad(e=>both(e,'run',r=>r.status='sealed'));
await bad(e=>both(e,'run',r=>r.runId=H('1')));
await bad(e=>both(e,'run',r=>r.sequence=2));
await bad(e=>both(e,'run',r=>r.done={}));
await bad(e=>both(e,'run',r=>r.done[first.district].target--));
await bad(e=>both(e,'run',r=>r.done[first.district].counts[0]--));
await bad(e=>both(e,'run',r=>r.done[first.district].modelOnly=false));
await bad(e=>e.districtSeal=json({...parse(e.districtSeal),modified:true}));
await bad(e=>rewriteDistrict(e,d=>d.lanes.pop()));
await bad(e=>rewriteDistrict(e,d=>d.lanes[1][0]--));
await bad(e=>rewriteDistrict(e,d=>d.lanes[1][3]=d.lanes[0][3]));
await bad(e=>rewriteDistrict(e,d=>d.financialEvents=1));
await bad(e=>rewriteDistrict(e,d=>d.district=roster[1].district));
await bad(e=>rewriteParent(e,d=>d.districts.pop()));
await bad(e=>rewriteParent(e,d=>d.parent=H('1')));
await bad(e=>rewriteParent(e,d=>d.sequence++));
await bad(e=>e.scopeAfter.mapDigest=H('2'));
await bad(e=>e.scopeAfter.district=roster[1].district);
await bad(e=>e.scopeAfter.worldVersion++);
await bad(e=>e.scopeAfter.epochAt++);
await bad(e=>e.scopeBefore.worldMs=target-1);
await bad(e=>e.scopeAfter.worldMs=target+300000);
await bad(e=>e.clockAfter.elapsedWorldMs=target-P.epochAt+300000);
await bad(e=>e.clockBefore.elapsedWorldMs=target-P.epochAt-1);
await bad(e=>e.clockAfter.paused=true);
await bad(e=>e.clockAfter.rate=1.5);
await bad(e=>e.clockBefore.source='display-calendar');
await bad(e=>e.scopeAfter.worldMs=e.scopeBefore.worldMs-1);
await bad(e=>e.clockAfter.elapsedWorldMs=e.clockBefore.elapsedWorldMs-1);
const edge=await fixture();edge.scopeAfter.worldMs=target+299999;edge.clockAfter.elapsedWorldMs=target-P.epochAt+299999;assert.ok(await verifyTerminalDistrictEvidence(edge));tests++;
console.log('PASS',tests,'pure positive/negative terminal district evidence cases; no authority/no game');
