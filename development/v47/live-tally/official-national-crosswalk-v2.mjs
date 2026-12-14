// Private, read-only control-plane adapter for NEW nationwide referendums.
// No keys are generated here. Inputs must be trusted server bindings: pinned
// verifier keys, independent approval/revocation state, and detached proofs.
// Neither a request body nor the partition/file store is a source of authority.
import {approvedSubdivisionDirectory,MAP_VERSION,ONLINE} from './official-national-station-v2.mjs';
const SCOPE='nationwide-referendum-only', FORMAT='xile-frozen-c38-station-partitions/2';
const DOMAIN='xile-official-national-crosswalk/2',F=Object.freeze;
const roles=F(['directory','roll-witness']);
const enc=new TextEncoder();
const key=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(x);
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const validId=x=>typeof x==='string'&&/^c38-ref-[A-Za-z0-9_-]{1,54}$/.test(x);
const bytes=x=>Uint8Array.from(x.match(/../g),b=>parseInt(b,16));
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const need=(x,c)=>{if(!x)throw Error('national-crosswalk-v2:'+c);};
const cf=F(['id','registry','commitment','npcManifest','frozenWorldMs','snapshotRoot','authorityPin']);
const pf=F(['id','registry','commitment','planRoot','npcManifest','playerRollRoot','authorityPin']);
const select=(x,list)=>F(Object.fromEntries(list.map(k=>[k,x?.[k]])));
const matches=(a,b,fields)=>fields.every(k=>a[k]===b[k]);
const slots=approvedSubdivisionDirectory(SCOPE,MAP_VERSION);
const stationIds=F(slots.filter(x=>x.id!==ONLINE).map(x=>x.id));
need(stationIds.length===1024&&new Set(stationIds).size===1024&&slots.length===1025&&
 slots.at(-1).id===ONLINE&&stationIds.every((s,i)=>s==='c38-station-'+String(1+(i>>3)).padStart(3,'0')+'-'+(1+(i&7))),'directory');
function context(x){
 const c=select(x,cf);
 need(validId(c.id)&&[c.registry,c.commitment,c.npcManifest,c.snapshotRoot,c.authorityPin].every(hash)&&
   Number.isSafeInteger(c.frozenWorldMs)&&c.frozenWorldMs>=1767225600000&&c.frozenWorldMs<=253402271999999,'context');
 return c;
}
export async function nationalCrosswalkRootsV2(input){
 const c=context(input);
 const directoryRoot=await sha([MAP_VERSION,SCOPE,ONLINE,stationIds]);
 const crosswalkRoot=await sha([FORMAT,'crosswalk',c,MAP_VERSION,directoryRoot]);
 return F({directoryRoot,crosswalkRoot});
}
// Separate signature domains prevent an assignment approval from authorizing
// the later matrix, which binds a frozen plan and its roster independently of votes.
export async function nationalCrosswalkMessageV2({kind,role,keyId,approval}={}){
 const a=F({...approval}),c=context(a);
 need(['crosswalk','partitions'].includes(kind)&&roles.includes(role)&&key(keyId),'domain');
 need(a.scope===SCOPE&&a.mappingVersion===MAP_VERSION&&a.kind==='referendum'&&a.environment==='production'&&
   a.preview===false&&a.onlineStationId===ONLINE&&a.directoryRevision===MAP_VERSION&&
   [a.playerRollRoot,a.planDigest].every(hash)&&Number.isSafeInteger(a.clockRevision)&&a.clockRevision>0,'approval');
 const {directoryRoot,crosswalkRoot}=await nationalCrosswalkRootsV2(c);
 need(a.directoryRoot===directoryRoot&&a.crosswalkRoot===crosswalkRoot,'root');
 if(kind==='partitions')need(hash(a.planRoot)&&hash(a.partitionRoot),'matrix');
 return enc.encode(JSON.stringify([DOMAIN,kind,role,keyId,SCOPE,MAP_VERSION,ONLINE,'production','referendum',
   c,a.playerRollRoot,a.planDigest,a.clockRevision,directoryRoot,crosswalkRoot,
   ...(kind==='partitions'?[a.planRoot,a.partitionRoot]:[])]));
}
// readCurrentApproval({id,kind}) must query the current authorized control
// plane, not a cache of signatures. Return null on cancellation, unverified
// source, or missing journal. activeKeyIds is the currently unrevoked key set.
// readDetachedProofs({id,kind}) returns exactly two {role,keyId,signature}
// items. A key cannot be used for both roles. All bytes use lower-case hex.
export function createOfficialNationalCrosswalkV2({pins,readCurrentApproval,readDetachedProofs}={}){
 need(Array.isArray(pins)&&pins.length>=2&&pins.length<=30&&
    typeof readCurrentApproval==='function'&&typeof readDetachedProofs==='function','configuration');
 const keys=new Map(),seen=new Set();
 for(const x of pins){
  need(key(x?.keyId)&&roles.includes(x.role)&&hash(x.publicKey)&&!keys.has(x.keyId)&&!seen.has(x.publicKey),'key-pin');
  const imported=crypto.subtle.importKey('raw',bytes(x.publicKey),'Ed25519',false,['verify']);
  imported.catch(()=>{});seen.add(x.publicKey);keys.set(x.keyId,{role:x.role,imported});
 }
 need(new Set([...keys.values()].map(x=>x.role)).size===2,'missing-role');
 const verified=async(kind,input)=>{
  const fields=kind==='crosswalk'?cf:pf;
  const bound=select(input,fields);
  need(validId(bound.id)&&fields.every(k=>k==='id'||k==='frozenWorldMs'||hash(bound[k])),'input');
  const q=F({id:bound.id,kind});
  const proofs=await readDetachedProofs(q);
  need(Array.isArray(proofs)&&proofs.length===2,'proofs');
  const sigs=proofs.map(x=>select(x,['keyId','role','signature']));
  need(roles.every(role=>sigs.some(s=>s.role===role)),'roles');
  const current=async()=>{
   const a=F({...await readCurrentApproval(q)});
   need(a.verified===true&&a.revoked===false&&a.id===bound.id&&matches(a,bound,fields)&&
     Array.isArray(a.activeKeyIds)&&a.activeKeyIds.length<=30&&sigs.every(s=>a.activeKeyIds.includes(s.keyId)),'approval-unavailable');
   return a;
  };
  const a=await current();
  await Promise.all(sigs.map(async s=>{
   const pin=keys.get(s.keyId);
   need(pin&&pin.role===s.role&&typeof s.signature==='string'&&/^[0-9a-f]{128}$/.test(s.signature),'signer');
   const data=await nationalCrosswalkMessageV2({...s,kind,approval:a});
   need(await crypto.subtle.verify('Ed25519',await pin.imported,bytes(s.signature),data),'signature');
  }));
  // Re-read policy after async verification; a rotation or cancellation fails closed.
  const latest=await current();
  need(matches(latest,a,[...cf,'scope','mappingVersion','kind','environment','preview','onlineStationId',
   'directoryRevision','playerRollRoot','planDigest','clockRevision','directoryRoot','crosswalkRoot',
   ...(kind==='partitions'?['partitionRoot','planRoot']:[])]),'approval-changed');
  return F({...bound,verified:true,mappingVersion:MAP_VERSION,directoryRoot:a.directoryRoot,crosswalkRoot:a.crosswalkRoot,
   ...(kind==='crosswalk'?{scope:SCOPE,stationIds}:{partitionRoot:a.partitionRoot})});
 };
 return F({readApprovedCrosswalk:c=>verified('crosswalk',c),readApprovedPartitionPin:c=>verified('partitions',c)});
}
