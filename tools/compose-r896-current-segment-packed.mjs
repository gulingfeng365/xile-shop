// Offline only; reuse exact R896 packed original implementations without
// changing the active original module or adding 39 unpacked source modules.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
const hash=s=>createHash('sha256').update(s).digest('hex');
export const exact=Object.freeze({packed:'5e68ea8e48e57e2651d411a2dfcb413a1dfaafb5fb1bf822d80ff7ddc96e2c6e',epochBlob:'1c97b03029b12111cf032d74771d45d726705a0c',hostBlob:'894b1d6f45530a9a5363f1115a6d198c7e3f169b'});
const blob=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
const strip=s=>{const x=s.replace(/^import .*?;\n/gm,'').replace(/^export /gm,'');if(/^(?:import|export) /m.test(x))throw Error('unresolved source import/export');return x};
export function composeCurrentSegmentPacked(packed,epoch=readFileSync(new URL('../development/society/world63-pop-current-activity-epoch.mjs',import.meta.url),'utf8'),host=readFileSync(new URL('../development/society/world63-pop-current-activity-owner-runtime.mjs',import.meta.url),'utf8')){
 if(hash(packed)!==exact.packed||blob(epoch)!==exact.epochBlob||blob(host)!==exact.hostBlob)throw Error('exact R896 or #1627 source mismatch');
 const aliases=['function b1({c38:','var a2=Symbol("independently approved synthetic population state owner")','function r5({initializationDeploymentApproval:','function b4(e,t,i){let a=new Map','function O3(e,{dual:t=!1}={})','function x(){return{definition:','X2="formal-population-daily-activity-v1",D4="formal-initial-synthetic-activity-baseline-v1",E2=2*36e5','createSelectedCompactSceneActivityReader({loadC38,createState:b1,stateAuthority:a2,createScheduler:M3,activityAuthority:W2,modelDailyActivity:F1'];
 if(aliases.some(a=>packed.split(a).length!==2))throw Error('packed alias mismatch');
 // Use a separate module copy, original is untouched. Only these existing
 // original owner/clock/policy implementations bind the added source logic.
 const add='\nconst __r896NewCurrentSegment=(()=>{const measurePopulationPartition=b4,ACTIVITY_MAX_STEP_MS=E2,ACTIVITY_STATE_POLICY=D4,ACTIVITY_POLICY=X2,populationIndexInfo=x,admittedWorldClock=O3;\n'+strip(epoch)+'\nreturn {createCurrentModelSegmentOwner,currentSegmentAuthority,currentSegmentScopeDigest,CURRENT_SEGMENT_MODE};})();\nconst __r896NewCurrentSegmentHost=(()=>{const createFormalPopulationStateInitializer=b1,formalPopulationStateAuthority=a2,createActivityInitializationJobVerifier=r5;const {createCurrentModelSegmentOwner,currentSegmentAuthority,currentSegmentScopeDigest,CURRENT_SEGMENT_MODE}=__r896NewCurrentSegment;\n'+strip(host)+'\nreturn {createCurrentModelSegmentRuntime};})();\nexport const createCurrentModelSegmentRuntime=__r896NewCurrentSegmentHost.createCurrentModelSegmentRuntime;\n';
 const source=packed+add;if(source.slice(0,packed.length)!==packed)throw Error('actual packed baseline changed');
 return {source,sha256:hash(source),bytes:Buffer.byteLength(source),sourceOnly:true};
}
