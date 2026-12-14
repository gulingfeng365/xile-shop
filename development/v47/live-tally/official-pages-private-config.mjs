// Production-only wiring for the compiled Pages gateway. Build this with the
// independently verified historical catalog source; no client input is config.
// D1 tables and private binding reads supply evidence; no trusted fallback.
import {newCanonicalPublicationClock} from './publication-gate.mjs';
import {createNpcV2PresetAuthority} from './npc-v2-snapshot-authority.mjs';
import {newOfficialCertificateReader} from './official-certificate.mjs';
import {createOfficialNationalCrosswalkV2} from './official-national-crosswalk-v2.mjs';
const F=Object.freeze, h=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const validId=x=>typeof x==='string'&&/^c38-ref-[A-Za-z0-9_-]{1,54}$/.test(x);
const need=(x,m)=>{if(!x)throw Error('national-runtime:'+m);};
const unhex=x=>Uint8Array.from(x.match(/../g),v=>parseInt(v,16));
const primary=d=>typeof d.withSession==='function'?d.withSession('first-primary'):d;
const query=`SELECT e.id FROM xile_new_referendum e
 JOIN xile_ref_publication_approval a ON a.election_id=e.id
 JOIN xile_ref_publication_seal s ON s.election_id=e.id AND s.plan_digest=a.plan_digest
 JOIN xile_ref_npc_v2_authority n ON n.contest_id=e.id
 WHERE e.id GLOB 'c38-ref-*'
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id=e.id)
 ORDER BY e.end_ms DESC,e.id LIMIT 3`;
const names=['readPrivatePackage','readUniquenessCertificate','readCrosswalkApproval','readCrosswalkProofs'];
function exactKeys(o,keys){return o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));}
export function createNationalPagesConfig(source){
 need(source?.pins?.schema==='c38-census-1'&&source.pins.total===25000000&&
  source.pins.officialVoting===false&&source.pins.liveState===false&&typeof source.read==='function','catalog-pin');
 return async function resolveNationalPages(env){
  const db=env?.XILE_ELECTION_DB, world=env?.XILE_WORLD_DB, accounts=env?.XILE_DB;
  const evidence=env?.XILE_C38_EVIDENCE;
  need(env?.XILE_C38_PUBLIC_RELEASE==='enabled'&&new Set([db,world,accounts]).size===3&&
   [db,world,accounts].every(x=>typeof x?.prepare==='function')&&names.every(n=>typeof evidence?.[n]==='function')
   &&h(env.XILE_NATIONAL_BUILD_DIGEST)&&h(env.XILE_PLAYER_ROLL_HMAC_HEX)&&
   typeof env.XILE_NATIONAL_PUBLIC_PINS==='string'&&env.XILE_NATIONAL_PUBLIC_PINS.length<=16000,'bindings');
  const pin=JSON.parse(env.XILE_NATIONAL_PUBLIC_PINS);
  need(exactKeys(pin,['publicPins','approvers','stationPins','crosswalkPins','uniquenessPublicKey'])&&
   h(pin.uniquenessPublicKey)&&pin.publicPins?.owner?.officialId===env.XILE_OWNER_UID&&
   Array.isArray(pin.publicPins?.signers)&&pin.publicPins.signers.length===3&&
   Array.isArray(pin.approvers)&&Array.isArray(pin.stationPins)&&Array.isArray(pin.crosswalkPins)&&
   [pin.publicPins.owner,...pin.publicPins.signers,...pin.approvers,...pin.stationPins,...pin.crosswalkPins]
   .every(x=>h(x?.publicKey)&&x.publicKey!==pin.uniquenessPublicKey),'pins');
  const raw=unhex(env.XILE_PLAYER_ROLL_HMAC_HEX);let playerRollKey;
  try{playerRollKey=await crypto.subtle.importKey('raw',raw,{name:'HMAC',hash:'SHA-256'},false,['sign']);}finally{raw.fill(0);}
  const trustedUniquenessKey=await crypto.subtle.importKey('raw',unhex(pin.uniquenessPublicKey),'Ed25519',false,['verify']);
  const readClock=newCanonicalPublicationClock(world);
  const readNpc=createNpcV2PresetAuthority({db,approvers:pin.approvers,readClock,readUtcNow:()=>Date.now()});
  const certificateReader=newOfficialCertificateReader({db,certifierKeys:pin.publicPins.signers.filter(x=>x.scope==='certifier')});
  const crosswalk=createOfficialNationalCrosswalkV2({pins:pin.crosswalkPins,
   readCurrentApproval:q=>evidence.readCrosswalkApproval(q),readDetachedProofs:q=>evidence.readCrosswalkProofs(q)});
  async function verifyPublishedTitle(q){
   if(!validId(q?.id)||![q.registry,q.planDigest,q.manifestDigest,q.commitment].every(h)
    ||typeof q.manifestJson!=='string'||q.manifestJson.length>16000)return null;
   try{
    const p=JSON.parse(q.manifestJson);
    if(p.id!==q.id||p.registry!==q.registry||typeof p.text!=='string'||!Number.isSafeInteger(p.worldMs))return null;
    const a=await readNpc({id:q.id,text:p.text,registry:q.registry,worldMs:p.worldMs});
    if(a?.verified!==true||a.authorityPin!==q.manifestDigest||a.registry!==q.registry||a.text!==p.text||a.id!==q.id)return null;
    return F({verified:true,id:q.id,registry:q.registry,manifestDigest:q.manifestDigest,planDigest:q.planDigest,title:a.text});
   }catch{return null;}
  }
  return F({source,playerRollKey,publicPins:pin.publicPins,buildDigest:env.XILE_NATIONAL_BUILD_DIGEST,
   approvers:pin.approvers,stationPins:pin.stationPins,certificateReader,verifyPublishedTitle,
   readAdvertisedContestIds:async()=>{const r=await primary(db).prepare(query).all();need(Array.isArray(r?.results)&&r.results.length<=3&&r.results.every(x=>validId(x.id)),'advertised-contests');return r.results.map(x=>x.id);},
   readPrivatePackage:m=>h(m)?evidence.readPrivatePackage(m):null,
   readUniquenessCertificate:(id,m)=>validId(id)&&h(m)?evidence.readUniquenessCertificate(id,m):null,
   trustedUniquenessKey,readApprovedCrosswalk:crosswalk.readApprovedCrosswalk});
 };
}
