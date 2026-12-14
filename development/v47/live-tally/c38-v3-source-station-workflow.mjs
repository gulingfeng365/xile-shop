/** Data-only Workflow runner. No key/identity evidence in events or step results. */
const H=/^[a-f0-9]{64}$/,K=/^[A-Za-z0-9_-]{1,64}$/,F=Object.freeze;
const n=(x,min,max)=>Number.isSafeInteger(x)&&min<=x&&x<=max;
const need=(x,s)=>{if(!x)throw Error('source-station-workflow:'+s);};
export const WARMUP_SCOPE='xile-c38-source-station-warmup-scope/1';
const jobKeys=['sourceManifest','keyId','evidenceVersion','keyFingerprint'];
const cap=16,policy=F({retries:F({limit:4,delay:'5 seconds',backoff:'exponential'}),timeout:'5 minutes'});
const hash=async x=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x))))].map(b=>b.toString(16).padStart(2,'0')).join('');
const exact=(x,a)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===a.length&&a.every(k=>Object.hasOwn(x,k));
const is=(r,x)=>typeof x==='string'&&r.test(x);
export function sourceStationWarmupJob(job){
 need(exact(job,jobKeys)&&is(H,job.sourceManifest)&&is(K,job.keyId)&&is(H,job.keyFingerprint)&&n(job.evidenceVersion,1,2147483647),'exact-job');
 return F(Object.fromEntries(jobKeys.map(k=>[k,job[k]])));
}
export async function stationWarmupJobFor({sourceManifest,signerScope,stationPublicKey}={}){
 need(is(H,stationPublicKey),'role-public-pin');
 return sourceStationWarmupJob({sourceManifest,keyId:signerScope?.keyId,evidenceVersion:signerScope?.evidenceVersion,
  keyFingerprint:await hash(['source-station-role-pin/2',stationPublicKey])});
}
export function validateSourceStationWarmupScope(s){
 need(exact(s,['format','keyId','evidenceVersion','sourceManifests'])&&s.format===WARMUP_SCOPE&&is(K,s.keyId)&&n(s.evidenceVersion,1,2147483647)&&
  Array.isArray(s.sourceManifests)&&n(s.sourceManifests.length,1,8)&&s.sourceManifests.every(x=>is(H,x))&&
  new Set(s.sourceManifests).size===s.sourceManifests.length,'configured-source-allowlist');
 return F({...s,sourceManifests:F([...s.sourceManifests])});
}
export const sourceStationWarmupInstanceId=async job=>'source-v3-'+await hash(['xile-c38-source-station-workflow/1',sourceStationWarmupJob(job)]);
const resolve=async(readRuntime,job)=>{
 const rt=await readRuntime(job);
 need(sourceStationWarmupJob(rt?.job)&&jobKeys.every(k=>rt.job[k]===job[k])&&rt.warm,'bound-role-or-source-rotated');
 return rt.warm;
};
function compactPage(sourceManifest,v,{first,totalParts}) {
 need(v?.sourceManifest===sourceManifest&&n(v.totalParts,1,2000)&&(totalParts===null||v.totalParts===totalParts)&&
  v.next===Math.min(first+cap,v.totalParts)&&v.next>first&&Array.isArray(v.missing)&&v.missing.every((p,i)=>
   n(p,first,v.next-1)&&(i===0||p>v.missing[i-1])),'source-coverage-page');
 return F({next:v.next,totalParts:v.totalParts,missing:F([...v.missing])});
}
export async function runSourceStationWarmupWorkflow({runId,event,step,readRuntime}={}){
 const job=sourceStationWarmupJob(event?.payload);
 need(typeof readRuntime==='function'&&typeof step?.do==='function'&&runId===event.instanceId&&runId===await sourceStationWarmupInstanceId(job),'bound-instance');
 let first=0,totalParts=null,steps=0;
 do{
  const offset=first,pagesize=cap,expected=totalParts;
  if(++steps>2200)throw Error('source-station-workflow:step-budget');
  const data=await step.do('source part page '+offset,policy,async()=>{
   const warm=await resolve(readRuntime,job);
   return compactPage(job.sourceManifest,await warm.missingParts(job.sourceManifest,{first:offset,limit:pagesize}),{first:offset,totalParts:expected});
  });
  const page=compactPage(job.sourceManifest,{...data,sourceManifest:job.sourceManifest},{first:offset,totalParts:expected});
  totalParts=page.totalParts;
  for(const part of page.missing){
   if(++steps>2200)throw Error('source-station-workflow:step-budget');
   await step.do('verify checkpoint '+part,policy,async()=>{
    const warm=await resolve(readRuntime,job),r=await warm.advancePart(job.sourceManifest,part);
    need(r?.ready===true&&r.sourceManifest===job.sourceManifest&&r.part===part,'source-part-not-committed');
    return {part,ready:true};
   });
  }
  first=page.next;
 }while(first<totalParts);
 return step.do('verify and seal complete source',policy,async()=>{
  const warm=await resolve(readRuntime,job),r=await warm.finalize(job.sourceManifest);
  need(r?.ready===true&&r.sourceManifest===job.sourceManifest&&r.parts===totalParts&&is(H,r.sealRoot),'source-seal-not-committed');
  return {sourceManifest:job.sourceManifest,totalParts,sealRoot:r.sealRoot,ready:true};
 });
}
export async function startSourceStationWarmup({sourceManifest,readRuntime,workflows}={}){
 need(is(H,sourceManifest)&&typeof workflows?.create==='function'&&typeof workflows?.get==='function'&&typeof readRuntime==='function','private-start');
 const rt=await readRuntime(null,sourceManifest),job=sourceStationWarmupJob(rt?.job);
 need(job.sourceManifest===sourceManifest,'bound-source-manifest');
 // Verify original source + current independent role prior to queueing.
 compactPage(sourceManifest,await rt.warm.missingParts(sourceManifest,{first:0,limit:cap}),{first:0,totalParts:null});
 const id=await sourceStationWarmupInstanceId(job);
 try{const x=await workflows.create({id,params:job});need(x?.id===id,'wrong-instance-created');return {id,replayed:false};}
 catch(e){let existing;try{existing=await workflows.get(id);}catch{throw e;}
  // get() obtains a handle; status() must independently confirm it exists.
  need(existing?.id===id&&typeof existing.status==='function','missing-original-instance');
  const state=await existing.status();
  need(['queued','running','paused','errored','terminated','complete','waiting','waitingForPause'].includes(state?.status),'missing-original-instance');
  return {id,replayed:true};
 }
}
