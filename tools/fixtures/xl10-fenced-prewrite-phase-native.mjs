// Native JS extracted exact scheduler fault injection; no production calls or credentials.
// Run: node tools/fixtures/xl10-fenced-prewrite-phase-native.mjs <exact active 5e68ea… runtime file>
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {prepareQueueClaimTokenRuntime} from '../../development/society/world63-pop-activity-claim-token-runtime-composer.mjs';
import {prepareFencedQueuePrewriteRuntime} from '../../development/society/world63-pop-fenced-prewrite-runtime-composer.mjs';
const source=readFileSync(process.argv[2],'utf8');
const fenced=await prepareQueueClaimTokenRuntime(source);
const next=await prepareFencedQueuePrewriteRuntime(fenced.candidate);
assert.equal(fenced.candidateSHA,'df3e9f1ed30279b2f0d6c7b81d32a9811742d068a7eeb90fb28ed5492a0c8199');
assert.equal(next.candidateSHA,'1a7d0d3075457bdeb28a5c8b5a11fcdf031058d78a9e3dc4d4984bd13389e170');
const extract=s=>s.slice(s.indexOf("function M3"),s.indexOf('var J3="formal-national-pop-activity-owner-v1"'));
const run=async(base,m)=>{const P=[], W1=[], W2=Symbol(), _4=12, d={receiptId:'r',activityApprovalId:'j',expectedSequence:0};const hash='a'.repeat(64);
const app={approvalHash:hash,initializationApprovalId:'i',originDistrict:'d',firstOrdinal:1,lastOrdinal:10,startWorldMs:1000,endWorldMs:10000,issuedRealMs:0,expiresRealMs:100000,activityApprovalId:'j'};
const part={...app,worldVersion:2,processedWorldMs:10000,stateId:hash,stateHash:hash,receiptId:'r',initializationWorldMs:1000,currentOverlayOrdinals:[],currentOverlayDigest:hash};
const token={claim_id:hash,state_id:hash,receipt_id:'r',job_id:'j',expected_sequence:0,expected_hash:hash,expected_from:1000,target_through:10000,world_version:2,processed_world_ms:10000,clock_revision:1,clock_world_ms:10000,real_ms:1};
let vars={P,W1,W2,_4,R4:()=>true,J2:()=>true,S:()=>true,K:(code,x={})=>({ok:false,code,confirmedNewTicks:0,...x}),g4:()=>true,v4:'approval',Y4:()=>true,z1:async()=>hash,M1:async()=>null,x2:async()=>hash,b4:()=>({activeCount:10,activityMs:{},currentActivityCounts:{}}),E2:7200000,Z:x=>x===hash,y4:'INSERT(current_activity_json) VALUES(?)',H1:(a,f)=>Promise.all(a.map(f)),b3:x=>x,o2:{},S3:x=>x};
const make=src=>new Function(...Object.keys(vars),src+";return M3")(...Object.values(vars));
const results=[];
for(const variant of ['original','candidate'])for(const mode of ['before-partition','statement-build','attempt-throws','normal','ordinary-before','readback-throws']){let submitted=0,readback=0;const db={prepare(sql){if(sql.startsWith('INSERT')&&mode==='statement-build')throw Error('build');return{bind(...x){return {all:async()=>({results:[app]}),first:async()=>{readback++;if(mode==='readback-throws')throw Error('unknown readback transport');return mode==='normal'?{tick_hash:hash,queue_claim_id:hash,active_count:10}:null}}}}},batch:async()=>{submitted++;if(mode==='attempt-throws')throw Error('unknown transport');return[{success:true,meta:{changes:1}}]}};
const factory=make(variant==='original'?base:m), sched=factory({readInitializedPartition:async()=>{if(mode==='before-partition'||mode==='ordinary-before')throw Error('read');return part},readApprovedActivityScope:async()=>app,readClock:async()=>({revision:1,worldMs:10000}),now:()=>10,queueClaimFor:mode==='ordinary-before'?null:async()=>token});let out=await sched.advanceWave({XILE_DB:db},[d],W2);results.push({variant,mode,submitted,readback,code:out.code,new:out.confirmedNewTicks,phase:out.writePhase??null})}
return results;};
const result=await run(extract(fenced.candidate),extract(next.candidate));
assert.deepEqual(result,[
  {
    "variant": "original",
    "mode": "before-partition",
    "submitted": 0,
    "readback": 0,
    "code": "activity-wave-unavailable",
    "new": 0,
    "phase": null
  },
  {
    "variant": "original",
    "mode": "statement-build",
    "submitted": 0,
    "readback": 1,
    "code": "activity-wave-write-unconfirmed",
    "new": null,
    "phase": null
  },
  {
    "variant": "original",
    "mode": "attempt-throws",
    "submitted": 1,
    "readback": 1,
    "code": "activity-wave-write-unconfirmed",
    "new": null,
    "phase": null
  },
  {
    "variant": "original",
    "mode": "normal",
    "submitted": 1,
    "readback": 1,
    "code": "activity-wave-committed",
    "new": 1,
    "phase": null
  },
  {
    "variant": "original",
    "mode": "ordinary-before",
    "submitted": 0,
    "readback": 0,
    "code": "activity-wave-unavailable",
    "new": 0,
    "phase": null
  },
  {
    "variant": "original",
    "mode": "readback-throws",
    "submitted": 1,
    "readback": 1,
    "code": "activity-wave-write-unconfirmed",
    "new": null,
    "phase": null
  },
  {
    "variant": "candidate",
    "mode": "before-partition",
    "submitted": 0,
    "readback": 0,
    "code": "activity-wave-fenced-prewrite-unavailable",
    "new": 0,
    "phase": "before-tick-submit"
  },
  {
    "variant": "candidate",
    "mode": "statement-build",
    "submitted": 0,
    "readback": 0,
    "code": "activity-wave-fenced-prewrite-unavailable",
    "new": 0,
    "phase": "before-tick-submit"
  },
  {
    "variant": "candidate",
    "mode": "attempt-throws",
    "submitted": 1,
    "readback": 1,
    "code": "activity-wave-write-unconfirmed",
    "new": null,
    "phase": "submitted-status-unknown"
  },
  {
    "variant": "candidate",
    "mode": "normal",
    "submitted": 1,
    "readback": 1,
    "code": "activity-wave-committed",
    "new": 1,
    "phase": null
  },
  {
    "variant": "candidate",
    "mode": "ordinary-before",
    "submitted": 0,
    "readback": 0,
    "code": "activity-wave-unavailable",
    "new": 0,
    "phase": null
  },
  {
    "variant": "candidate",
    "mode": "readback-throws",
    "submitted": 1,
    "readback": 1,
    "code": "activity-wave-write-unconfirmed",
    "new": null,
    "phase": "submitted-status-unknown"
  }
]);
assert.ok(next.candidate.includes("const knownPrewrite=new Set(['activity-wave-fenced-prewrite-unavailable'"));
assert.ok(next.candidate.includes("sched=scheduler(env,s,app,allowed,c,claims)"));
assert.ok(next.candidate.includes("if(!await __g10TokenSchemaReady(db))return fail('queue-claim-token-schema-not-verified')"));
console.log(JSON.stringify({ok:true,result,simulationOnly:true,productionWrites:0}));
