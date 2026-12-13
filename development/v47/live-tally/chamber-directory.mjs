// Workers/D1 read adapters only. Existing scenario maps and unverified account
// names are never consulted. No application or migration seeds are provided.
const FORMAT='xile-official-territory-directory/1';
const TIERS=['federal','state','city','district'];
const ROLES=['territory-registrar','election-auditor'];
const SEATS=Object.freeze({federal:[500,150],state:[250,100],city:[150,50],district:[50,20]});
const ID=/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const CID=/^[\p{L}\p{N}][\p{L}\p{N}_.:-]{0,95}$/u;
const NPC=/^PN[0-9]{9}$/;
const HX=/^[a-f0-9]{64}$/, SIG=/^[a-f0-9]{128}$/;
const UTC_MAX=253402271999999;
const is=(x,r)=>typeof x==='string'&&r.test(x)&&x.normalize('NFC')===x;
const n=(x,a=0,b=UTC_MAX)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const te=new TextEncoder(), bytes=x=>Uint8Array.from(x.match(/../g),s=>parseInt(s,16));
const hex=x=>Array.from(new Uint8Array(x),b=>b.toString(16).padStart(2,'0')).join('');
const need=(x,m)=>{if(!x)throw new Error('chamber-directory:'+m);};
const order=(a,b)=>a<b?-1:a>b?1:0;
const frozen=(a)=>Object.freeze(a);
const exactly=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));

export function normalizeTerritoryManifest(m) {
 need(exactly(m,['format','revision','version','basisDigest','fromWorldMs','untilWorldMs','units'])
  &&m.format===FORMAT&&is(m.revision,ID)&&n(m.version,1,2147483647)&&is(m.basisDigest,HX)
  &&n(m.fromWorldMs)&&(m.untilWorldMs===null||n(m.untilWorldMs,m.fromWorldMs+1))
  &&Array.isArray(m.units)&&n(m.units.length,4,8192),'bad-official-territory-manifest');
 const units=new Map();
 for(const u of m.units){
  need(exactly(u,['id','tier','parentId'])&&is(u.id,ID)&&TIERS.includes(u.tier)&&!units.has(u.id)
   &&(u.tier==='federal'?u.parentId===null:is(u.parentId,ID)),'invalid-or-duplicate-territory-unit');
  units.set(u.id,frozen({id:u.id,tier:u.tier,parentId:u.parentId}));
 }
 const values=[...units.values()];
 need(values.filter(u=>u.tier==='federal').length===1&&TIERS.every(t=>values.some(u=>u.tier===t)),'missing-territory-tier');
 for(const u of values)
  if(u.parentId!==null)need(units.get(u.parentId)?.tier===TIERS[TIERS.indexOf(u.tier)-1],'invalid-territory-parent-chain');
 return frozen({format:FORMAT,revision:m.revision,version:m.version,basisDigest:m.basisDigest,
  fromWorldMs:m.fromWorldMs,untilWorldMs:m.untilWorldMs,units:frozen(values.sort((a,b)=>order(a.id,b.id)))});
}
export async function territoryManifestRoot(manifest){
 return hex(await crypto.subtle.digest('SHA-256',te.encode(JSON.stringify(normalizeTerritoryManifest(manifest)))));
}
export function territoryApprovalBytes({revision,root,role,keyId,signedAtUtcMs}){
 need(is(revision,ID)&&is(root,HX)&&ROLES.includes(role)&&is(keyId,ID)&&n(signedAtUtcMs),'invalid-territory-approval');
 return te.encode(JSON.stringify([FORMAT,'approve',revision,root,role,keyId,signedAtUtcMs]));
}
// Key list is trusted server custody configuration; revocation uses real UTC.
// A later key rotation does not retroactively reclassify previously valid signatures.
function custody(entries){
 need(Array.isArray(entries)&&n(entries.length,2,32),'missing-territory-trust-keys');
 const map=new Map(),material=new Set();
 for(const k of entries){
  need(k&&is(k.keyId,ID)&&is(k.officialId,ID)&&ROLES.includes(k.role)&&is(k.publicKey,HX)
   &&n(k.notBeforeUtcMs)&&n(k.notAfterUtcMs,k.notBeforeUtcMs+1)
   &&(k.revokedAtUtcMs===null||n(k.revokedAtUtcMs,k.notBeforeUtcMs))
   &&!map.has(k.keyId)&&!material.has(k.publicKey),'bad-territory-trust-key');
  const copy={...k,key:crypto.subtle.importKey('raw',bytes(k.publicKey),'Ed25519',false,['verify'])};
  // Invalid trusted key material is denied by verify() rather than throwing at bootstrap.
  copy.key.catch(()=>{});
  map.set(k.keyId,frozen(copy));material.add(k.publicKey);
 }
 need(ROLES.every(r=>entries.some(x=>x.role===r)),'missing-territory-trust-role');
 return map;
}
const rowSql=`SELECT v.revision,v.version_no,v.root,v.manifest_json,
 (SELECT json_group_array(json_array(role,key_id,signed_at_utc_ms,signature))
   FROM (SELECT role,key_id,signed_at_utc_ms,signature FROM xile_official_territory_approval
         WHERE revision=v.revision ORDER BY role)) AS approvals_json
 FROM xile_official_territory_version v WHERE v.revision=?`;
export function createChamberTerritoryDirectory({db,approvalKeys,readServerUtcMs}={}){
 need(typeof db?.prepare==='function'&&typeof readServerUtcMs==='function','trusted-directory-bindings-required');
 const trust=custody(approvalKeys);
 async function read({revision,expectedRoot,frozenWorldMs}={}){
  need(is(revision,ID)&&is(expectedRoot,HX)&&n(frozenWorldMs),'exact-territory-version-required');
  const primary=typeof db.withSession==='function'?db.withSession('first-primary'):db;
  const [row,utc]=await Promise.all([primary.prepare(rowSql).bind(revision).first(),readServerUtcMs()]);
  need(row?.revision===revision&&row.root===expectedRoot&&n(utc)
   &&typeof row.manifest_json==='string'&&n(row.manifest_json.length,1,1_500_000),'official-territory-version-unavailable');
  const manifest=normalizeTerritoryManifest(JSON.parse(row.manifest_json));
  need(manifest.revision===revision&&manifest.version===row.version_no
   &&manifest.fromWorldMs<=frozenWorldMs&&(manifest.untilWorldMs===null||frozenWorldMs<manifest.untilWorldMs)
   &&await territoryManifestRoot(manifest)===expectedRoot,'official-territory-manifest-mismatch');
  const approvals=JSON.parse(row.approvals_json);
  need(Array.isArray(approvals)&&approvals.length===ROLES.length,'missing-territory-approvals');
  const signers=new Set();
  for(const role of ROLES){
   const r=approvals.find(a=>Array.isArray(a)&&a[0]===role);
   const [,keyId,signedAtUtcMs,signature]=r??[];
   const k=trust.get(keyId);
   need(r?.length===4&&k?.role===role&&is(signature,SIG)&&n(signedAtUtcMs,k.notBeforeUtcMs,utc)
    &&signedAtUtcMs<k.notAfterUtcMs&&(k.revokedAtUtcMs===null||signedAtUtcMs<k.revokedAtUtcMs)&&!signers.has(k.officialId)
    &&await crypto.subtle.verify('Ed25519',await k.key,bytes(signature),territoryApprovalBytes({revision,root:expectedRoot,role,keyId,signedAtUtcMs})),
   'unverified-territory-approval');
   signers.add(k.officialId);
  }
  const units=manifest.units, index=new Map(units.map(u=>[u.id,u]));
  return frozen({
   // Existing createChamberVerifier directory argument is adapted without a fallback revision.
   verifierDirectory:frozen({approved:true,revision,frozenWorldMs,units}),
   readTerritory(tier,scopeId){
    if(!TIERS.includes(tier)||!is(scopeId,ID)||index.get(scopeId)?.tier!==tier)return null;
    const lineage=[];
    for(let u=index.get(scopeId);u;u=index.get(u.parentId))lineage.unshift(u);
    return frozen({official:true,root:expectedRoot,version:manifest.version,
     capacities:frozen([...SEATS[tier]]),lineage:frozen(lineage)});
   },
  });
 }
 return frozen({read});
}

const requestFields=['revision','directoryRevision','frozenWorldMs','periodId'];
const matchesPin=(source,request)=>requestFields.every(k=>Object.hasOwn(source??{},k)&&source[k]===request[k]);
function rowsOf(envelope,cids,type){
 const expected=new Set(cids), found=new Map();
 need(envelope&&Array.isArray(envelope.rows)&&envelope.rows.length<=expected.size,'invalid-'+type+'-rows');
 for(const row of envelope.rows){
  need(expected.has(row?.cid)&&!found.has(row.cid),'extraneous-or-duplicate-'+type+'-cid');
  found.set(row.cid,row);
 }
 return found;
}
// Constitution and eligibility come from the passed frozen roster and directory.
// Cross-check active account linkage at the same immutable game instant, not a
// current alias lookup. The real resolver must not map plain accounts to CIDs by
// guesswork or use render model IDs. NPC identities are proven per queried set;
// there is no scan or regeneration for a missing source record.
export function createChamberCidBridge({pin,readApprovedRoster,readPlayerIdentities,readNpcIdentities}={}){
 need([readApprovedRoster,readPlayerIdentities,readNpcIdentities].every(f=>typeof f==='function')
  &&requestFields.every(k=>k==='frozenWorldMs'?n(pin?.[k]):is(pin?.[k],CID))
  &&is(pin.playerIdentityRoot,HX)&&is(pin.npcIdentityRoot,HX)&&pin.playerIdentityRoot!==pin.npcIdentityRoot
  &&is(pin.rosterRoot,HX),'trusted-cid-bridge-pins-required');
 const locked=frozen({...pin});
 return async function readRoster(request){
  need(matchesPin(locked,request??{})&&Array.isArray(request.cids)&&n(request.cids.length,1,512)
    &&request.cids.every(cid=>is(cid,CID))&&new Set(request.cids).size===request.cids.length,'exact-roster-request-required');
  const context=frozen(Object.fromEntries(requestFields.map(k=>[k,request[k]])));
  const cids=frozen([...request.cids]);
  const approved=await readApprovedRoster(frozen({...context,cids,expectedRoot:locked.rosterRoot}));
  need(approved?.verified===true&&approved.frozen===true&&approved.root===locked.rosterRoot&&matchesPin(approved,context),
   'unverified-authoritative-roster');
  const roster=rowsOf(approved,cids,'roster');
  const playerIds=[],npcIds=[];
  for(const [cid,r] of roster){
   need(is(r.principalId,CID)&&['player','npc'].includes(r.source)&&typeof r.alive==='boolean'
    &&typeof r.registered==='boolean'&&is(r.homeUnitId,ID)&&n(r.bornWorldMs,-62135596800000,context.frozenWorldMs)
    &&Array.isArray(r.voteTiers)&&Array.isArray(r.candidateTiers)
    &&[r.voteTiers,r.candidateTiers].every(a=>a.length<=4&&a.every(x=>TIERS.includes(x))&&new Set(a).size===a.length)
    &&r.candidateTiers.every(t=>r.voteTiers.includes(t)),'malformed-frozen-identity');
   if(r.source==='player'){
    need(!is(cid,NPC)&&!is(r.principalId,NPC)&&cid!==r.principalId,'player-identity-namespace-collision');
    playerIds.push(cid);
   }else{
    need(is(cid,NPC)&&r.principalId===cid&&['interactive','life','political','background'].includes(r.npcTier),'npc-identity-namespace-collision');
    npcIds.push(cid);
   }
  }
  const [players,npcs]=await Promise.all([
   playerIds.length?readPlayerIdentities(frozen({...context,cids:frozen(playerIds),expectedRoot:locked.playerIdentityRoot})):null,
   npcIds.length?readNpcIdentities(frozen({...context,cids:frozen(npcIds),expectedRoot:locked.npcIdentityRoot})):null
  ]);
  const verified=(e,ids,root,type)=>{
   if(!ids.length)return new Map();
   need(e?.verified===true&&e.root===root&&matchesPin(e,context),'unverified-'+type+'-identity-version');
   const result=rowsOf(e,ids,type);
   need(result.size===ids.length,'missing-'+type+'-identity');
   return result;
  };
  const p=verified(players,playerIds,locked.playerIdentityRoot,'player');
  const q=verified(npcs,npcIds,locked.npcIdentityRoot,'npc');
  const uids=new Set(), out=[];
  for(const cid of cids){
   const r=roster.get(cid);if(!r)continue;
   if(r.source==='player'){
    const a=p.get(cid);
    need(a?.source==='player'&&a.uid===r.principalId&&a.activeAtFreeze===true&&!uids.has(a.uid),'unreconciled-player-account-character');
    uids.add(a.uid);
   }else{
    const a=q.get(cid);
    need(a?.source==='npc'&&a.npcTier===r.npcTier&&a.activeAtFreeze===true,'unreconciled-political-npc-identity');
   }
   out.push(frozen({cid,principalId:r.principalId,source:r.source,...(r.source==='npc'?{npcTier:r.npcTier}:{}),
    alive:r.alive,registered:r.registered,bornWorldMs:r.bornWorldMs,homeUnitId:r.homeUnitId,
    voteTiers:frozen([...r.voteTiers]),candidateTiers:frozen([...r.candidateTiers])}));
  }
  return frozen({...context,rows:frozen(out)});
 };
}
