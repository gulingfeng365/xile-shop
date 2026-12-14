// V3 roll-preparation coordinator for independently authorised, unopened
// new contests. Nothing here creates a poll, signs evidence or casts votes.
import {createC38StationProjectionV3} from './official-r-launch-projection-v3.mjs';
import {MAP_VERSION_V3,PHYSICAL_V3} from './official-national-station-v3.mjs';
import {decodeStationRowsV3,PART_CAP_V3} from './official-station-compact-rows-v3.mjs';
import {readV3Phase,LIVE_ROLL_V3,STATION_INDEX_V3} from './official-national-station-authority-v3.mjs';

const H=/^[a-f0-9]{64}$/,ID=/^c38-ref-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const enc=new TextEncoder(),F=Object.freeze;
const keyFields=['id','planDigest','npcManifest','crosswalkRoot','directoryRoot'];
const onlineFields=['onlineReleasePlanDigest','onlineReleaseIssueDigest','publicationSealRoot','publishedAtUtcMs','processingExpiresAtUtcMs'];
const staticFields=[...keyFields,'registry','commitment','authorityPin','snapshotRoot','frozenWorldMs','clockRevision',
 'opensAtUtcMs','closesAtUtcMs','partCount','npcRegistered','playerRegistered','playerRollRoot'];
const is=(s,r)=>typeof s==='string'&&r.test(s);
const n=(x,a,b)=>Number.isSafeInteger(x)&&a<=x&&x<=b;
const need=(x,m)=>{if(!x)throw Error('prepare-new-v3-stations:'+m);};
const eq=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
const pick=(x,ks)=>Object.fromEntries(ks.map(k=>[k,x?.[k]]));
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const opts=F({source:'political-npc',mode:'registered',max:PART_CAP_V3});
const checkpointKey=(pin,part)=>({...pick(pin,keyFields),part});
const candidateKey=pin=>pick(pin,keyFields);
const cap=2_000_000,pageSize=16;

export function createApprovedV3ProjectionPreparation({readBoundRelease,authority,readPrivatePackage,eligibility,store,
 readVerifiedV3StationPlan,reusableSource,reusableSourceFor,readNpcBackgroundRelease,readApprovedOnlineCrosswalk}={}){
 need(typeof readBoundRelease==='function'&&typeof authority?.readApprovedFutureCrosswalk==='function'&&
   [readPrivatePackage,eligibility?.readPart,store?.getCheckpoint,store?.listCheckpoints,store?.listCompleted,
    store?.putCheckpoint,store?.getCandidate,store?.putCandidate,store?.storeArtifact,store?.readArtifact,
    readVerifiedV3StationPlan].every(x=>typeof x==='function')&&(!reusableSourceFor||typeof reusableSourceFor==='function'&&!reusableSource),'private-v3-preparation-bindings');
 async function active(id,online=false){
  need(is(id,ID),'exact-new-c38-contest');
  if(online)need(typeof readNpcBackgroundRelease==='function'&&typeof readApprovedOnlineCrosswalk==='function','private-online-projection-bindings');
  const pin=await readV3Phase(online?readNpcBackgroundRelease:readBoundRelease,id,online?'npc-background':'prepare');
  const x=await (online?readApprovedOnlineCrosswalk(pin):authority.readApprovedFutureCrosswalk(pin));
  need(x?.verified===true&&x.mappingVersion===MAP_VERSION_V3&&eq(pin,x,[...keyFields,...(online?onlineFields:[])])&&
   (!online||(x.phase==='npc-background'&&x.processingOnly===true&&x.publicationSealVerified===true)),
   'independently-signed-v3-crosswalk-required');
  return pin;
 }
 async function stable(pin){
  const online=pin.phase==='npc-background';
  const next=await active(pin.id,online);
  need(eq(pin,next,[...staticFields,...(online?onlineFields:[])])&&next.nowUtcMs>=pin.nowUtcMs,'projection-authority-or-roster-changed');
  return next;
 }
 const sourceFor=(pin,select=true)=>reusableSourceFor?reusableSourceFor(pin,{select}):reusableSource;
 async function compiler(pin,source){
  const online=pin.phase==='npc-background';
  return createC38StationProjectionV3({...pin,readPrivatePackage,eligibility,reusableSource:source,
   readApprovedFutureCrosswalk:authority.readApprovedFutureCrosswalk,readApprovedOnlineCrosswalk,
   ...(online?{onlineRelease:pick(pin,onlineFields)}:{})});
 }
 const validRow=(p,row,part)=>{
  need(row&&row.part===part&&row.npcManifest===p.npcManifest&&row.crosswalkRoot===p.crosswalkRoot&&
   row.mappingVersion===MAP_VERSION_V3&&is(row.memberRoot,H),'private-checkpoint-mismatch');
  decodeStationRowsV3(row.packed,opts);return row;
 };
 async function projectPart(id,part,{online=false}={}){
  const p=await active(id,online===true);need(n(part,0,p.partCount-1),'part-outside-authorised-roll');
  const source=await sourceFor(p),key=checkpointKey(p,part), found=await store.getCheckpoint(key);
  if(found){
   validRow(p,found,part);await stable(p);
   return F({id,part,status:'ready',replayed:true});
  }
  const result=validRow(p,await (await compiler(p,source)).projectPart(part),part);
  await stable(p);await store.putCheckpoint(key,result);await stable(p);
  return F({id,part,status:'ready',replayed:false});
 }
 async function missingParts(id,{first=0,limit=16,online=false}={}){
  const p=await active(id,online===true);
  need(n(first,0,p.partCount)&&n(limit,1,32),'status-range');
  const end=Math.min(first+limit,p.partCount),done=await store.listCompleted(candidateKey(p),first,end);
  need(Array.isArray(done)&&done.every((x,i)=>n(x,first,end-1)&&(i===0||done[i-1]<x)),'malformed-checkpoint-index');
  const seen=new Set(done);
  return F({id,totalParts:p.partCount,first,next:end,missing:F(Array.from({length:end-first},(_,i)=>first+i).filter(i=>!seen.has(i)))});
 }
 async function readStoredCandidate(p){
  const x=await store.getCandidate(candidateKey(p));
  if(!x)return null;
  need(x.rollKind===LIVE_ROLL_V3&&x.mappingVersion===MAP_VERSION_V3&&eq(x,p,keyFields)&&
   x.parts===p.partCount&&x.physicalStations===PHYSICAL_V3&&x.npcRegistered===p.npcRegistered&&
   is(x.partitionRoot,H)&&is(x.distributionDigest,H)&&Array.isArray(x.counts)&&x.counts.length===PHYSICAL_V3&&
   x.counts.every(npc=>n(npc,0,p.npcRegistered))&&x.counts.reduce((a,b)=>a+b,0)===p.npcRegistered&&
   x.distributionDigest===await sha(JSON.stringify(x.counts)),'candidate-distribution-drift');
  const body=await store.readArtifact(p.id,x.partitionRoot);
  need(typeof body==='string'&&enc.encode(body).length<=cap&&await sha(body)===x.partitionRoot,'candidate-artifact-not-sealed');
  return x;
 }
 async function assemble(id,{online=false}={}){
  const p=await active(id,online===true),source=await sourceFor(p),prior=await readStoredCandidate(p);
  if(prior){await stable(p);return F({id,partitionRoot:prior.partitionRoot,parts:p.partCount,physicalStations:PHYSICAL_V3,status:'candidate-only',replayed:true});}
  const checkpoints=[];
  for(let first=0;first<p.partCount;first+=pageSize){
   const end=Math.min(first+pageSize,p.partCount);
   const page=await store.listCheckpoints(candidateKey(p),first,end);
   need(Array.isArray(page)&&page.length===end-first,'incomplete-frozen-projection');
   checkpoints.push(...page.map((v,i)=>validRow(p,v,first+i)));
  }
  const z=await (await compiler(p,source)).assemble(checkpoints);
  need(z.physicalStations===PHYSICAL_V3&&z.mappingVersion===MAP_VERSION_V3&&eq(z,p,['directoryRoot','crosswalkRoot'])&&
    Array.isArray(z.counts)&&z.counts.length===PHYSICAL_V3&&z.counts.reduce((x,y)=>x+y,0)===p.npcRegistered,'compiled-matrix-roster-mismatch');
  await stable(p);
  for(const page of z.pages)await store.storeArtifact(id,page.digest,page.text);
  await store.storeArtifact(id,z.partitionRoot,z.text);
  const selected={...candidateKey(p),parts:p.partCount,physicalStations:PHYSICAL_V3,npcRegistered:p.npcRegistered,
    rollKind:LIVE_ROLL_V3,mappingVersion:MAP_VERSION_V3,partitionRoot:z.partitionRoot,distributionDigest:await sha(JSON.stringify(z.counts)),
    counts:[...z.counts]};
  await stable(p);await store.putCandidate(candidateKey(p),selected);
  const read=await readStoredCandidate(p);
  need(read?.partitionRoot===z.partitionRoot&&read.distributionDigest===selected.distributionDigest,'immutable-candidate-store-drift');
  await stable(p);
  return F({id,partitionRoot:z.partitionRoot,parts:p.partCount,physicalStations:PHYSICAL_V3,status:'candidate-only',replayed:false});
 }
 async function readCandidateRoot(binding,{online=false}={}){
  const p=await active(binding?.id,online===true);await sourceFor(p,false);
  need(eq(binding,p,['id','planDigest','crosswalkRoot'])&&is(binding.planRoot,H),'wrong-role-candidate-binding');
  const x=await readStoredCandidate(p);need(x,'no-complete-approved-v3-projection');
  const plan=await readVerifiedV3StationPlan(p.id,{phase:p.phase,planRoot:binding.planRoot});
  need(plan?.verified===true&&plan.format===STATION_INDEX_V3&&plan.mappingVersion===MAP_VERSION_V3&&plan.planRoot===binding.planRoot&&
   eq(plan,p,['id','registry','commitment','npcManifest','playerRollRoot','directoryRoot','crosswalkRoot','closesAtUtcMs']),
   'independently-signed-preview-index-required');
  need(plan.stations?.length===PHYSICAL_V3+1&&x.counts.every((n,i)=>plan.stations[i]?.registered?.politicalNpc===n),'signed-index-and-projection-counts-disagree');
  // Roles will re-read and check all station totals against the signed index.
  // Do not invent per-station roll roots from aggregate counts.
  await stable(p);
  return F({...candidateKey(p),planRoot:plan.planRoot,partitionRoot:x.partitionRoot,rollKind:LIVE_ROLL_V3});
 }
 async function readIndexSeed(id,{online=false}={}){
  const pin=await active(id,online===true);await sourceFor(pin,false);const x=await readStoredCandidate(pin);
  need(x,'no-complete-approved-v3-projection');
  await stable(pin);return F({pin:F({...pin,verified:true}),partitionRoot:x.partitionRoot,counts:x.counts});
 }
 return F({projectPart,missingParts,assemble,readCandidateRoot,readIndexSeed});
}
