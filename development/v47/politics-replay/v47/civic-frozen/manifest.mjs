// Offline-compatible, no network access. Reproducibility/config can live in
// GitHub; protected rolls, materialized votes and signed tally receipts cannot.
import {createHash} from 'node:crypto';
const hex=/^[a-f0-9]{64}$/;
const key=/^[a-zA-Z0-9._-]{1,80}$/;
const asNat=(x,path)=>{if(!Number.isSafeInteger(x)||x<0)throw Error(path+' is not a safe count');return x;};
const sha=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const sum=(...v)=>asNat(v.reduce((a,b)=>a+b,0),'sum');
function canonicalNumbers(x){
 const values=Object.fromEntries(['registered','yes','no','invalid','blank','notCast'].map(k=>[k,asNat(x?.[k],k)]));
 values.valid=sum(values.yes,values.no);
 values.cast=sum(values.valid,values.invalid,values.blank);
 if(sum(values.cast,values.notCast)!==values.registered)throw Error('counts do not reconcile');
 return values;
}
export const rule=Object.freeze({
 version:'xile-next-referendum-equal-v1',positive:'strict-majority-of-valid-yes-no',
 eligiblePlayerWeight:1,eligibleNpcWeight:1,partitionSemantics:'closed-open',format:1
});
export function freeze({electionId,seedVersion,eligibilityVersion,policyDigest,profileDigest,beginWorldMs,endWorldMs,npcSize,chunkSize,scope}){
 if(typeof electionId!=='string'||!key.test(electionId)||typeof seedVersion!=='string'||!key.test(seedVersion)||
    typeof eligibilityVersion!=='string'||!key.test(eligibilityVersion)||!hex.test(policyDigest??'')||!hex.test(profileDigest??''))
   throw Error('Incomplete frozen rule');
 if(!['isolated','future-formal-candidate'].includes(scope))throw Error('Unknown authority scope');
 asNat(npcSize,'size');asNat(chunkSize,'chunk size');asNat(beginWorldMs,'start');asNat(endWorldMs,'end');
 if(!npcSize||!chunkSize||chunkSize>100000||endWorldMs<=beginWorldMs||npcSize>100000000||Math.ceil(npcSize/chunkSize)>10000)throw Error('Unsupported work plan');
 const ranges=Array.from({length:Math.ceil(npcSize/chunkSize)},(_,i)=>({ordinal:i,first:i*chunkSize,lastExclusive:Math.min((i+1)*chunkSize,npcSize)}));
 const snapshot={electionId,scope,seedVersion,eligibilityVersion,policyDigest,profileDigest,beginWorldMs,endWorldMs,npcSize,chunkSize,rule:rule.version,ranges};
 const digest=sha(snapshot);
 return Object.freeze({...snapshot,ranges:Object.freeze(ranges.map(x=>Object.freeze(x))),digest});
}
function bodyFor(manifest,r){
 if(r?.manifestDigest!==manifest.digest||r?.source!=='political-npc'||!hex.test(r.eligibilityRoot??'')||
  !hex.test(r.ballotRoot??'')||typeof r.runKey!=='string'||!key.test(r.runKey))throw Error('Unbound block');
 const e=manifest.ranges[asNat(r.ordinal,'ordinal')];
 if(!e||e.first!==r.first||e.lastExclusive!==r.lastExclusive)throw Error('Range not in frozen plan');
 const cells=canonicalNumbers(r.counts);
 if(cells.registered>e.lastExclusive-e.first)throw Error('Duplicate/overfull eligibility');
 if(asNat(r.officialAgentCount,'real player votes')!==0)throw Error('NPC shard must not mix player votes');
 return {manifestDigest:manifest.digest,source:'political-npc',ordinal:e.ordinal,first:e.first,lastExclusive:e.lastExclusive,
  eligibilityRoot:r.eligibilityRoot,ballotRoot:r.ballotRoot,runKey:r.runKey,officialAgentCount:0,counts:cells};
}
export function sealBlock(manifest,b){const r=bodyFor(manifest,b);return {...r,digest:sha(r)};}
export function aggregate(manifest,receipts){
 const allowed=freeze(manifest);
 if(manifest.digest!==allowed.digest||manifest.rule!==rule.version)throw Error('Manifest digest mismatch');
 const slots=new Map();
 for(const raw of receipts){
   const body=bodyFor(allowed,raw),digest=sha(body);
   if(digest!==raw.digest)throw Error('Checksum mismatch');
   const existing=slots.get(body.ordinal);
   if(existing&&existing.digest!==digest)throw Error('Conflicting replay');
   if(!existing)slots.set(body.ordinal,{digest,body});
 }
 if(slots.size!==manifest.ranges.length)return {status:'incomplete',coverage:slots.size,planned:manifest.ranges.length,counts:null};
 const rows=[...slots.entries()].sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
 const keys=['registered','yes','no','invalid','blank','notCast'];
 const totals=Object.fromEntries(keys.map(k=>[k,rows.reduce((a,x)=>sum(a,x.body.counts[k]),0)]));
 return {status:allowed.scope==='isolated'?'audited-isolated-shards':'review-required',coverage:rows.length,
    planned:manifest.ranges.length,counts:canonicalNumbers(totals),digest:sha({manifest:allowed.digest,blocks:rows.map(x=>x.digest)})};
}
export function isolatedCompare(npc,players){
 if(npc?.status!=='audited-isolated-shards'||players?.kind!=='synthetic-players')throw Error('Do not merge real or legacy votes');
 const n=canonicalNumbers(npc.counts),p=canonicalNumbers(players);
 const yes=sum(n.yes,p.yes),no=sum(n.no,p.no);
 return {rule:rule.version,format:'demonstration-only',n,p,combined:{yes,no,valid:sum(yes,no)},
    demonstrationResult:yes+no===0?null:yes>no?'pass':'does-not-pass',official:false};
}
