import {v3RosterSource,bindVerifiedV3Roster} from './c38-v3-verified-roster-binding.mjs';
// Candidate projection; requires FUTURE version-specific approvals from the
// trusted control plane. No route, signer, current contest migration or writes.
import {SCOPE_V3,MAP_VERSION_V3,PHYSICAL_V3,ONLINE_V3,stationIdsV3,stationByIdV3,directoryRootV3,
 projectFrozenNationalSubdivisionV3} from './official-national-station-v3.mjs';
import {encodeStationRowsV3,decodeStationRowsV3,PART_CAP_V3} from './official-station-compact-rows-v3.mjs';
import {encodeC38RollPackage} from './c38-sealed-roll-adapter.mjs';
import {npcV2FrozenRollRoot} from './npc-political-v2-receipt.mjs';
import {makeSourceStationPart,targetStationMemberRoot} from './c38-v3-source-station-seal.mjs';

const F=Object.freeze, H=/^[0-9a-f]{64}$/, ID=/^c38-ref-[A-Za-z0-9_-]{1,54}$/,CID=/^PN[0-9]{9}$/;
const format='xile-frozen-c38-station-partitions/3';
const payloadLimit=2_000_000,pageSize=128;
const enc=new TextEncoder();
const need=(x,s)=>{if(!x)throw Error('station-projection-v3:'+s);};
const is=(s,r)=>typeof s==='string'&&r.test(s);
const n=(x,min,max)=>Number.isSafeInteger(x)&&min<=x&&x<=max;
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const digest=x=>hash(JSON.stringify(x));
const keys=['id','registry','commitment','npcManifest','frozenWorldMs','snapshotRoot','authorityPin'];
const select=(v,ks)=>Object.fromEntries(ks.map(k=>[k,v?.[k]]));
const matches=(a,b)=>Object.keys(b).every(k=>a?.[k]===b[k]);
const ids=stationIdsV3(),packedOpts=F({mode:'registered',source:'political-npc',max:PART_CAP_V3});
export async function crosswalkRootV3(input){
 const v=select(input,keys);
 need(is(v.id,ID)&&n(v.frozenWorldMs,1767225600000,253402271999999)&&
   keys.filter(k=>k!=='id'&&k!=='frozenWorldMs').every(k=>is(v[k],H)),'crosswalk-context');
 return digest([format,'crosswalk',v,MAP_VERSION_V3,await directoryRootV3()]);
}

export async function createC38StationProjectionV3({id,registry,commitment,npcManifest,planDigest,rosterBinding,readPrivatePackage,
 readApprovedFutureCrosswalk,readApprovedOnlineCrosswalk,onlineRelease,eligibility,reusableSource}={}){
 const online=onlineRelease!==undefined;
 const readCrosswalk=online?readApprovedOnlineCrosswalk:readApprovedFutureCrosswalk;
 need([readPrivatePackage,readCrosswalk,eligibility?.readPart].every(x=>typeof x==='function')&&
   (!online||(onlineRelease?.onlineReleasePlanDigest===planDigest&&is(onlineRelease.onlineReleaseIssueDigest,H)&&
    is(onlineRelease.publicationSealRoot,H)&&Number.isSafeInteger(onlineRelease.processingExpiresAtUtcMs)))&&
   is(id,ID)&&[registry,commitment,npcManifest].every(x=>is(x,H)),'trusted-input');
 const text=await readPrivatePackage(npcManifest);
 need(typeof text==='string'&&enc.encode(text).length<=524288&&await hash(text)===npcManifest,'private-package-digest');
 const p=JSON.parse(text),expectedContext={id,registry,commitment};
 // Verify the immutable source package in its original namespace.
 const source=v3RosterSource({id,registry,commitment,npcManifest,planDigest,rosterBinding});
 need(matches(p,source)&&(await encodeC38RollPackage(p)).text===text&&p.fence.contestId===source.id&&
   p.fence.districts.length===8&&p.fence.districts.every((v,i)=>v===i),'not-new-nationwide-frozen-package');
 const ctx=F({...expectedContext,npcManifest,frozenWorldMs:p.fence.cutoffWorldMs,snapshotRoot:p.snapshotRoot,authorityPin:p.authorityPin});
 const directoryRoot=await directoryRootV3(),crosswalkRoot=await crosswalkRootV3(ctx);
 const head=F({format,...ctx,scope:SCOPE_V3,mappingVersion:MAP_VERSION_V3,directoryRoot,crosswalkRoot,stationIds:ids});
 async function verifyFuture(){
  const pin=await readCrosswalk(ctx);
  const phase=online?(pin?.phase==='npc-background'&&pin.processingOnly===true&&pin.publicationSealVerified===true&&pin.published===true&&
    pin.planDigest===planDigest&&matches(pin,onlineRelease)&&pin.nowUtcMs<pin.processingExpiresAtUtcMs):
   (pin?.phase==='prepared-unopened'&&pin.published===false);
  need(pin?.verified===true&&phase&&pin.revoked===false&&
   matches(pin,{...ctx,scope:SCOPE_V3,mappingVersion:MAP_VERSION_V3,directoryRoot,crosswalkRoot,onlineStationId:ONLINE_V3})&&
   (!rosterBinding||pin.rosterBinding?.bindingRoot===rosterBinding.bindingRoot)&&
   Array.isArray(pin.stationIds)&&pin.stationIds.length===PHYSICAL_V3&&pin.stationIds.every((x,i)=>x===ids[i]),'approved-future-v3-crosswalk-required');
 }
 await verifyFuture();
 // Only an explicit, separately verified owner alias may use a reusable source.
 // Any malformed present seal fails closed; a truly absent seal keeps the old wire.
 const seal=reusableSource&&rosterBinding?await reusableSource.readSeal(npcManifest):null;
 if(seal)need(seal.sourceId===source.id&&seal.sourceRegistry===source.registry&&seal.sourceCommitment===source.commitment&&
   seal.basisDigest===p.fence.basisDigest&&seal.directoryRoot===directoryRoot&&seal.leaves.length===p.parts.length,'source-seal-binding');
 const sealedCheckpoint=({packed,leaf},memberRoot)=>F({part:leaf.part,npcManifest,crosswalkRoot,mappingVersion:MAP_VERSION_V3,
   memberRoot,packed,sourceSealRoot:seal.sealRoot});
 const scopedRoot=leaf=>targetStationMemberRoot({id,commitment,npcManifest,crosswalkRoot,
   rosterBindingRoot:rosterBinding.bindingRoot,sealRoot:seal.sealRoot,leaf});
 async function projectPart(part,visitAssigned){
  need(n(part,0,p.parts.length-1)&&(!visitAssigned||typeof visitAssigned==='function'),'part');
  await verifyFuture();
  const q=p.parts[part],cached=seal?await reusableSource.readPart(seal,part):null;
  if(cached){
   need(matches(cached.leaf,q),'source-seal-shard');
   if(!visitAssigned){const memberRoot=await scopedRoot(cached.leaf);await verifyFuture();return sealedCheckpoint(cached,memberRoot);}
  }
  const rows=[],roll=[],members=[],counts=new Uint32Array(PHYSICAL_V3);
  let ordinal=q.first;
  const evidence=await eligibility.readPart({fence:p.fence,expectedBasis:p.fence.basisDigest,part,commitment:source.commitment,visit(r){
   need(r?.ordinal===ordinal++&&ordinal<=q.first+q.count&&typeof r.eligible==='boolean','frozen-ordinal');
   if(!r.eligible)return;
   const {cid,station,district,ordinal:o,stationOrigin,stationSourceRoot}=r;
   need(is(cid,CID)&&n(station,0,127)&&district===Math.floor(station/16)&&is(stationSourceRoot,H)&&
    ['census','birth','residence'].includes(stationOrigin)&&
    (stationOrigin!=='census'||(o<=25000000&&stationSourceRoot===p.fence.censusManifest))&&
    (stationOrigin!=='birth'||o>25000000),'frozen-residence');
   roll.push(cid);rows.push({row:r,cid,station});
  }});
  need(matches(evidence,{...q,basisDigest:p.fence.basisDigest})&&ordinal===q.first+q.count&&roll.length===q.registered&&
   await npcV2FrozenRollRoot({contestId:source.id,commitment:source.commitment,part},roll)===q.rollRoot,'frozen-roll-root');
  for(let first=0;first<rows.length;first+=64){
   const block=rows.slice(first,first+64);
   const mapped=await Promise.all(block.map(r=>projectFrozenNationalSubdivisionV3(
    {cid:r.cid,parentIndex:r.station,scope:SCOPE_V3,version:MAP_VERSION_V3})));
   for(let i=0;i<mapped.length;i++){
    const s=stationByIdV3(mapped[i],SCOPE_V3,MAP_VERSION_V3),r=block[i];
    need(s&&s.parentIndex===r.station&&s.ordinal<PHYSICAL_V3,'assigned-outside-parent');
    counts[s.ordinal]++;members.push([r.cid,s.ordinal]);
    if(visitAssigned&&!cached)await visitAssigned(r.row,s.id);
   }
  }
  await verifyFuture();
  const sparse=[];counts.forEach((registered,ordinal)=>{if(registered)sparse.push({ordinal,registered});});
  const packed=encodeStationRowsV3(sparse,packedOpts);
  if(cached){
   const actual=await makeSourceStationPart({sourceManifest:npcManifest,directoryRoot,sourcePart:q,members,packed});
   need(matches(actual.leaf,cached.leaf)&&JSON.stringify(actual.packed)===JSON.stringify(cached.packed),'sealed-source-assignment-drift');
   // Recheck revocation immediately before releasing validated private members.
   await reusableSource.readPart(seal,part);await verifyFuture();
   for(let k=0;k<rows.length;k++)await visitAssigned(rows[k].row,ids[members[k][1]]);
   await verifyFuture();
   return sealedCheckpoint(cached,await scopedRoot(cached.leaf));
  }
  const memberRoot=await digest([format,'members',npcManifest,crosswalkRoot,part,q.rollRoot,members]);
  return F({part,npcManifest,crosswalkRoot,mappingVersion:MAP_VERSION_V3,memberRoot,packed});
 }

 async function assemble(checkpoints){
  await verifyFuture();if(seal)await reusableSource.verifySeal(seal);
  need(Array.isArray(checkpoints)&&checkpoints.length===p.parts.length,'checkpoint-coverage');
  const totals=new Uint32Array(PHYSICAL_V3);
  const rows=await Promise.all(checkpoints.map(async (x,part)=>{
   need(matches(x,{part,npcManifest,crosswalkRoot,mappingVersion:MAP_VERSION_V3})&&is(x.memberRoot,H),'checkpoint-context');
   if(seal){
    const leaf=seal.leaves[part];
    need(x.sourceSealRoot===seal.sealRoot&&x.memberRoot===await scopedRoot(leaf),'source-checkpoint-binding');
    // The cache record is not needed to verify this checkpoint: its leaf's
    // signed digest authenticates the exact in-checkpoint compact bytes.
    await reusableSource.verifyPacked(seal,part,x.packed);
   }else need(x.sourceSealRoot===undefined,'unsupported-reused-checkpoint');
   const entries=decodeStationRowsV3(x.packed,packedOpts);let registered=0;
   for(const r of entries){registered+=r.registered;totals[r.ordinal]+=r.registered;}
   need(registered===p.parts[part].registered,'part-total');
   return [x.memberRoot,x.packed];
  }));
  let manifest=JSON.stringify({...head,rows});const pages=[];
  if(enc.encode(manifest).length>payloadLimit){
   for(let first=0;first<rows.length;first+=pageSize){
    const text=JSON.stringify([format,'page',crosswalkRoot,first,rows.slice(first,first+pageSize)]);
    need(enc.encode(text).length<=payloadLimit,'page-size');pages.push(F({text,digest:await hash(text)}));
   }
   manifest=JSON.stringify({...head,pages:pages.map(x=>x.digest)});
  }
  need(enc.encode(manifest).length<=payloadLimit,'manifest-size');
  await verifyFuture();if(seal)await reusableSource.verifySeal(seal);
  return F({text:manifest,partitionRoot:await hash(manifest),pages:F(pages),mappingVersion:MAP_VERSION_V3,
   physicalStations:PHYSICAL_V3,stationIds:ids,counts:F(Array.from(totals)),directoryRoot,crosswalkRoot});
 }
 return F({projectPart,assemble,directoryRoot,crosswalkRoot,mappingVersion:MAP_VERSION_V3});
}
