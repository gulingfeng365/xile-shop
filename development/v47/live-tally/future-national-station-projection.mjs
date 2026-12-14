// Privileged coordinator for a NEW, owner-approved, not-yet-open nationwide
// referendum. No fetch route; no public list of assignments; no signing keys.
import {createC38StationPartitionCompilerV2,nationalPartitionDirectoryRootV2,nationalPartitionCrosswalkRootV2} from './official-r-launch-partitions-v2.mjs';
import {approvedSubdivisionDirectory,MAP_VERSION,ONLINE} from './official-national-station-v2.mjs';
import {nationalCrosswalkMessageV2} from './official-national-crosswalk-v2.mjs';
import {decodeStationRows} from './official-station-compact-rows.mjs';

const scope='nationwide-referendum-only', F=Object.freeze, encoder=new TextEncoder();
const ID=/^c38-ref-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const HEX=/^[a-f0-9]{64}$/;
const valid=(s,re)=>typeof s==='string'&&re.test(s);
const n=(v,a,b)=>Number.isSafeInteger(v)&&a<=v&&v<=b;
const need=(x,m)=>{if(!x)throw Error('future-station-roll:'+m);};
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const slots=approvedSubdivisionDirectory(scope,MAP_VERSION);
const ids=slots.slice(0,-1).map(s=>s.id),lookup=new Map(ids.map((id,i)=>[id,i]));
const core=['id','registry','commitment','npcManifest','frozenWorldMs','snapshotRoot','authorityPin'];
const pinned=[...core,'playerRollRoot','planDigest','clockRevision','opensAtUtcMs','partCount','npcRegistered','playerRegistered'];
const subset=(x,keys)=>Object.fromEntries(keys.map(k=>[k,x?.[k]]));
const same=(a,b,keys)=>keys.every(k=>a?.[k]===b?.[k]);
const ckKey=(e,part)=>({id:e.id,planDigest:e.planDigest,crosswalkRoot:e.crosswalkRoot,part});
const sameIds=a=>Array.isArray(a)&&a.length===ids.length&&ids.every((id,i)=>id===a[i]);

// readPreparedRelease is a PRIVILEGED callback: it reads the same private
// owner grant, unpublished draft, signed package and revocation path as the
// existing C38 registrar. A request body is never one of its inputs.
export function createFutureNationalStationProjection({
 readPreparedRelease,readApprovedCrosswalk,readPrivatePackage,eligibility,privateStore,
 readVerifiedPreOpenPlan,stationJournal,directorySigner,rollWitness,queueInput,ballotFrontier
}={}){
 need([readPreparedRelease,readApprovedCrosswalk,readPrivatePackage].every(x=>typeof x==='function')&&
  typeof eligibility?.readPart==='function'&&[privateStore?.getCheckpoint,privateStore?.putCheckpoint,
  privateStore?.listCheckpoints,privateStore?.getArtifact,privateStore?.putArtifact].every(x=>typeof x==='function'),'private-bindings');
 if(queueInput!==undefined)need([queueInput.createAccumulator,queueInput.commitPart,queueInput.hasPart]
   .every(x=>typeof x==='function'),'private-queue-input-bindings');
 if(ballotFrontier!==undefined)need([ballotFrontier.openPart,ballotFrontier.hasPart,ballotFrontier.commit].every(x=>typeof x==='function'),'private-ballot-frontier-bindings');

 async function prepared(id){
  need(valid(id,ID),'invalid-contest-id');
  const e=await readPreparedRelease(id);
  need(e?.id===id&&e.verified===true&&e.confirmed===true&&e.revoked===false&&e.preview===false&&
   e.environment==='production'&&e.kind==='referendum'&&e.scope===scope&&e.mappingVersion===MAP_VERSION&&
   e.phase==='prepared-unopened'&&e.published===false&&n(e.serverNowUtcMs,0,253402271999999)&&
   n(e.opensAtUtcMs,e.serverNowUtcMs+1,253402271999999)&&n(e.frozenWorldMs,1767225600000,253402271999999)&&
   n(e.clockRevision,1,2147483647)&&n(e.partCount,500,2000)&&n(e.npcRegistered,0,100000000)&&n(e.playerRegistered,0,1000)&&
   ['registry','commitment','npcManifest','snapshotRoot','authorityPin','playerRollRoot','planDigest'].every(k=>valid(e[k],HEX)),
   'not-a-new-authorized-contest');
  const ctx=subset(e,core);
  const directoryRoot=await nationalPartitionDirectoryRootV2(),crosswalkRoot=await nationalPartitionCrosswalkRootV2(ctx);
  const x=await readApprovedCrosswalk(ctx);
  need(x?.verified===true&&same(x,e,core)&&x.scope===scope&&x.mappingVersion===MAP_VERSION&&
   x.directoryRoot===directoryRoot&&x.crosswalkRoot===crosswalkRoot&&sameIds(x.stationIds),'verified-crosswalk-required');
  return F({...subset(e,pinned),directoryRoot,crosswalkRoot,approval:F({...x})});
 }

 async function stable(e){
  const current=await prepared(e.id);
  need(same(e,current,[...pinned,'directoryRoot','crosswalkRoot']),'release-changed');
 }
 async function compilerFor(e){
  return createC38StationPartitionCompilerV2({...subset(e,core),mappingVersion:MAP_VERSION,eligibility,
   readApprovedCrosswalk:async()=>e.approval,readPrivatePackage:async root=>{
    need(root===e.npcManifest,'wrong-manifest-request');
    const text=await readPrivatePackage(root);
    need(typeof text==='string'&&text.length>0&&text.length<=524288&&await digest(text)===root,'wrong-private-package');
    const pkg=JSON.parse(text);
    need(Array.isArray(pkg.parts)&&pkg.parts.length===e.partCount&&pkg.parts.reduce((a,p)=>a+p.registered,0)===e.npcRegistered,
      'approved-roll-coverage');
    return text;
   }});
 }
 async function projectPart(id,part){
  const e=await prepared(id);need(n(part,0,e.partCount-1),'invalid-part');
  const key=ckKey(e,part);
  const previous=await privateStore.getCheckpoint(key);
  if(previous){
   need(same(previous,{part,npcManifest:e.npcManifest,crosswalkRoot:e.crosswalkRoot,mappingVersion:MAP_VERSION},
    ['part','npcManifest','crosswalkRoot','mappingVersion'])&&valid(previous.memberRoot,HEX),'stored-checkpoint-drift');
   if(queueInput)need(await queueInput.hasPart(key)===true,'queue-input-checkpoint-incomplete');
   if(ballotFrontier)need(await ballotFrontier.hasPart(key)===true,'arrival-frontier-checkpoint-incomplete');
   return F({id,part,status:'ready'});
  }
  // Optional server-local queue instrumentation sees only eligible rows and the
  // exact assigned station. The only durable output is an anonymous sparse
  // [station ordinal, game minute, arrivals] vector, not CIDs or ballots.
  const acc=queueInput?.createAccumulator({id,part,frozenWorldMs:e.frozenWorldMs,clockRevision:e.clockRevision,opensAtUtcMs:e.opensAtUtcMs});
  if(queueInput)need(typeof acc?.accept==='function'&&typeof acc?.finish==='function','invalid-private-queue-accumulator');
  const frontier=ballotFrontier?await ballotFrontier.openPart(e,part):null;
  if(ballotFrontier)need(typeof frontier?.accept==='function'&&typeof frontier?.finish==='function','invalid-arrival-frontier');
  const projection=await (await compilerFor(e)).projectPart(part,acc||frontier?async(row,stationId)=>{
   if(!row.eligible)return;
   if(acc)await acc.accept(row,stationId);
   if(frontier)await frontier.accept(row,stationId);
  }:undefined);
  let buckets;
  if(acc){
   const caps=new Map(decodeStationRows(projection.packed,{mode:'registered',max:50000}).map(x=>[x.ordinal,x.registered]));
   const raw=await acc.finish();
   need(Array.isArray(raw)&&raw.length<=50000,'invalid-private-arrival-buckets');
   let lastStation=-1,lastMinute=-1;
   buckets=F(raw.map(x=>{
    need(Array.isArray(x)&&x.length===3&&n(x[0],0,1023)&&n(x[1],0,Math.floor(253402271999999/60000))&&
      n(x[2],1,caps.get(x[0])??0)&&(x[0]>lastStation||x[0]===lastStation&&x[1]>lastMinute),'invalid-private-arrival-bucket');
    caps.set(x[0],caps.get(x[0])-x[2]);lastStation=x[0];lastMinute=x[1];return F([...x]);
   }));
  }
  await stable(e);
  // Commit queue input first: immutable idempotent retry can recover interruption
  // prior to the roll checkpoint. An existing complete roll needs no replay.
  if(acc)await queueInput.commitPart(key,buckets);
  if(frontier)await ballotFrontier.commit(key,await frontier.finish(),decodeStationRows(projection.packed,{mode:'registered',max:50000}));
  await privateStore.putCheckpoint(key,projection);
  return F({id,part,status:'ready'});
 }
 async function assembled(e){
  const comp=await compilerFor(e), checkpoints=[];
  for(let first=0;first<e.partCount;first+=16){
   const length=Math.min(16,e.partCount-first),batch=await privateStore.listCheckpoints(ckKey(e,first),length);
   need(Array.isArray(batch)&&batch.length===length&&batch.every((r,i)=>r?.part===first+i),'incomplete-private-checkpoints');
   checkpoints.push(...batch);
  }
  const a=await comp.assemble(checkpoints), totals=new Uint32Array(ids.length);
  for(const row of checkpoints){
   for(const c of decodeStationRows(row.packed,{mode:'registered',max:50000})){
    need(c.ordinal<ids.length,'online-not-in-npc-roll');totals[c.ordinal]+=c.registered;
   }
  }
  need(totals.reduce((a,v)=>a+v,0)===e.npcRegistered,'national-total-mismatch');
  return {...a,totals};
 }
 async function assemble(id){
  const e=await prepared(id), a=await assembled(e);await stable(e);
  for(const p of a.pages)await privateStore.putArtifact(p.digest,p.text);
  await privateStore.putArtifact(a.partitionRoot,a.text);
  // Return only commitments/metadata, not counts or per-citizen rows.
  return F({id,parts:e.partCount,physicalStations:ids.length,mappingVersion:MAP_VERSION,
    partitionRoot:a.partitionRoot,directoryRoot:e.directoryRoot,crosswalkRoot:e.crosswalkRoot,status:'candidate-only'});
 }
 // Invoke from independent role services with their trusted current plan and
 // use nationalCrosswalkMessageV2({kind:'partitions', ...}) for their separate
 // signing domain. This coordinator never accepts a caller-supplied root.
 async function preparePartitionApproval(id){
  need(typeof readVerifiedPreOpenPlan==='function','missing-verified-plan-reader');
  const e=await prepared(id),a=await assembled(e);
  const plan=await readVerifiedPreOpenPlan({...subset(e,core),playerRollRoot:e.playerRollRoot,planDigest:e.planDigest,
    directoryRoot:e.directoryRoot,crosswalkRoot:e.crosswalkRoot,mappingVersion:MAP_VERSION});
  need(plan?.verified===true&&plan.scope==='official-frozen-stations'&&plan.electionId===id&&plan.registry===e.registry&&
   plan.commitment===e.commitment&&plan.mappingVersion===MAP_VERSION&&valid(plan.planRoot,HEX)&&Array.isArray(plan.stations)&&
   plan.stations.length===slots.length,'verified-preopen-plan-required');
  const seen=new Set();
  for(const s of plan.stations){
   need(s&&valid(s.rollRoot,HEX)&&!seen.has(s.id),'invalid-plan-station');seen.add(s.id);
   const i=lookup.get(s.id), online=s.id===ONLINE;
   need((online||i!==undefined)&&s.registered?.player===(online?e.playerRegistered:0)&&
    s.registered?.politicalNpc===(online?0:a.totals[i]),'mismatched-station-plan');
  }
  need(seen.size===slots.length,'incomplete-station-plan');
  for(const p of [{digest:a.partitionRoot,text:a.text},...a.pages])
   need(await privateStore.getArtifact(p.digest)===p.text,'private-artifact-not-sealed');
  await stable(e);
  return F({...subset(e,core),scope,mappingVersion:MAP_VERSION,kind:'referendum',environment:'production',preview:false,
    onlineStationId:ONLINE,directoryRevision:MAP_VERSION,playerRollRoot:e.playerRollRoot,planDigest:e.planDigest,
    clockRevision:e.clockRevision,directoryRoot:e.directoryRoot,crosswalkRoot:e.crosswalkRoot,
    planRoot:plan.planRoot,partitionRoot:a.partitionRoot});
 }
 async function registerPartition(id){
  need(typeof directorySigner?.attestPartitions==='function'&&typeof rollWitness?.attestPartitions==='function'&&
   directorySigner!==rollWitness&&typeof stationJournal?.stage==='function','missing-independent-partition-signers');
  const a=await preparePartitionApproval(id);
  const proofs=await Promise.all([directorySigner.attestPartitions(id),rollWitness.attestPartitions(id)]);
  need(JSON.stringify(await preparePartitionApproval(id))===JSON.stringify(a),'changed-before-journal');
  const result=await stationJournal.stage({kind:'partitions',approval:a,proofs});
  need(result?.verified===true&&result.id===id&&result.planRoot===a.planRoot&&result.partitionRoot===a.partitionRoot,
    'unverified-partition-journal');
  return F({id,planRoot:a.planRoot,partitionRoot:a.partitionRoot,status:'partition-attested'});
 }
 return F({projectPart,assemble,preparePartitionApproval,registerPartition});
}

// Glue for each separate private role Worker. The actual Ed25519 signing
// capability stays inside that Worker. The receipt cannot be requested for
// an arbitrary payload: only a server-selected new contest ID is accepted.
export function createFutureNationalPartitionSigner({role,keyId,publicKey,preparePartitionApproval,signBytes}={}){
 need(['directory','roll-witness'].includes(role)&&typeof keyId==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(keyId)&&
  valid(publicKey,HEX)&&typeof preparePartitionApproval==='function'&&typeof signBytes==='function','partition-role-binding');
 const bytes=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16));
 const imported=crypto.subtle.importKey('raw',bytes(publicKey),'Ed25519',false,['verify']);imported.catch(()=>{});
 return F({async attestPartitions(id){
  need(arguments.length===1&&valid(id,ID),'partition-role-scope');
  const approval=await preparePartitionApproval(id);
  need(approval?.id===id,'wrong-partition-approval');
  const wire=await nationalCrosswalkMessageV2({kind:'partitions',role,keyId,approval});
  const sig=await signBytes(wire);
  const signature=typeof sig==='string'?sig:Array.from(new Uint8Array(sig??[]),b=>b.toString(16).padStart(2,'0')).join('');
  need(/^[a-f0-9]{128}$/.test(signature)&&await crypto.subtle.verify('Ed25519',await imported,bytes(signature),wire)&&
   JSON.stringify(await preparePartitionApproval(id))===JSON.stringify(approval),'invalid-or-stale-partition-proof');
  return F({role,keyId,signature});
 }});
}
