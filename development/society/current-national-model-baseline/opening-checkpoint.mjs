// Current-anchor opening model checkpoint. Separate format: not a sealed historical day.
// This is intentionally not accepted by the #1316 daily replay/production owner.
import {openingRoster,child,senior,employedFlag,resting,check} from '../offline-district-cycle/national-roster.mjs';
import {initialSavings} from '../offline-district-cycle/national-reserve.mjs';
import {startCareers,entryStatus} from '../offline-district-cycle/national-careers.mjs';
import {planWorksites,routeFor} from '../offline-district-cycle/national-worksites.mjs';
import {openingInventory} from '../offline-district-cycle/national-dining.mjs';
import {populationIndexInfo} from '../world63-pop-generated-index.mjs';
import {previousWindows,makeNationalQualificationRanges} from '../world63-pop-national-600k-ranges.mjs';
import {makeNationalInitializationRanges} from '../world63-pop-initial-simulation-control.mjs';
import {textBytes,parseBytes,fingerprint} from '../world63-national-life-checkpoint.mjs';
const ROOT='a3bdaddd5a666f73c5cdba4efb56d01e1c54ac7963c0fdddf28e76d4882221e5';
const KERNEL='163849c9ec42f9432bee7b2a3bc369534042f2f59d55a0e83743c4453eb02f2e';
const POLICY='c38-local-day-v17', DAY=86400000;
const phaseNames=['home','plannedOutbound','plannedWork','plannedReturn','rest','plannedStudy','seeking','retired','inactive','unreachable'];
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const sum=a=>a.reduce((n,v)=>n+v,0);
const hash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const asBytes=x=>new Uint8Array(x.buffer,x.byteOffset,x.byteLength);
const digest=x=>fingerprint(textBytes(x));
const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
const allZero=a=>a.every(v=>v===0);
// Compact scope geometry is reconstructed from the same immutable #657/#968 sources.
// Owner claim classifications stay in the protected planner manifest, outside the model seed.
function geometry(){
 const out=new Map(),init=makeNationalInitializationRanges(previousWindows,makeNationalQualificationRanges());
 for(const d of populationIndexInfo().districts){
  const ranges=[],known=init.filter(r=>r.originDistrict===d.district).sort((a,b)=>a.firstOrdinal-b.firstOrdinal);
  let n=d.ordinalFirst;
  const emit=(limit)=>{while(n<=limit){const b=Math.min(n+511,limit);ranges.push([n-d.ordinalFirst,b-n+1]);n=b+1}};
  for(const p of known){check(n<=p.firstOrdinal,'opening-owner-overlap');emit(p.firstOrdinal-1);emit(p.lastOrdinal)}
  emit(d.ordinalLast);check(n===d.ordinalLast+1,'opening-model-gap');
  out.set(d.district,ranges);
 }
 return out;
}
async function validatePlan(p){
 check(p?.kind==='national-current-model-baseline-plan-v1'&&p.activationReady===false&&p.formalWrites===0&&
  p.formalResidentCount===null&&p.activePersonCount===null&&p.employmentCount===null&&p.assetCount===null&&p.streetVisibleCount===null&&hash(p.manifestHash),'invalid-planning-manifest');
 // The planner's exact serialized proof (including original blocked/reserved partition digests).
 const {manifestHash,...body}=p;check(await digest(body)===manifestHash,'planner-checksum');
 const a=p.anchor;
 check(a?.length===4&&['national-initial-world.formal.v1','national-initial-world.formal.v2'].includes(a[0])&&a.slice(1).every(nat)&&a[2]>0&&a[3]>=a[1]&&p.elapsedGameMs===a[3]-a[1],'invalid-current-anchor');
 check(p.totals?.population===25000000&&p.totals?.modelOnly===24400000&&p.totals.initialized+p.totals.reserved===600000&&p.totals.initializedCandidate+p.totals.unresolvedInitialized===p.totals.initialized&&p.modelHouseholdCount===13227834,'model-plan-totals');
 // #1629 supplies one read-only plan. Check every district before any
 // prefix can be handed to a consumer, even on a partial or resumed read.
 const t=p.totals;
 check(p.scope?.activeTranches===1&&p.scope.complement===t.modelOnly&&p.scope.total===t.population&&
  t.ownerPartitions===1322&&nat(t.unresolvedPartitions)&&t.unresolvedPartitions<=t.ownerPartitions&&
  [t.initialized,t.reserved,t.initializedCandidate,t.unresolvedInitialized].every(nat),'model-owner-scope');
 check(p.source?.projectionHash==='284e23a29802487885af6347a95f7be4fdce675bd94cfd39050e87c936602dd9'&&
  ['allocationHash','rangePlanHash','districtRangesHash','sourceRoot'].every(k=>hash(p.source[k])),'model-plan-source');
 check(Array.isArray(p.districts)&&p.districts.length===296&&p.districts.every(row=>Array.isArray(row)&&
  row.length===5&&nat(row[2])&&row[2]>0&&row[2]<=row[1])&&
  sum(p.districts.map(row=>row[2]))===p.modelHouseholdCount,'model-household-coverage');
 const ranges=geometry(),index=populationIndexInfo().districts;
 check(p.districts?.length===296&&p.totals.partitions===Array.from(ranges.values()).reduce((n,r)=>n+r.length,0),'model-plan-grid');
 check(index.every((d,i)=>p.districts[i][0]===d.district&&p.districts[i][1]===d.population&&p.districts[i][3]===ranges.get(d.district).length&&hash(p.districts[i][4])),'model-plan-district-mismatch');
 const day=Math.floor(p.elapsedGameMs/DAY)+1,minute=Math.floor((p.elapsedGameMs%DAY)/60000);
 return {ranges,day,minute};
}
async function verifyCatalogue(bytes){
 check(bytes instanceof Uint8Array&&await fingerprint(bytes)===ROOT,'opening-source-root');
 const cat=parseBytes(bytes),index=populationIndexInfo().districts;
 check(cat.format==='national-life-source-v2'&&cat.kernelSha===KERNEL&&cat.policy===POLICY&&cat.rows.length===296,'opening-source-catalogue');
 for(const [i,r] of cat.rows.entries()){
  const d=index[i];check(r.district===d.district&&r.city===d.city&&r.population===d.population&&r.ordinalFirst===d.ordinalFirst&&r.ordinalLast===d.ordinalLast&&r.employed===d.baselineEmployed&&hash(r.digest),'opening-source-mismatch');
 }
 return cat;
}
function phaseFor(d,b,local,i,day,minute){
 const f=b.flags[i],rank=b.assignment[i],daytime=minute>=480&&minute<960;
 if(f&child)return daytime?5:0;
 if(f&senior)return daytime?7:0;
 if(rank<0){
  if(!daytime)return 0;
  const x=entryStatus(i,d.ordinalFirst??0,day);
  return x===6?5:x===7?8:6;
 }
 const route=routeFor(b,local,rank,i,false);
 if(resting(d.ordinalFirst??0,i,day))return daytime?4:0;
 if(!route.reachable)return minute>=route.start&&minute<route.end?9:0;
 // Original commute phase rules, no executed travel, arrival, paid shift or attendance.
 if(minute<route.depart||minute>=route.arrive)return 0;
 if(minute<route.start)return 1;
 if(minute<route.end)return 2;
 return 3;
}
function stream(views){
 let i=0,offset=0;
 return new ReadableStream({pull(c){
  while(i<views.length&&offset===views[i].length){i++;offset=0}
  if(i===views.length){c.close();return}
  const chunk=views[i].slice(offset,offset+65536);offset+=chunk.length;c.enqueue(chunk);
 }});
}
async function packAndVerify(views){
 const bytes=new Uint8Array(await new Response(stream(views).pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
 const r=stream([bytes]).pipeThrough(new DecompressionStream('gzip')).getReader();
 let i=0,offset=0,total=0;
 try{for(;;){const {done,value}=await r.read();if(done)break;let p=0;
  while(p<value.length){
   while(i<views.length&&offset===views[i].length){i++;offset=0}
   check(i<views.length,'opening-seed-oversized');
   const count=Math.min(value.length-p,views[i].length-offset);
   for(let n=0;n<count;n++)check(value[p+n]===views[i][offset+n],'opening-seed-roundtrip');
   p+=count;offset+=count;total+=count;
  }
 }}finally{r.releaseLock()}
 const raw=views.reduce((n,v)=>n+v.length,0);check(total===raw,'opening-seed-truncated');
 return {bytes,raw,hash:await fingerprint(bytes)};
}
export async function buildDistrictOpeningCheckpoint(row,raw,planRow,{anchor,plannerHash,day,minute,ranges}){
 check(raw instanceof Uint8Array&&raw.length<=4*1024*1024&&await fingerprint(raw)===row.digest,'opening-district-source-hash');
 const {d,income}=parseBytes(raw);
 check(d.district===row.district&&d.city===row.city&&d.population===row.population&&d.places.length===row.settlements&&Array.isArray(d.roads)&&income.district===d.district,'opening-district-source');
 d.ordinalFirst=row.ordinalFirst;
 const b=openingRoster(d);Object.assign(b,planWorksites(d,b));
 check(b.posts===row.employed&&b.capacity===row.jobs&&b.units===row.units&&b.families.length===row.households+1,'opening-source-jobs-households');
 const cash=initialSavings(d,b,income),careers=startCareers(d,b,null);
 check(cash.length===row.households&&careers.holders.length===row.jobs&&careers.funds.length===row.units&&allZero(careers.payroll)&&allZero(careers.revenue),'opening-seed-finance');
 const phases=new Uint8Array(row.population),totals=new Uint32Array(phaseNames.length);
 let assigned=0,minor=0,retired=0,local=0,end=d.places[0].population;
 for(let i=0;i<row.population;i++){
  while(i>=end){local++;end+=d.places[local].population}
  const f=b.flags[i],rank=b.assignment[i];
  if(f&child)minor++;if(f&senior)retired++;
  if(rank>=0){assigned++;check((f&employedFlag)&&careers.holders[rank]===i+1,'opening-post-holder')}
  const p=phaseFor(d,b,local,i,day,minute);phases[i]=p;totals[p]++;
 }
 check(assigned===row.employed&&sum(totals)===row.population,'opening-schedule-population');
 const descriptor=[];let previous=0;
 for(const [offset,count] of ranges){
  check(offset===previous&&count>0&&count<=512&&offset+count<=row.population,'opening-partition-bounds');
  const counts=new Uint16Array(phaseNames.length);
  for(let i=offset;i<offset+count;i++)counts[phases[i]]++;
  descriptor.push([offset,count,...counts]);previous+=count;
 }
 check(previous===row.population&&descriptor.length===planRow[3]&&planRow[1]===row.population&&planRow[2]===row.households,'opening-plan-partition-match');
 const columns=[['phase',phases],['householdOpeningCash',cash],['postHolders',careers.holders],['experience',careers.experience],['businessOpeningFunds',careers.funds]];
 const staticProof=await digest(await Promise.all([b.flags,b.assignment,b.families,b.sites].map(x=>fingerprint(asBytes(x)))));
 const header={kind:'national-current-model-opening-v1',source:row.digest,sourceRoot:ROOT,plannerHash,district:row.district,anchor,day,minute,
  modelOnly:true,actualAttendance:null,actualWages:null,actualAssets:null,formalWrites:0,executedEvents:0,priorHistoryReplayed:false,
  population:row.population,households:row.households,assignedModelPosts:assigned,minor,retired,openingModelCash:sum(cash),
  openingModelBusinessFunds:sum(careers.funds),openingModelInventory:openingInventory(row.population,minor),
  phaseCounts:Object.fromEntries(phaseNames.map((k,i)=>[k,totals[i]])),partitions:descriptor.length,
  planDistrictProof:planRow[4],partitionPhaseDigest:await digest(descriptor),staticProof,
  fields:columns.map(([k,x])=>[k,x.constructor.name,x.length,x.byteLength])};
 const h=textBytes(header),prefix=new Uint8Array(Math.ceil((4+h.length)/8)*8);
 new DataView(prefix.buffer).setUint32(0,h.length,true);prefix.set(h,4);
 const encoded=await packAndVerify([prefix,...columns.map(([,x])=>asBytes(x))]);
 return {...encoded,header};
}
// A previously verified prefix may be reused from an isolated private checkpoint
// sink. A changed anchor/source cannot resume. Rehash each persisted blob and validate
// exact bounded frame/header before accepting it; no production store is opened here.
async function recoverDistrictOpeningCheckpoint(row,planRow,priorEntry,bytes,{anchor,plannerHash,day,minute}){
 check(bytes instanceof Uint8Array&&priorEntry?.district===row.district&&hash(priorEntry.sha)&&
  bytes.length===priorEntry.bytes&&await fingerprint(bytes)===priorEntry.sha,'opening-resume-checksum');
 const fixedSize=2*row.population+8*row.households+4*row.jobs+8*row.units;
 check(nat(priorEntry.raw)&&priorEntry.raw>=fixedSize+8&&priorEntry.raw<=fixedSize+1048576,'opening-resume-frame-bound');
 const raw=new Uint8Array(priorEntry.raw),r=stream([bytes]).pipeThrough(new DecompressionStream('gzip')).getReader();let offset=0;
 try{for(;;){const {done,value}=await r.read();if(done)break;check(offset+value.length<=raw.length,'opening-resume-overflow');raw.set(value,offset);offset+=value.length}}
 finally{r.releaseLock()}
 check(offset===raw.length,'opening-resume-truncated');
 const n=new DataView(raw.buffer).getUint32(0,true);
 check(n>0&&n<=1048576&&Math.ceil((4+n)/8)*8+fixedSize===raw.length,'opening-resume-header-bound');
 const h=parseBytes(raw.subarray(4,4+n));
 check(h.kind==='national-current-model-opening-v1'&&h.source===row.digest&&h.sourceRoot===ROOT&&h.plannerHash===plannerHash&&
  h.district===row.district&&same(h.anchor,anchor)&&h.day===day&&h.minute===minute&&h.modelOnly===true&&
  h.actualAttendance===null&&h.actualWages===null&&h.actualAssets===null&&h.formalWrites===0&&h.executedEvents===0&&h.priorHistoryReplayed===false&&
  h.population===row.population&&h.households===row.households&&h.households===planRow[2]&&h.assignedModelPosts===row.employed&&h.partitions===planRow[3]&&
  h.planDistrictProof===planRow[4]&&h.partitionPhaseDigest===priorEntry.phaseDigest&&hash(h.staticProof)&&
  sum(phaseNames.map(k=>h.phaseCounts?.[k]))===row.population&&phaseNames.every(k=>nat(h.phaseCounts[k]))&&
  ['openingModelCash','openingModelBusinessFunds','openingModelInventory'].every(k=>nat(h[k])),'opening-resume-mixed-control');
 const fields=[['phase','Uint8Array',row.population,row.population],['householdOpeningCash','Float64Array',row.households,8*row.households],['postHolders','Uint32Array',row.jobs,4*row.jobs],['experience','Uint8Array',row.population,row.population],['businessOpeningFunds','Float64Array',row.units,8*row.units]];
 check(same(fields,h.fields),'opening-resume-field-mismatch');
 return {bytes,header:h,raw:raw.length,hash:priorEntry.sha};
}
async function validateResume(resume,plan,day,minute,limit){
 if(!resume)return [];
 const {manifestHash,...body}=resume;
 check(hash(manifestHash)&&await digest(body)===manifestHash&&resume.kind==='national-current-model-opening-manifest-v1'&&
  resume.sourceRoot===ROOT&&resume.sourceKernel===KERNEL&&resume.plannerHash===plan.manifestHash&&
  same(resume.anchor,plan.anchor)&&resume.day===day&&resume.minute===minute&&resume.modelOnly===true&&resume.activationReady===false&&
  resume.formalWrites===0&&resume.executedEvents===0&&resume.priorHistoryReplayed===false&&
  resume.entries?.length>0&&resume.entries.length<=limit&&resume.complete===(resume.entries.length===296),'opening-resume-manifest-mismatch');
 return resume.entries;
}
// Caller supplies authenticated immutable original model input bytes. No writes here.
// Optional sink receives verified isolated model blobs; never use formal store or production R2 here.
export async function buildNationalCurrentModel({plan,catalogueBytes,loadSource,onCheckpoint,onPrefix,prefixEvery=32,limit=296,resumeManifest,loadPriorCheckpoint}){
 // A partial or resumed run must validate even the districts it will
 // not open. Callers cannot replace the input while the digests settle.
 plan=structuredClone(plan);
 check(catalogueBytes instanceof Uint8Array,'opening-source-root');
 const source=Uint8Array.from(catalogueBytes);
 const {ranges,day,minute}=await validatePlan(plan),catalogue=await verifyCatalogue(source);
 check(catalogue.rows.every((r,i)=>r.households===plan.districts[i][2]),'model-household-source');
 check(Number.isInteger(limit)&&limit>=1&&limit<=296&&typeof loadSource==='function'&&Number.isInteger(prefixEvery)&&prefixEvery>0&&prefixEvery<=296,'model-opening-limit');
 const prefix=await validateResume(resumeManifest,plan,day,minute,limit);
 if(prefix.length)check(typeof loadPriorCheckpoint==='function','opening-resume-checkpoint-loader');
 const entries=[],totals={population:0,households:0,assignedModelPosts:0,openingModelCash:0,openingModelBusinessFunds:0,openingModelInventory:0,compressedBytes:0,rawBytes:0,partitions:0,phaseCounts:Object.fromEntries(phaseNames.map(k=>[k,0]))};
 for(const [i,row] of catalogue.rows.slice(0,limit).entries()){
  const ctx={anchor:plan.anchor,plannerHash:plan.manifestHash,day,minute,ranges:ranges.get(row.district)};
  const r=i<prefix.length?await recoverDistrictOpeningCheckpoint(row,plan.districts[i],prefix[i],await loadPriorCheckpoint(row.district),ctx):
   await buildDistrictOpeningCheckpoint(row,await loadSource(row.district),plan.districts[i],ctx);
  const h=r.header;
  entries.push({district:row.district,sha:r.hash,bytes:r.bytes.length,raw:r.raw,partitions:h.partitions,people:h.population,households:h.households,phaseDigest:h.partitionPhaseDigest});
  for(const k of ['population','households','assignedModelPosts','openingModelCash','openingModelBusinessFunds','openingModelInventory','partitions'])totals[k]+=h[k];
  for(const k of phaseNames)totals.phaseCounts[k]+=h.phaseCounts[k];
  totals.compressedBytes+=r.bytes.length;totals.rawBytes+=r.raw;
  if(onCheckpoint)await onCheckpoint({entry:entries.at(-1),bytes:r.bytes});
  if(onPrefix&&entries.length<limit&&entries.length%prefixEvery===0)await onPrefix(await seal());
 }
 async function seal(){const complete=entries.length===296;
 if(complete)check(totals.population===25000000&&totals.households===13227834&&totals.assignedModelPosts===11791445&&totals.partitions===plan.totals.partitions&&sum(Object.values(totals.phaseCounts))===totals.population,'opening-national-conservation');
 const manifest={kind:'national-current-model-opening-manifest-v1',sourceRoot:ROOT,sourceKernel:KERNEL,plannerHash:plan.manifestHash,anchor:plan.anchor,day,minute,complete,
  modelOnly:true,formalControlCounts:plan.totals,actualAttendance:null,actualWages:null,actualAssets:null,streetVisibleCount:null,formalWrites:0,executedEvents:0,priorHistoryReplayed:false,activationReady:false,entries:structuredClone(entries),totals:structuredClone(totals)};
 return {...manifest,manifestHash:await digest(manifest)};
 }
 const finalized=await seal();if(onPrefix)await onPrefix(finalized);return finalized;
}
