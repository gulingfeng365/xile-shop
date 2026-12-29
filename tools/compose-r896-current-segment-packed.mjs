// Offline only; reuse exact R896 packed original implementations without
// changing the active original module or adding 39 unpacked source modules.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
const hash=s=>createHash('sha256').update(s).digest('hex');
export const exact=Object.freeze({packed:'5e68ea8e48e57e2651d411a2dfcb413a1dfaafb5fb1bf822d80ff7ddc96e2c6e',epochBlob:'9c2b7288ac07a70cb849137fa07d5a0459f58207',hostBlob:'c037a84bdee36118cfa2045f01a0ba88efbcf67d'});
const blob=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
const strip=s=>{const x=s.replace(/^import .*?;\n/gm,'').replace(/^export /gm,'');if(/^(?:import|export) /m.test(x))throw Error('unresolved source import/export');return x};
export function composeCurrentSegmentPacked(packed,epoch=readFileSync(new URL('../development/society/world63-pop-current-activity-epoch.mjs',import.meta.url),'utf8'),host=readFileSync(new URL('../development/society/world63-pop-current-activity-owner-runtime.mjs',import.meta.url),'utf8')){
 if(hash(packed)!==exact.packed||blob(epoch)!==exact.epochBlob||blob(host)!==exact.hostBlob)throw Error('exact R896 or #1627 source mismatch');
 const aliases=['function b1({c38:','var a2=Symbol("independently approved synthetic population state owner")','function r5({initializationDeploymentApproval:','function b4(e,t,i){let a=new Map','function O3(e,{dual:t=!1}={})','function x(){return{definition:','X2="formal-population-daily-activity-v1",D4="formal-initial-synthetic-activity-baseline-v1",E2=2*36e5','createSelectedCompactSceneActivityReader({loadC38,createState:b1,stateAuthority:a2,createScheduler:M3,activityAuthority:W2,modelDailyActivity:F1'];
 if(aliases.some(a=>packed.split(a).length!==2))throw Error('packed alias mismatch');
 // R896's packed b1 predates the grouped read in the later original
 // initializer source. Reuse the EXACT original per-lane projection byte
 // slice inside a separate adapter; no original packed byte is changed.
 const begin='function b1({c38:',end='}var w3="formal-pop-initialization-control-v1"';
 const offset=packed.indexOf(begin),finish=packed.indexOf(end,offset);
 if(offset<0||finish<=offset||packed.split(end).length!==2)throw Error('exact original initializer boundary mismatch');
 const oldInitializer=packed.slice(offset,finish+1),start='p=I[0]?.results?.[0],_=I[1]?.results;',stop='}async function s(Y,n,N){if(N!==a2)return null;';
 if(oldInitializer.split(start).length!==2||oldInitializer.split(stop).length!==2)throw Error('exact original active projection boundary mismatch');
 const projection=oldInitializer.slice(oldInitializer.indexOf(start),oldInitializer.indexOf(stop));
 const originalQuery='N.prepare(q0).bind(n.receiptId),N.prepare(Z0).bind(n.receiptId)';
 if(!oldInitializer.includes(originalQuery)||!projection.includes('await t1(p,n)')||!projection.includes('await C2(p,p,p)')||!projection.includes('currentOverlayDigest:C')||!projection.endsWith('rightsAuthority:!1}'))throw Error('exact original grouped proof anchors mismatch');
 const grouped='async function __r896OriginalProjectActiveState(n,I){let '+projection+'}\n'+
 'function __r896OriginalGroupedInitializer(config={}){const e=config.c38,original=b1(config),pins=["epochId","epochAt","manifestId","sourceIdentityRoot","allocationHash","baseRangePlanHash","appendTrancheId"];async function readInitializedPartitions(Y,qs,authority){if(authority!==a2||!Array.isArray(qs)||qs.length<2||qs.length>3||!qs.every(n=>T1(n)&&pins.every(k=>n[k]===qs[0][k]))||new Set(qs.map(n=>n.receiptId)).size!==qs.length||!e||!Y?.XILE_DB?.batch)return null;try{const N=Y.XILE_DB;if(!await O1(e,Y,qs[0]))return null;const rows=await N.batch(qs.flatMap(n=>[N.prepare(q0).bind(n.receiptId),N.prepare(Z0).bind(n.receiptId)]));if(!Array.isArray(rows)||rows.length!==qs.length*2)return null;const lanes=await Promise.all(qs.map((n,i)=>__r896OriginalProjectActiveState(n,rows.slice(i*2,i*2+2))));return lanes.every(Boolean)?lanes:null}catch{return null}}return Object.freeze({...original,readInitializedPartitions})}\n';

 // Use a separate module copy, original is untouched. Only these existing
 // original owner/clock/policy implementations bind the added source logic.
 const add='\nconst __r896NewCurrentSegment=(()=>{const measurePopulationPartition=b4,ACTIVITY_MAX_STEP_MS=E2,ACTIVITY_STATE_POLICY=D4,ACTIVITY_POLICY=X2,populationIndexInfo=x,admittedWorldClock=O3;\n'+strip(epoch)+'\nreturn {createCurrentModelSegmentOwner,currentSegmentAuthority,currentSegmentScopeDigest,CURRENT_SEGMENT_MODE};})();\nconst __r896NewCurrentSegmentHost=(()=>{'+grouped+'const createFormalPopulationStateInitializer=__r896OriginalGroupedInitializer,formalPopulationStateAuthority=a2,createActivityInitializationJobVerifier=r5;const {createCurrentModelSegmentOwner,currentSegmentAuthority,currentSegmentScopeDigest,CURRENT_SEGMENT_MODE}=__r896NewCurrentSegment;\n'+strip(host)+'\nreturn {createCurrentModelSegmentRuntime};})();\nexport const createCurrentModelSegmentRuntime=__r896NewCurrentSegmentHost.createCurrentModelSegmentRuntime;\n';
 const source=packed+add;if(source.slice(0,packed.length)!==packed)throw Error('actual packed baseline changed');
 return {source,sha256:hash(source),bytes:Buffer.byteLength(source),sourceOnly:true};
}
