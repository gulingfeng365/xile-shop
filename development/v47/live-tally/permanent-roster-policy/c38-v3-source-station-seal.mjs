/** Private, immutable cache of already verified source station assignments.
 * An owner-authorized target binding remains separate. No HTTP/RPC wrapper,
 * voting, scheduling or key material. No CID lists are persisted. */
import {nationalUniquenessBytes} from './official-identity-bind-national.mjs';
import {encodeC38RollPackage} from './c38-sealed-roll-adapter.mjs';
import {MAP_VERSION_V3,SCOPE_V3,directoryRootV3} from './official-national-station-v3.mjs';
import {decodeStationRowsV3,encodeStationRowsV3,PART_CAP_V3} from './official-station-compact-rows-v3.mjs';

export const SOURCE_STATION_SEAL='xile-c38-source-station-seal/1';
export const SCOPED_SOURCE_STATION_SEAL='xile-c38-source-station-seal/2';
const PART='xile-c38-source-station-part/1', MEMBER='xile-c38-target-station-members/1';
const H=/^[a-f0-9]{64}$/, K=/^[A-Za-z0-9_-]{1,64}$/, SIG=/^[a-f0-9]{128}$/, ID=/^c38-ref-[a-z0-9-]{36}$/, enc=new TextEncoder();
const F=Object.freeze,is=(x,r)=>typeof x==='string'&&r.test(x),n=(x,min,max)=>Number.isSafeInteger(x)&&min<=x&&x<=max;
const need=(x,e)=>{if(!x)throw Error('source-station-seal:'+e);};
const bytes=x=>enc.encode(JSON.stringify(x));
const raw=x=>Uint8Array.from(x.match(/../g),v=>parseInt(v,16));
const hex=x=>Array.from(new Uint8Array(x),v=>v.toString(16).padStart(2,'0')).join('');
const sha=async x=>hex(await crypto.subtle.digest('SHA-256',bytes(x)));
const eq=(a,b,fields)=>fields.every(k=>a?.[k]===b?.[k]);
const exact=(x,fields)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===fields.length&&fields.every(k=>Object.hasOwn(x,k));
const opts=F({mode:'registered',source:'political-npc',max:PART_CAP_V3});
const partFields=['part','first','count','registered','rollRoot'];
const leafFields=[...partFields,'assignmentRoot','packedDigest'];
const headerFields=['format','sourceId','sourceManifest','sourceRegistry','sourceCommitment','basisDigest','sourceAuditSignature',
 'mappingVersion','scope','directoryRoot','leaves','issuedAtUtcMs','expiresAtUtcMs'];
const bound=253402271999999;
export function sourceStationSignerScope(x){
 need(exact(x,['keyId','evidenceVersion'])&&is(x.keyId,K)&&n(x.evidenceVersion,1,2147483647),'signer-scope');
 return F({keyId:x.keyId,evidenceVersion:x.evidenceVersion});
}
export function sameSourceStationSignerScope(a,b){
 return a!==null&&a!==undefined&&b!==null&&b!==undefined&&a.keyId===b.keyId&&a.evidenceVersion===b.evidenceVersion;
}
export function sourceStationSealBytes(header){
 const v2=header?.format===SCOPED_SOURCE_STATION_SEAL;
 const scope=v2?sourceStationSignerScope(header.signerScope):null;
 need(exact(header,v2?[...headerFields,'signerScope']:headerFields)&&(v2||header.format===SOURCE_STATION_SEAL)&&is(header.sourceId,ID)&&
  [header.sourceManifest,header.sourceRegistry,header.sourceCommitment,header.basisDigest,header.directoryRoot].every(x=>is(x,H))&&
  is(header.sourceAuditSignature,SIG)&&header.mappingVersion===MAP_VERSION_V3&&header.scope===SCOPE_V3&&
  n(header.issuedAtUtcMs,1,bound)&&n(header.expiresAtUtcMs,header.issuedAtUtcMs+1,bound)&&
  Array.isArray(header.leaves)&&n(header.leaves.length,1,2000),'header');
 for(const [i,leaf] of header.leaves.entries()){
  need(exact(leaf,leafFields)&&leaf.part===i&&leaf.first===i*50000+1&&n(leaf.count,1,50000)&&
   (i===header.leaves.length-1||leaf.count===50000)&&n(leaf.registered,0,leaf.count)&&
   [leaf.rollRoot,leaf.assignmentRoot,leaf.packedDigest].every(x=>is(x,H)),'manifest-leaf');
 }
 return bytes([header.format,...(scope?[scope.keyId,scope.evidenceVersion]:[]),...headerFields.slice(1,-3).map(k=>header[k]),
   header.leaves.map(x=>leafFields.map(k=>x[k])),header.issuedAtUtcMs,header.expiresAtUtcMs]);
}

/** Use only after independently checking the original signed source shard.
 * members is the deterministic, private [CID, stationOrdinal] sequence. */
export async function makeSourceStationPart({sourceManifest,directoryRoot,sourcePart,members,packed}={}){
 need(is(sourceManifest,H)&&is(directoryRoot,H)&&is(sourcePart?.rollRoot,H)&&
  n(sourcePart?.part,0,1999)&&Array.isArray(members)&&members.length===sourcePart.registered,'source-part');
 const rows=decodeStationRowsV3(packed,opts),counts=new Map();
 let high=0;
 for(const row of members){
  const cid=Array.isArray(row)&&row.length===2&&typeof row[0]==='string'&&/^PN[0-9]{9}$/.test(row[0])?Number(row[0].slice(2)):0;
  const ordinal=row?.[1];need(cid>high&&n(ordinal,0,2079),'source-member-order');
  high=cid;counts.set(ordinal,(counts.get(ordinal)??0)+1);
 }
 need(rows.length===counts.size&&rows.every(r=>counts.get(r.ordinal)===r.registered)&&JSON.stringify(encodeStationRowsV3(rows,opts))===JSON.stringify(packed),'assignment-counts');
 const assignmentRoot=await sha([PART,'assignment',sourceManifest,directoryRoot,sourcePart.part,sourcePart.rollRoot,members]);
 const packedDigest=await sha([PART,'packed',sourceManifest,directoryRoot,sourcePart.part,sourcePart.rollRoot,packed]);
 return F({leaf:F({...Object.fromEntries(partFields.map(k=>[k,sourcePart[k]])),assignmentRoot,packedDigest}),packed});
}

export async function targetStationMemberRoot({id,commitment,npcManifest,crosswalkRoot,rosterBindingRoot,sealRoot,leaf}={}){
 need(is(id,ID)&&[commitment,npcManifest,crosswalkRoot,rosterBindingRoot,sealRoot,leaf?.rollRoot,leaf?.assignmentRoot,leaf?.packedDigest].every(x=>is(x,H))&&
  n(leaf?.part,0,1999),'target-binding');
 return sha([MEMBER,id,commitment,npcManifest,crosswalkRoot,rosterBindingRoot,sealRoot,...leafFields.map(k=>leaf[k])]);
}


/** Verify the exact original signed package and independently held uniqueness
 * signature under the original namespace. Callers own current D1 status. */
export async function verifyOriginalStationSource({sourceId,sourceManifest,readPrivatePackage,readUniquenessCertificate,sourceAuditKey}={}){
 need(is(sourceId,ID)&&is(sourceManifest,H)&&[readPrivatePackage,readUniquenessCertificate].every(x=>typeof x==='function')&&
  sourceAuditKey?.type==='public'&&sourceAuditKey.algorithm?.name==='Ed25519','original-source-bindings');
 const [text,proof]=await Promise.all([readPrivatePackage(sourceManifest),readUniquenessCertificate(sourceId,sourceManifest)]);
 need(typeof text==='string'&&enc.encode(text).length<=524288&&is(proof?.signature,SIG),'original-evidence');
 const p=JSON.parse(text),w=await encodeC38RollPackage(p);
 need(w.text===text&&w.manifest===sourceManifest&&p.id===sourceId&&p.fence.districts.length===8&&p.fence.districts.every((d,i)=>d===i)&&
   eq(proof,{id:p.id,registry:p.registry,identityRoot:p.identityRoot,commitment:p.commitment,basisDigest:p.fence.basisDigest,manifest:sourceManifest,
    parts:p.parts.length,scanned:p.fence.population,distinctRegistered:w.registered},
   ['id','registry','identityRoot','commitment','basisDigest','manifest','parts','scanned','distinctRegistered'])&&
   await crypto.subtle.verify('Ed25519',sourceAuditKey,raw(proof.signature),nationalUniquenessBytes(proof)),'original-roster-proof');
 return F({package:p,sourceAuditSignature:proof.signature,sourceManifest,sourceId,registered:w.registered});
}
export async function verifySourceStationPartWitness({sourceManifest,directoryRoot,sourcePart,leaf,packed}={}){
 need(exact(leaf,leafFields)&&eq(leaf,sourcePart,partFields)&&is(leaf.assignmentRoot,H)&&is(leaf.packedDigest,H)&&
  packed&&typeof packed==='object','sealed-part-leaf');
 const rows=decodeStationRowsV3(packed,opts);
 need(JSON.stringify(packed)===JSON.stringify(encodeStationRowsV3(rows,opts))&&rows.reduce((sum,r)=>sum+r.registered,0)===leaf.registered&&
  await sha([PART,'packed',sourceManifest,directoryRoot,leaf.part,leaf.rollRoot,packed])===leaf.packedDigest,'sealed-part-tampered');
 return F({leaf,packed});
}
export function sourceStationPartWitnessBytes({sourceManifest,directoryRoot,sourceAuditSignature,leaf,signerScope}={}){
 need([sourceManifest,directoryRoot,leaf?.rollRoot,leaf?.assignmentRoot,leaf?.packedDigest].every(x=>is(x,H))&&is(sourceAuditSignature,SIG)&&
  exact(leaf,leafFields)&&n(leaf.part,0,1999)&&leaf.first===leaf.part*50000+1&&n(leaf.count,1,50000)&&n(leaf.registered,0,leaf.count),'unsigned-witness');
 const scope=signerScope===undefined?null:sourceStationSignerScope(signerScope);
 return bytes([scope?'xile-c38-source-station-part/2':PART,'witness',...(scope?[scope.keyId,scope.evidenceVersion]:[]),sourceManifest,
  MAP_VERSION_V3,directoryRoot,sourceAuditSignature,...leafFields.map(k=>leaf[k])]);
}

const imported=x=>crypto.subtle.importKey('raw',raw(x),'Ed25519',false,['verify']);
export function createReusableV3SourceStationReader({readPrivatePackage,readUniquenessCertificate,readSourceStatus,readSealRecord,readPartRecord,
 sourceAuditPublicKey,stationSealPublicKey,isStationSealKeyActive,readPermanentSeal,signerScope,now=Date.now}={}){
 need([readPrivatePackage,readUniquenessCertificate,readSourceStatus,readSealRecord,readPartRecord,isStationSealKeyActive,now].every(x=>typeof x==='function')&&
  [sourceAuditPublicKey,stationSealPublicKey].every(x=>is(x,H))&&sourceAuditPublicKey!==stationSealPublicKey,'private-read-bindings');
 const scope=signerScope===undefined?null:sourceStationSignerScope(signerScope);
 const audit=imported(sourceAuditPublicKey),station=imported(stationSealPublicKey),issued=new WeakSet();
 audit.catch(()=>{});station.catch(()=>{});
 async function assertCurrent(h){
  const at=now(),[status,keyActive]=await Promise.all([readSourceStatus(h.sourceId,h.sourceManifest),
   isStationSealKeyActive(F({publicKey:stationSealPublicKey,...(scope?{signerScope:scope}:{}),issuedAtUtcMs:h.issuedAtUtcMs,expiresAtUtcMs:h.expiresAtUtcMs,nowUtcMs:at}))]);
  const timeless=typeof readPermanentSeal==='function'&&await readPermanentSeal(h);
  need((timeless===true||keyActive===true&&n(at,h.issuedAtUtcMs,h.expiresAtUtcMs-1))&&status?.active===true&&status.sourceId===h.sourceId&&
    status.sourceManifest===h.sourceManifest&&status.sourceAuditSignature===h.sourceAuditSignature&&
    n(status.expiresAtUtcMs,h.expiresAtUtcMs,bound),'revoked-expired-or-divergent-source');
 }
 async function readSeal(manifest){
  need(is(manifest,H),'manifest');const directoryRoot=await directoryRootV3();
  const record=await readSealRecord(manifest,MAP_VERSION_V3,directoryRoot);
  if(record===null||record===undefined)return null;
  need(exact(record,['header','signature'])&&is(record.signature,SIG),'signed-station-seal-required');
  const header=record.header,wire=sourceStationSealBytes(header);
  need((scope?header.format===SCOPED_SOURCE_STATION_SEAL&&sameSourceStationSignerScope(scope,header.signerScope):
   header.format===SOURCE_STATION_SEAL)&&header.sourceManifest===manifest&&header.directoryRoot===directoryRoot&&
   await crypto.subtle.verify('Ed25519',await station,raw(record.signature),wire),'station-seal-signature');
  const sealRoot=hex(await crypto.subtle.digest('SHA-256',bytes([header.format,hex(wire),record.signature])));
  await assertCurrent({...header,sealRoot});
  const {package:p,sourceAuditSignature}=await verifyOriginalStationSource({sourceId:header.sourceId,sourceManifest:manifest,
   readPrivatePackage,readUniquenessCertificate,sourceAuditKey:await audit});
  need(sourceAuditSignature===header.sourceAuditSignature&&p.registry===header.sourceRegistry&&p.commitment===header.sourceCommitment&&
   p.fence.basisDigest===header.basisDigest&&p.parts.length===header.leaves.length&&
   p.parts.every((r,i)=>eq(r,header.leaves[i],partFields)),'original-roster-proof');
  const seal=F({...header,...(scope?{signerScope:scope}:{}),sealRoot,leaves:F(header.leaves.map(x=>F({...x})))});
  await assertCurrent(seal);issued.add(seal);return seal;
 }
 async function verifyPacked(seal,part,packed){
  need(issued.has(seal)&&n(part,0,seal.leaves.length-1)&&packed&&typeof packed==='object','invalid-seal-or-part');
  return verifySourceStationPartWitness({sourceManifest:seal.sourceManifest,directoryRoot:seal.directoryRoot,
   sourcePart:seal.leaves[part],leaf:seal.leaves[part],packed});
 }
 async function readPart(seal,part){
  need(issued.has(seal)&&n(part,0,seal.leaves.length-1),'invalid-seal-or-part');
  await assertCurrent(seal);
  const x=await verifyPacked(seal,part,await readPartRecord(seal.sourceManifest,seal.mappingVersion,seal.directoryRoot,part));
  await assertCurrent(seal);return x;
 }
 async function verifySeal(seal){
  need(issued.has(seal),'invalid-seal');await assertCurrent(seal);return true;
 }
 return F({readSeal,readPart,verifyPacked,verifySeal});
}

