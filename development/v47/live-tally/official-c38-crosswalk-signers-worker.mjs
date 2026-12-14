import {createV3OnlineStationRoleSigner} from './online-first-npc-patch/v3-online-station-attestation.mjs';
// Two technical crosswalk attestations on a real, cryptographically confirmed
// owner release. This service never creates a grant or publishes a poll.
import {WorkerEntrypoint} from 'cloudflare:workers';
import {createPrimaryOwnerGrantReaderV2} from './official-owner-grant.mjs';
import {createOfficialOwnerCustodyV2} from './official-custody-v2.mjs';
import {createOfficialCrosswalkJournal} from './official-c38-crosswalk-journal.mjs';
import {nationalCrosswalkRootsV2,nationalCrosswalkMessageV2} from './official-national-crosswalk-v2.mjs';
import {MAP_VERSION,ONLINE} from './official-national-station-v2.mjs';
const H=/^[a-f0-9]{64}$/,SIG=/^[a-f0-9]{128}$/,K=/^[A-Za-z0-9_-]{1,64}$/,ID=/^c38-ref-[a-f0-9-]{36}$/;
const fit=(p,v)=>typeof v==='string'&&p.test(v);
const need=(x,c)=>{if(!x)throw Error('c38-station-control:'+c);};
const hex=x=>Array.from(new Uint8Array(x),b=>b.toString(16).padStart(2,'0')).join('');
const from=x=>Uint8Array.from(x.match(/../g),b=>parseInt(b,16));
const primary=d=>typeof d.withSession==='function'?d.withSession('first-primary'):d;
const deny=()=>new Response(null,{status:403,headers:{'cache-control':'private,no-store'}});
const query="SELECT p.election_id,p.registry,p.commitment,p.npc_manifest,p.player_roll_root,p.plan_digest,p.clock_revision,a.manifest_digest,a.manifest_json,f.basis_digest,f.fence_json FROM xile_ref_publication_approval p JOIN xile_ref_national_fences f ON f.election_id=p.election_id JOIN xile_ref_npc_v2_authority a ON a.contest_id=p.election_id JOIN xile_ref_national_packages n ON n.election_id=p.election_id AND n.manifest=p.npc_manifest JOIN civic_elections e ON e.id=p.election_id WHERE p.election_id=? AND e.kind='referendum' AND e.opens_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=p.election_id) AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id=p.election_id)";
async function config(env,id){
 const db=env?.XILE_ELECTION_DB,D=env?.XILE_OWNER_DRAFT_READ,R=env?.XILE_C38_ROLL_EVIDENCE;
 need(fit(ID,id)&&env.ENVIRONMENT==='production'&&env.XILE_C38_STATION_CONTROL==='verified-owner-release-only/1'&&
  db?.prepare&&!env.XILE_DB&&!env.OWNER_APPROVAL_ED25519_PKCS8&&!env.CUSTODY_ED25519_PKCS8&&D?.readBoundDraft&&R?.readPendingPackage&&R?.readUniquenessCertificate,'private-bindings');
 const ps=JSON.parse(env.XILE_C38_STATION_PINS??'null');
 need(Array.isArray(ps)&&ps.length===2&&ps.some(x=>x.role==='directory')&&ps.some(x=>x.role==='roll-witness')&&new Set(ps.map(x=>x.publicKey)).size===2&&ps.every(x=>fit(H,x.publicKey)&&fit(K,x.keyId)),'independent-role-pins');
 const custody=await createOfficialOwnerCustodyV2({env,publicPins:JSON.parse(env.XILE_C38_CUSTODY_PINS),buildDigest:env.XILE_C38_BUILD_DIGEST,readCurrentGrant:createPrimaryOwnerGrantReaderV2(env)});
 async function evidence(){
  const [d,r,k,p]=await Promise.all([D.readBoundDraft(id),primary(db).prepare(query).bind(id).first(),custody.readVerifiedRelease(id),R.readPendingPackage(id)]);
  const basis=JSON.parse(r?.fence_json??'null'),signed=JSON.parse(r?.manifest_json??'null'),clockRevision=Number(r?.clock_revision);
  need(d?.id===id&&r?.election_id===id&&k?.id===id&&k.confirmed===true&&k.status==='enabled'&&k.preview===false&&k.planDigest===r.plan_digest&&
   k.npcAuthorityDigest===r.manifest_digest&&p?.id===id&&p.manifest===r.npc_manifest&&basis?.basisDigest===r.basis_digest&&basis.contestId===id&&
   signed?.snapshotRoot&&signed.registry===r.registry&&clockRevision===d.clockRevision&&clockRevision===basis.clockRevision&&
   d.playerRollRoot===r.player_roll_root,'unverified-or-stale-owner-release');
  const a=await R.readUniquenessCertificate(id,r.npc_manifest);
  need(a?.id===id&&a.manifest===r.npc_manifest&&a.basisDigest===r.basis_digest&&a.commitment===r.commitment&&a.registry===r.registry&&fit(SIG,a.signature),'invalid-roll-signature');
  const x={id,registry:r.registry,commitment:r.commitment,npcManifest:r.npc_manifest,frozenWorldMs:basis.cutoffWorldMs,snapshotRoot:signed.snapshotRoot,
   authorityPin:r.manifest_digest,scope:'nationwide-referendum-only',mappingVersion:MAP_VERSION,kind:'referendum',environment:'production',preview:false,
   onlineStationId:ONLINE,directoryRevision:MAP_VERSION,playerRollRoot:r.player_roll_root,planDigest:r.plan_digest,clockRevision};
  return Object.freeze({...x,...await nationalCrosswalkRootsV2(x)});
 }
 return {db,ps,evidence};
}
export default {fetch:deny};
export class C38CrosswalkSigner extends WorkerEntrypoint{
 async fetch(){return deny();}
 async attest(id){
  const env=this.env;
  need(arguments.length===1&&['directory','roll-witness'].includes(env.C38_CROSSWALK_ROLE),'signer-scope');
  const {ps,evidence}=await config(env,id),keyId=env.C38_CROSSWALK_KEY_ID,role=env.C38_CROSSWALK_ROLE;
  const key=ps.find(x=>x.role===role&&x.keyId===keyId),approved=await evidence();
  need(key&&fit(/^302e020100300506032b657004220420[a-f0-9]{64}$/,env.C38_CROSSWALK_PRIVATE_KEY),'signer-key');
  const b=from(env.C38_CROSSWALK_PRIVATE_KEY);let privateKey;
  try{privateKey=await crypto.subtle.importKey('pkcs8',b,'Ed25519',false,['sign']);}finally{b.fill(0);}
  const wire=await nationalCrosswalkMessageV2({kind:'crosswalk',role,keyId,approval:approved});
  const pub=await crypto.subtle.importKey('raw',from(key.publicKey),'Ed25519',false,['verify']);
  const signature=hex(await crypto.subtle.sign('Ed25519',privateKey,wire));
  need(await crypto.subtle.verify('Ed25519',pub,from(signature),wire)&&JSON.stringify(await evidence())===JSON.stringify(approved),'invalid-signer-proof');
  return {role,keyId,signature};
 }
}
export class C38CrosswalkRegistrar extends WorkerEntrypoint{
 async fetch(){return deny();}
 async attest(id){
  const env=this.env;
  need(arguments.length===1&&!env.C38_CROSSWALK_PRIVATE_KEY&&env.XILE_C38_DIRECTORY_SIGNER?.attest&&env.XILE_C38_ROLL_WITNESS?.attest&&
   env.XILE_C38_DIRECTORY_SIGNER!==env.XILE_C38_ROLL_WITNESS,'registrar-scope');
  const {db,ps,evidence}=await config(env,id),approval=await evidence();
  const proofs=await Promise.all([env.XILE_C38_DIRECTORY_SIGNER.attest(id),env.XILE_C38_ROLL_WITNESS.attest(id)]);
  need(JSON.stringify(await evidence())===JSON.stringify(approval),'changed-before-journal');
  const j=createOfficialCrosswalkJournal({db,pins:ps});await j.stage({kind:'crosswalk',approval,proofs});
  const r=await j.readApprovedCrosswalk(approval);
  need(r?.verified===true&&r.id===id&&r.stationIds.length===1024&&r.directoryRoot===approval.directoryRoot,'invalid-journal-proof');
  return {id,verified:true,stations:r.stationIds.length,directoryRoot:r.directoryRoot,crosswalkRoot:r.crosswalkRoot};
 }
}

export class C38V3CrosswalkSigner extends WorkerEntrypoint{
 async fetch(){return deny();}
 async attestOnline(kind,id){
  const e=this.env,role=e.C38_CROSSWALK_ROLE,keyId=e.C38_CROSSWALK_KEY_ID;
  need(arguments.length===2&&fit(ID,id)&&['crosswalk','station-plan','partitions'].includes(kind)&&
   e.ENVIRONMENT==='production'&&e.XILE_C38_V3_ONLINE_STATION_SIGNING==='1'&&
   ['directory','roll-witness'].includes(role)&&!e.OWNER_APPROVAL_ED25519_PKCS8&&
   e.V3_ATTEST_AUTHORITY?.readOnlinePin&&e.V3_INDEX_AUTHORITY?.readOnlineCandidate,'private online station signing scope');
  const existing=JSON.parse(e.XILE_C38_STATION_PINS);
  const roleKeys=JSON.parse(e.XILE_C38_V3_STATION_ROLE_SCOPE);
  need(roleKeys.length===2&&new Set(roleKeys.map(p=>p.role)).size===2&&
   new Set(roleKeys.map(p=>p.publicKey)).size===2&&new Set(roleKeys.map(p=>p.custodianId)).size===2&&
   roleKeys.every(p=>existing.some(old=>old.role===p.role&&old.keyId===p.keyId&&old.publicKey===p.publicKey))&&
   roleKeys.some(p=>p.role===role&&p.keyId===keyId)&&
   fit(/^302e020100300506032b657004220420[a-f0-9]{64}$/,e.C38_CROSSWALK_PRIVATE_KEY),'independent online station role keys');
  const bytes=from(e.C38_CROSSWALK_PRIVATE_KEY);let key;
  try{key=await crypto.subtle.importKey('pkcs8',bytes,'Ed25519',false,['sign']);}finally{bytes.fill(0);}
  const sign=createV3OnlineStationRoleSigner({enabled:true,role,keyId,roleKeys,
   readPrimaryPin:target=>e.V3_ATTEST_AUTHORITY.readOnlinePin(target),
   readIndependentCandidate:(k,target)=>e.V3_INDEX_AUTHORITY.readOnlineCandidate(k,target),
   signBytes:async wire=>hex(await crypto.subtle.sign('Ed25519',key,wire))
  });
  return sign(kind,id);
 }
 async attest(id){
  const env=this.env,keyId=env.C38_CROSSWALK_KEY_ID,role=env.C38_CROSSWALK_ROLE;
  need(arguments.length===1&&fit(ID,id)&&env.ENVIRONMENT==='production'&&['directory','roll-witness'].includes(role)&&
   env.V3_ATTEST_AUTHORITY?.prepareCrosswalk&&!env.OWNER_APPROVAL_ED25519_PKCS8,'v3 signer scope');
  const pin=JSON.parse(env.XILE_C38_STATION_PINS).find(x=>x.keyId===keyId&&x.role===role);
  need(pin&&fit(H,pin.publicKey)&&fit(/^302e020100300506032b657004220420[a-f0-9]{64}$/,env.C38_CROSSWALK_PRIVATE_KEY),'v3 key scope');
  const approved=await env.V3_ATTEST_AUTHORITY.prepareCrosswalk(id),signedAtUtcMs=Date.now();
  need(approved?.format==='xile-official-national-station-attestation/3'&&approved.kind==='crosswalk'&&approved.id===id&&
   approved.scope==='nationwide-referendum-only'&&approved.mappingVersion==='xile-national-station-policy-v3'&&
   Number.isSafeInteger(approved.opensAtUtcMs)&&signedAtUtcMs<approved.opensAtUtcMs&&
   [approved.npcManifest,approved.planDigest,approved.crosswalkRoot,approved.directoryRoot].every(x=>fit(H,x)),'unverified V3 attestation');
  const wire=new TextEncoder().encode(JSON.stringify([approved.format,'crosswalk',role,keyId,signedAtUtcMs,approved]));
  const b=from(env.C38_CROSSWALK_PRIVATE_KEY);let privateKey;
  try{privateKey=await crypto.subtle.importKey('pkcs8',b,'Ed25519',false,['sign']);}finally{b.fill(0);}
  const publicKey=await crypto.subtle.importKey('raw',from(pin.publicKey),'Ed25519',false,['verify']);
  const signature=hex(await crypto.subtle.sign('Ed25519',privateKey,wire));
  need(await crypto.subtle.verify('Ed25519',publicKey,from(signature),wire)&&
    JSON.stringify(await env.V3_ATTEST_AUTHORITY.prepareCrosswalk(id))===JSON.stringify(approved),'changed V3 release');
  return {role,keyId,signedAtUtcMs,signature};
 }

 async attestIndex(id){return this.attestV3Next(id,'index');}
 async attestPartition(id){return this.attestV3Next(id,'partitions');}
 async attestV3Next(id,kind){
  const e=this.env,role=e.C38_CROSSWALK_ROLE,keyId=e.C38_CROSSWALK_KEY_ID;
  need(fit(ID,id)&&['index','partitions'].includes(kind)&&['directory','roll-witness'].includes(role)&&e.ENVIRONMENT==='production'&&
   e.V3_INDEX_AUTHORITY?.prepareIndex&&e.V3_INDEX_AUTHORITY?.preparePartition&&!e.OWNER_APPROVAL_ED25519_PKCS8,'v3 station signer scope');
  const pin=JSON.parse(e.XILE_C38_STATION_PINS).find(p=>p.keyId===keyId&&p.role===role);
  need(pin&&fit(H,pin.publicKey)&&fit(/^302e020100300506032b657004220420[a-f0-9]{64}$/,e.C38_CROSSWALK_PRIVATE_KEY),'v3 key scope');
  const read=()=>kind==='index'?e.V3_INDEX_AUTHORITY.prepareIndex(id):e.V3_INDEX_AUTHORITY.preparePartition(id);
  const a=await read(),signedAtUtcMs=Date.now();
  need(a?.id===id&&fit(H,a.planRoot)&&signedAtUtcMs<(kind==='index'?a.binding?.opensAtUtcMs:a.opensAtUtcMs),'late or unmatched V3 plan');
  const wire=kind==='index'?(()=>{
   const b=a.binding;
   need(b?.id===id&&b.mappingVersion==='xile-national-station-policy-v3'&&b.rollKind==='new-contest-signed-roll-v1'&&
    [b.npcManifest,b.planDigest,b.crosswalkRoot,b.directoryRoot].every(x=>fit(H,x)),'invalid V3 index plan');
   return ['xile-official-station-index/3','freeze',role,keyId,signedAtUtcMs,b,a.planRoot];
  })():(()=>{
   need(a.format==='xile-official-national-station-attestation/3'&&a.kind==='partitions'&&a.mappingVersion==='xile-national-station-policy-v3'&&
     fit(H,a.partitionRoot)&&fit(H,a.npcManifest),'invalid V3 partition plan');
   return [a.format,'partitions',role,keyId,signedAtUtcMs,a];
  })();
  const input=new TextEncoder().encode(JSON.stringify(wire)),secret=from(e.C38_CROSSWALK_PRIVATE_KEY);
  let privateKey;try{privateKey=await crypto.subtle.importKey('pkcs8',secret,'Ed25519',false,['sign']);}finally{secret.fill(0);}
  const v=await crypto.subtle.importKey('raw',from(pin.publicKey),'Ed25519',false,['verify']);
  const signature=hex(await crypto.subtle.sign('Ed25519',privateKey,input));
  need(await crypto.subtle.verify('Ed25519',v,from(signature),input)&&JSON.stringify(await read())===JSON.stringify(a),'V3 plan changed while signing');
  return {role,keyId,signedAtUtcMs,signature};
 }
}