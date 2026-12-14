/** Private background source-station warmup. Caller supplies only a pinned
 * source manifest and shard number. No referendum draft, seed or player
 * session. Only the verified source worker may see temporary individual CIDs. */
import {verifyOriginalStationSource,makeSourceStationPart,verifySourceStationPartWitness,sourceStationPartWitnessBytes,
 SOURCE_STATION_SEAL,SCOPED_SOURCE_STATION_SEAL,sourceStationSignerScope,sameSourceStationSignerScope,sourceStationSealBytes,createReusableV3SourceStationReader} from './c38-v3-source-station-seal.mjs';
import {MAP_VERSION_V3,SCOPE_V3,PHYSICAL_V3,stationByIdV3,directoryRootV3,projectFrozenNationalSubdivisionV3} from './official-national-station-v3.mjs';
import {encodeStationRowsV3} from './official-station-compact-rows-v3.mjs';
import {npcV2FrozenRollRoot} from './npc-political-v2-receipt.mjs';
const F=Object.freeze,H=/^[a-f0-9]{64}$/,SIG=/^[a-f0-9]{128}$/,CID=/^PN[0-9]{9}$/;
const n=(x,min,max)=>Number.isSafeInteger(x)&&min<=x&&x<=max;
const is=(r,x)=>typeof x==='string'&&r.test(x);
const need=(ok,e)=>{if(!ok)throw Error('source-station-warmup:'+e);};
const raw=x=>Uint8Array.from(x.match(/../g),v=>parseInt(v,16));
const hex=x=>Array.from(new Uint8Array(x),v=>v.toString(16).padStart(2,'0')).join('');
const parts=['part','first','count','registered','rollRoot'];
const same=(a,b,fields)=>fields.every(k=>a?.[k]===b?.[k]);
const importPublic=k=>crypto.subtle.importKey('raw',raw(k),'Ed25519',false,['verify']);
const opts=F({mode:'registered',source:'political-npc'});
const LATEST=253402271999999;

export function createV3SourceStationWarmup({readPrivatePackage,readUniquenessCertificate,eligibility,store,sourceAuditPublicKey,
 stationSealPublicKey,stationSealSigningKey,isStationSealKeyActive,signerScope,signerNotAfterUtcMs,now=Date.now}={}){
 const scope=signerScope===undefined?null:sourceStationSignerScope(signerScope);
 need(scope?sameSourceStationSignerScope(scope,store?.signerScope)&&n(signerNotAfterUtcMs,1,LATEST):
  (store?.signerScope===null||store?.signerScope===undefined)&&signerNotAfterUtcMs===undefined,'store-signer-epoch-mismatch');
 need([readPrivatePackage,readUniquenessCertificate,eligibility?.readPart,store?.readSourceByManifest,store?.readSourceStatus,store?.getPartWitness,
  store?.listPartWitnesses,store?.persistPartWitness,store?.persistSeal,store?.readSealRecord,store?.readPartRecord,isStationSealKeyActive,now]
  .every(x=>typeof x==='function')&&[sourceAuditPublicKey,stationSealPublicKey].every(x=>is(H,x))&&sourceAuditPublicKey!==stationSealPublicKey&&
  stationSealSigningKey?.type==='private'&&stationSealSigningKey.extractable===false&&stationSealSigningKey.algorithm?.name==='Ed25519'&&
  stationSealSigningKey.usages.includes('sign'),'isolated-signer-and-reader');
 const sourceKey=importPublic(sourceAuditPublicKey),publicKey=importPublic(stationSealPublicKey);
 sourceKey.catch(()=>{});publicKey.catch(()=>{});
 const reader=createReusableV3SourceStationReader({readPrivatePackage,readUniquenessCertificate,readSourceStatus:store.readSourceStatus,
  readSealRecord:store.readSealRecord,readPartRecord:store.readPartRecord,sourceAuditPublicKey,stationSealPublicKey,isStationSealKeyActive,...(scope?{signerScope:scope}:{}),now});
 const key=(ctx)=>[ctx.sourceManifest,MAP_VERSION_V3,ctx.directoryRoot];
 async function still(ctx,{issuedAtUtcMs=now(),expiresAtUtcMs=ctx.sealExpiry}={}){
  const at=now(),x=await store.readSourceStatus(ctx.sourceId,ctx.sourceManifest);
  need(x?.active===true&&same(x,ctx,['sourceId','sourceManifest','sourceAuditSignature'])&&x.expiresAtUtcMs===ctx.sourceExpiry&&
   n(at,1,x.expiresAtUtcMs-1)&&n(issuedAtUtcMs,1,at)&&n(expiresAtUtcMs,at+1,x.expiresAtUtcMs)&&
   await isStationSealKeyActive(F({publicKey:stationSealPublicKey,...(scope?{signerScope:scope}:{}),issuedAtUtcMs,expiresAtUtcMs,nowUtcMs:at}))===true,
   'source-or-station-key-expired-revoked-or-diverged');
 }
 async function approved(sourceManifest){
  need(is(H,sourceManifest),'source-manifest');
  const x=await store.readSourceByManifest(sourceManifest);
  need(x?.active===true&&x.sourceManifest===sourceManifest&&is(SIG,x.sourceAuditSignature)&&n(x.expiresAtUtcMs,now()+1,LATEST),'no-active-source');
  const v=await verifyOriginalStationSource({sourceId:x.sourceId,sourceManifest,readPrivatePackage,readUniquenessCertificate,sourceAuditKey:await sourceKey});
  need(v.sourceAuditSignature===x.sourceAuditSignature,'original-signature-diverged');
  const ctx=F({...v,directoryRoot:await directoryRootV3(),sourceExpiry:x.expiresAtUtcMs,sealExpiry:scope?Math.min(x.expiresAtUtcMs,signerNotAfterUtcMs):x.expiresAtUtcMs});
  await still(ctx);return ctx;
 }
 async function sign(wire){
  const b=await crypto.subtle.sign('Ed25519',stationSealSigningKey,wire);
  need(await crypto.subtle.verify('Ed25519',await publicKey,b,wire),'independent-signer-mismatch');return hex(b);
 }
 const message=(ctx,leaf)=>sourceStationPartWitnessBytes({...ctx,...(scope?{signerScope:scope}:{}),leaf});
 async function verified(ctx,part,row){
  const original=ctx.package.parts[part];
  need(row&&is(SIG,row.signature)&&original,'missing-part-witness');
  await verifySourceStationPartWitness({...ctx,sourcePart:original,leaf:row.leaf,packed:row.packed});
  need(await crypto.subtle.verify('Ed25519',await publicKey,raw(row.signature),message(ctx,row.leaf)),'wrong-shard-witness-signature');
  return row;
 }
 async function project(ctx,part){
  const p=ctx.package,q=p.parts[part],rows=[],cids=[];
  let seen=0;
  const actual=await eligibility.readPart({fence:p.fence,expectedBasis:p.fence.basisDigest,commitment:p.commitment,part,visit(r){
   need(r?.ordinal===q.first+seen&&seen<q.count&&typeof r.eligible==='boolean','unfrozen-source-ordinal');seen++;
   if(!r.eligible)return;
   const {cid,station,district,ordinal,stationOrigin,stationSourceRoot}=r;
   need(is(CID,cid)&&n(station,0,127)&&district===Math.floor(station/16)&&is(H,stationSourceRoot)&&
    ['census','birth','residence'].includes(stationOrigin)&&
    (stationOrigin!=='census'||(ordinal<=25000000&&stationSourceRoot===p.fence.censusManifest))&&
    (stationOrigin!=='birth'||ordinal>25000000),'unfrozen-source-residence');
   cids.push(cid);rows.push({cid,station});
  }});
  need(seen===q.count&&cids.length===q.registered&&same(actual,q,parts)&&actual.basisDigest===p.fence.basisDigest&&
   await npcV2FrozenRollRoot({contestId:p.id,commitment:p.commitment,part},cids)===q.rollRoot,'original-shard-root');
  const counts=new Uint32Array(PHYSICAL_V3),members=[];
  for(let first=0;first<rows.length;first+=64){
   const block=rows.slice(first,first+64);
   const assigned=await Promise.all(block.map(({cid,station})=>projectFrozenNationalSubdivisionV3({cid,parentIndex:station,scope:SCOPE_V3,version:MAP_VERSION_V3})));
   assigned.forEach((id,i)=>{
    const station=stationByIdV3(id,SCOPE_V3,MAP_VERSION_V3);
    need(station?.parentIndex===block[i].station&&n(station.ordinal,0,PHYSICAL_V3-1),'out-of-parent');
    counts[station.ordinal]++;members.push([block[i].cid,station.ordinal]);
   });
  }
  const sparse=[];counts.forEach((registered,ordinal)=>{if(registered)sparse.push({ordinal,registered});});
  return makeSourceStationPart({...ctx,sourcePart:q,members,packed:encodeStationRowsV3(sparse,opts)});
 }
 async function advancePart(sourceManifest,part){
  const ctx=await approved(sourceManifest),keyset=key(ctx);
  need(n(part,0,ctx.package.parts.length-1),'part-range');
  const prior=await store.getPartWitness(...keyset,part);
  if(prior){await verified(ctx,part,prior);await still(ctx);return F({sourceManifest,part,ready:true,replayed:true});}
  const x=await project(ctx,part);await still(ctx);
  const record=F({...x,signature:await sign(message(ctx,x.leaf))});await still(ctx);
  await store.persistPartWitness(...keyset,part,record);
  await verified(ctx,part,await store.getPartWitness(...keyset,part));await still(ctx);
  return F({sourceManifest,part,ready:true,replayed:false});
 }
 async function missingParts(sourceManifest,{first=0,limit=16}={}){
  const ctx=await approved(sourceManifest),size=ctx.package.parts.length;
  need(n(first,0,size)&&n(limit,1,16),'bounded-part-list');
  const end=Math.min(size,first+limit),rows=await store.listPartWitnesses(...key(ctx),first,end),seen=new Set();
  for(const x of rows){
   need(n(x?.leaf?.part,first,end-1)&&!seen.has(x.leaf.part),'diverged-checkpoint-page');
   await verified(ctx,x.leaf.part,x);seen.add(x.leaf.part);
  }
  await still(ctx);return F({sourceManifest,totalParts:size,next:end,missing:F(Array.from({length:end-first},(_,i)=>first+i).filter(i=>!seen.has(i)))});
 }
 async function finalize(sourceManifest){
  const ctx=await approved(sourceManifest),p=ctx.package,size=p.parts.length;
  const previous=await reader.readSeal(sourceManifest);
  if(previous)return F({sourceManifest,sealRoot:previous.sealRoot,parts:size,ready:true,replayed:true});
  const leaves=[];
  for(let first=0;first<size;first+=16){
   const end=Math.min(size,first+16),rows=await store.listPartWitnesses(...key(ctx),first,end);
   need(Array.isArray(rows)&&rows.length===end-first,'incomplete-source-witnesses');
   const verifiedRows=await Promise.all(rows.map((x,i)=>verified(ctx,first+i,x)));
   leaves.push(...verifiedRows.map(x=>x.leaf));
  }
  const issuedAtUtcMs=now(),expiresAtUtcMs=ctx.sealExpiry;
  await still(ctx,{issuedAtUtcMs,expiresAtUtcMs});
  const header=F({format:scope?SCOPED_SOURCE_STATION_SEAL:SOURCE_STATION_SEAL,...(scope?{signerScope:scope}:{}),sourceId:p.id,sourceManifest,sourceRegistry:p.registry,sourceCommitment:p.commitment,basisDigest:p.fence.basisDigest,
   sourceAuditSignature:ctx.sourceAuditSignature,mappingVersion:MAP_VERSION_V3,scope:SCOPE_V3,directoryRoot:ctx.directoryRoot,
   leaves:F(leaves),issuedAtUtcMs,expiresAtUtcMs});
  const signature=await sign(sourceStationSealBytes(header));await still(ctx,{issuedAtUtcMs,expiresAtUtcMs});
  try{await store.persistSeal(header,signature);}catch(e){
   // Concurrent finalizers may differ only in signing time. Accept a winner
   // only after full verification against these exact signed source leaves.
   const winner=await reader.readSeal(sourceManifest);
   if(!winner||JSON.stringify(winner.leaves)!==JSON.stringify(leaves))throw e;
  }
  const saved=await reader.readSeal(sourceManifest);
  need(saved&&JSON.stringify(saved.leaves)===JSON.stringify(leaves),'finalized-seal-readback');
  return F({sourceManifest,sealRoot:saved.sealRoot,parts:size,ready:true,replayed:false});
 }
 return F({advancePart,missingParts,finalize});
}
