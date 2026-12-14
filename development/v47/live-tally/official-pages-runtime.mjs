// Server configuration for the exact nationwide Pages gateway. No browser
// input selects a binding, signing key, cutoff, audit or result.
import {createNationalWorldInputs} from './official-r-launch-world.mjs';
import {createNationalPackageStore} from './official-r-launch-pending.mjs';
import {createNpcV2PresetAuthority} from './npc-v2-snapshot-authority.mjs';
import {createOfficialCrosswalkJournal} from './official-c38-crosswalk-journal.mjs';
import {newOfficialCertificateReader} from './official-certificate.mjs';
import {custodyOwnerPinsV2} from './official-custody-v2.mjs';
const F=Object.freeze, H=/^[a-f0-9]{64}$/, ID=/^c38-ref-[A-Za-z0-9_-]{1,54}$/, KEY=/^[A-Za-z0-9_-]{1,64}$/;
const fit=(r,x)=>typeof x==='string'&&r.test(x);
const need=(x,c)=>{if(!x)throw Error('national-pages-runtime:'+c);};
const raw=s=>Uint8Array.from(s.match(/../g),b=>parseInt(b,16));
const main=d=>typeof d.withSession==='function'?d.withSession('first-primary'):d;
const read=(d,q,...args)=>args.length?main(d).prepare(q).bind(...args):main(d).prepare(q);
const scope=`FROM xile_new_referendum e JOIN xile_ref_publication_approval a ON a.election_id=e.id
 JOIN xile_ref_publication_seal s ON s.election_id=e.id AND s.plan_digest=a.plan_digest
 JOIN xile_ref_npc_v2_authority w ON w.contest_id=e.id
 JOIN civic_elections c ON c.id=e.id JOIN civic_publications p ON p.election_id=e.id
 WHERE e.rule='xile-next-referendum-equal-v1' AND c.kind='referendum'
 AND a.registry=e.registry AND a.commitment=e.commitment
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked WHERE contest_id=e.id)`;
const titles=`SELECT e.id,e.registry,e.commitment,a.plan_digest,w.manifest_digest,w.manifest_json,c.title ${scope} AND e.id=?`;
const advertised=`SELECT e.id ${scope} ORDER BY e.end_ms DESC,e.id LIMIT 3`;
function settings(value,check){
 need(typeof value==='string'&&value.length<=18000,'binding-config');
 const parsed=JSON.parse(value);need(check(parsed),'binding-shape');return parsed;
}
const keys=x=>Array.isArray(x)&&x.length>=2&&x.length<=30&&x.every(p=>
 fit(KEY,p?.keyId)&&fit(H,p?.publicKey)&&typeof p?.role==='string');
export function createOfficialPagesRuntime(source){
 return async function resolve(env){
  const db=env?.XILE_ELECTION_DB,world=env?.XILE_WORLD_DB,site=env?.XILE_DB;
  need(env?.XILE_C38_PUBLIC_RELEASE==='enabled'&&env.XILE_C38_ENVIRONMENT==='production'&&
   db?.prepare&&world?.prepare&&site?.prepare&&new Set([db,world,site]).size===3&&
   fit(H,env.XILE_C38_BUILD_DIGEST)&&fit(H,env.XILE_C38_TRUST_ROOT),'deployment');
  const publicPins=settings(env.XILE_C38_CUSTODY_PINS,x=>x?.owner&&Array.isArray(x.signers)&&x.signers.length===3);
  const custody=await custodyOwnerPinsV2(publicPins,env.XILE_OWNER_UID);
  need(custody.trustRoot===env.XILE_C38_TRUST_ROOT,'trust-root');
  const approvers=settings(env.XILE_C38_SNAPSHOT_PINS,keys),stationPins=settings(env.XILE_C38_STATION_PINS,keys);
  const requiredRoles=env.XILE_C38_STATION_TALLY==='enabled'?['directory','roll-witness','tally-auditor']:['directory','roll-witness'];
  need(stationPins.length===requiredRoles.length&&new Set(stationPins.map(x=>x.role)).size===requiredRoles.length&&stationPins.every(x=>requiredRoles.includes(x.role))&&
   new Set(approvers.map(x=>x.role)).size===2&&approvers.every(x=>['simulation-curator','election-auditor'].includes(x.role)),
   'technical-roles');
  const lifecycle=env.XILE_C38_WORLD_EXPORT,drafts=env.XILE_OWNER_DRAFT_READ;
  need(typeof lifecycle?.readCoverage==='function'&&typeof lifecycle?.readBinding==='function'&&
   typeof drafts?.readBoundDraft==='function'&&typeof env.XILE_OWNER_DRAFTS?.fetch==='function'&&
   typeof env.XILE_OWNER_APPROVAL?.fetch==='function'&&fit(KEY,env.XILE_C38_ORIGIN_KID)&&
   fit(H,env.XILE_C38_ORIGIN_PUB)&&fit(H,env.XILE_C38_UNIQUENESS_PUB)&&
   fit(H,env.XILE_C38_PLAYER_ROLL_HMAC),'private-bindings');
  const pubs=[...custody.signers.map(x=>x.publicKey),custody.owner.publicKey,...approvers.map(x=>x.publicKey),
   ...stationPins.map(x=>x.publicKey),env.XILE_C38_ORIGIN_PUB,env.XILE_C38_UNIQUENESS_PUB];
  need(new Set(pubs).size===pubs.length,'reused-key');
  const keyBytes=raw(env.XILE_C38_PLAYER_ROLL_HMAC);
  let playerRollKey;
  try{playerRollKey=await crypto.subtle.importKey('raw',keyBytes,{name:'HMAC',hash:'SHA-256'},false,['sign']);}
  finally{keyBytes.fill(0);}
  const trustedUniquenessKey=await crypto.subtle.importKey('raw',raw(env.XILE_C38_UNIQUENESS_PUB),'Ed25519',false,['verify']);
  const {eligibility,readClock}=createNationalWorldInputs({env,source,playerRollKey});
  const readApprovedPreset=createNpcV2PresetAuthority({db,approvers,readClock,readUtcNow:Date.now});
  const lifecycleAuthority=F({keyId:env.XILE_C38_ORIGIN_KID,publicKey:env.XILE_C38_ORIGIN_PUB,
   readCoverage:x=>lifecycle.readCoverage(x),readBinding:x=>lifecycle.readBinding(x)});
  const packages=createNationalPackageStore({env,eligibility,readClock,readApprovedPreset,trustedUniquenessKey,
   publicPins,lifecycleAuthority,readBoundDraft:id=>drafts.readBoundDraft(id)});
  const {readApprovedCrosswalk}=createOfficialCrosswalkJournal({db,pins:stationPins.filter(x=>x.role!=='tally-auditor')});
  const certificateReader=newOfficialCertificateReader({db:main(db),certifierKeys:custody.signers.filter(x=>x.scope==='certifier')});
  async function readAdvertisedContestIds(){
   const r=await read(db,advertised).all();
   need(r?.success===true&&Array.isArray(r.results)&&r.results.length<=3&&r.results.every(x=>fit(ID,x?.id)),'directory');
   return r.results.map(x=>x.id);
  }
  async function verifyPublishedTitle(v){
   if(!fit(ID,v?.id)||![v.registry,v.commitment,v.planDigest,v.manifestDigest].every(x=>fit(H,x)))return null;
   const row=await read(db,titles,v.id).first();
   if(!row||row.registry!==v.registry||row.commitment!==v.commitment||row.plan_digest!==v.planDigest||
    row.manifest_digest!==v.manifestDigest||row.manifest_json!==v.manifestJson||
    typeof row.manifest_json!=='string'||row.manifest_json.length>16000||typeof row.title!=='string')return null;
   const a=await readApprovedPreset({id:v.id,text:row.title,worldMs:JSON.parse(row.manifest_json).worldMs,registry:v.registry});
   if(a?.verified!==true||a.authorityPin!==v.manifestDigest||a.text!==row.title)return null;
   const still=await read(db,titles,v.id).first();
   if(!still||!Object.keys(row).every(k=>row[k]===still[k]))return null;
   return F({verified:true,id:v.id,registry:v.registry,planDigest:v.planDigest,manifestDigest:v.manifestDigest,title:row.title});
  }
  return F({source,playerRollKey,publicPins,buildDigest:env.XILE_C38_BUILD_DIGEST,approvers,stationPins,certificateReader,
   verifyPublishedTitle,readAdvertisedContestIds,readPrivatePackage:packages.readPrivatePackage,
   readUniquenessCertificate:packages.readUniquenessCertificate,trustedUniquenessKey,readApprovedCrosswalk,
   verifyReleaseLifecycle:packages.verifyLifecycle});
 };
}
