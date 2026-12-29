// Real-source nationwide isolation. Exact original sealed opening and source
// roster inputs; synthetic clock advances one model hour, not actual production time.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fingerprint} from '../current-national-model-baseline/current-phase-owner.mjs';
import {verifyCurrentOpening} from '../current-national-model-baseline/current-phase-opening-adapter.mjs';
import {createCurrentDistrictEconomy,currentEconomicEventAuthority as A,summarizeCurrentDistrictEconomicReceipts} from './events.mjs';
const rawBundle=readFileSync(process.env.MODEL_FIXTURE+'/model-build/national-life.mjs');
assert.equal(await fingerprint(rawBundle),'33373dd3a8cbb6965150fccdc14713cc9b27b801c892afae42d2900ea19616a1');
// Exact original signed offline model, not a potentially changed repo roster.
const original=rawBundle.toString('utf8')+'\nexport{Lg as openingRoster,x8 as planWorksites,n5 as routeFor,E2 as entryStatus,j0 as resting,i1 as child,c1 as senior,C1 as wage,m1 as originalShiftMs};';
const {openingRoster,child,senior,resting,entryStatus,wage,planWorksites,routeFor,originalShiftMs}=await import('data:text/javascript;base64,'+Buffer.from(original).toString('base64'));
assert.equal(originalShiftMs,4*3600000);
const f=process.env.OPENING_FIXTURE,src=process.env.MODEL_FIXTURE+'/inputs',m=JSON.parse(readFileSync(f+'/manifest.json')),catalogue=readFileSync(src+'/catalogue.json'),cat=JSON.parse(catalogue);
assert.equal(await fingerprint(catalogue),m.sourceRoot);
const {manifestHash,...body}=m;assert.equal(manifestHash,'14a52b8fcea05c90ed7c5f77304d81d873c48381b4f79e1aab7601a84435dcfd');assert.equal(await fingerprint(new TextEncoder().encode(JSON.stringify(body))),manifestHash);
const roster={openingRoster,child,senior,resting,entryStatus,planWorksites,routeFor},[epochId,epoch,,opening]=m.anchor,through=opening+(process.env.COMPACT_BENCHMARK==='1'?4:1)*3600000;
const compact=process.env.COMPACT_BENCHMARK==='1';
const {compactCurrentEconomicCheckpoint,restoreCompactCurrentEconomicCheckpoint,compactEconomicAuthority}=await import('./compact-checkpoint.mjs');
let compactMetrics={rawBytes:0,storedBytes:0,newBytes:0,newPuts:0,openingRefs:0,zeroRefs:0,reused:0,parts:0,manifestBytes:0,headBytes:0};
const clock=async()=>({ok:true,source:'authoritative-anonymous-model-elapsed-v1',epochId,epochAt:epoch,elapsedWorldMs:through-epoch,clockRevision:1,motionMs:123456,rate:1.5,paused:false,formalWrites:0,clockWrites:0,authorizesPay:false});
const receipts=[];let pop=0,households=0,posts=0,initialCash=0,initialFunds=0,started=Date.now();
for(const [i,entry] of m.entries.entries()){
 const row=cat.rows[i],sourceBytes=readFileSync(src+'/districts/'+entry.district+'.json'),compressed=readFileSync(f+'/'+entry.sha+'.gz');
 // Capture the exact verifier-owned roster once; do not reconstruct the same
 // expensive verified district twice. The verifier assigns site plan to it
 // and independently checks the original opening static proof.
 let book;const captureRoster={...roster,planWorksites(d,b){book=b;return planWorksites(d,b)}};
 const v=await verifyCurrentOpening({manifest:m,entry,row,sourceBytes,compressed,roster:captureRoster,epoch,openingWorldMs:opening});assert(book?.sites);
 const make=checkpoint=>createCurrentDistrictEconomy({verifiedOpening:v,book,wage,readModelClock:clock,checkpoint},A);
 const owner=await make(),before=owner.inspect(),r=await owner.advance({expectedSequence:0,through});
 assert.equal(r.actualWages,null);assert.equal(r.actualPurchases,null);assert.equal(r.actualRent,null);assert.equal(r.marketSourceHash,null);
 assert.equal(r.events.shoppingModelSpent,0);assert.equal(r.events.rentModelPaid,0);
 assert.equal(before.householdCash+before.businessFunds,r.closingModelHouseholdCash+r.closingModelBusinessFunds);
 assert.equal(before.businessFunds-r.closingModelBusinessFunds,r.events.wageModelPaid);
 assert.equal(r.closingModelHouseholdCash-before.householdCash,r.events.wageModelPaid);
 if(i===0){const cp=await owner.exportPrivateCheckpoint(),restored=await make(cp);assert.equal(restored.inspect().digest,r.digest);assert.equal((await restored.advance({expectedSequence:0,through})).replayed,true)}
 if(compact){
 const cp=await owner.exportPrivateCheckpoint(),q=await compactCurrentEconomicCheckpoint({checkpoint:cp,verifiedOpening:v},compactEconomicAuthority);
 for(const k of Object.keys(q.metrics))compactMetrics[k]+=q.metrics[k];
 compactMetrics.manifestBytes+=new TextEncoder().encode(JSON.stringify(q.manifest)).length;
 // Exact candidate head payload, separate from existing raw archive head.
 const head={kind:'current-model-economic-compact-head-v1',modelOnly:true,formalWrites:0,manifestHash,openingSha:entry.sha,district:entry.district,sequence:r.sequence,through,stateDigest:r.digest,compactManifestSha:q.manifest.manifestSha,parent:r.parent};compactMetrics.headBytes+=new TextEncoder().encode(JSON.stringify(head)).length;
 // Verify full lossless restore on actual first, largest, and smallest samples.
 if(i===0||entry.people===Math.max(...m.entries.map(x=>x.people))||entry.people===Math.min(...m.entries.map(x=>x.people))){
 const restored=await restoreCompactCurrentEconomicCheckpoint({manifest:q.manifest,verifiedOpening:v,getPart:async sha=>q.objects.get(sha)},compactEconomicAuthority);assert.equal(restored.sha,cp.sha);
 console.log(JSON.stringify({sample:entry.district,people:entry.people,...q.metrics}));
 }
 }
 receipts.push(r);pop+=row.population;households+=row.households;posts+=row.employed;initialCash+=before.householdCash;initialFunds+=before.businessFunds;
 if(i%32===31||i===295)console.log(JSON.stringify({districts:i+1,pop,households,posts,compactMetrics:compact?compactMetrics:null,ms:Date.now()-started}));
}
const n=await summarizeCurrentDistrictEconomicReceipts({manifest:m,receipts,from:opening,through},A);
assert.equal(pop,25000000);assert.equal(households,13227834);assert.equal(initialCash+initialFunds,n.closingModelHouseholdCash+n.closingModelBusinessFunds);
assert.equal(initialFunds-n.closingModelBusinessFunds,n.events.wageModelPaid);
assert.equal(n.closingModelHouseholdCash-initialCash,n.events.wageModelPaid);
console.log(JSON.stringify({pop,households,posts,initialCash,initialFunds,ms:Date.now()-started,compactMetrics:compact?compactMetrics:null,...n}));
