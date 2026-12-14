/* Private deployed runtime. Pages may only use each default restricted
   challenge handler; only the scheduler binds the named C38Counter RPC. */
import {WorkerEntrypoint} from 'cloudflare:workers';
import {bindPrivateC38Counter} from './official-custody-count.mjs';
import {custodyOwnerPinsV2} from './official-custody-v2.mjs';
import {localC38Runtime,createLocalClosedC38Lane} from './official-c38-local-lane.mjs';
import {hash,need,raw,scopes,service,validName} from './official-custody-wire.mjs';
import {newCanonicalPublicationClock} from './publication-gate.mjs';
import {createNpcV2PresetAuthority} from './npc-v2-snapshot-authority.mjs';
import {newC38EligibilityFreezeReader} from './c38-eligibility-freeze.mjs';
import {newPinnedNpcProfileSource} from './npc-v2-frozen-profile-source.mjs';
import {newPinnedNpcMemoryReader} from './npc-v2-memory-reader.mjs';
import catalog from './verified-c38-origin-catalog.mjs';
export {default} from './official-custody-worker.mjs';
const F=Object.freeze;
function json(text,max=16000){
 need(typeof text==='string'&&text.length>=2&&text.length<=max,'private-pins');
 return JSON.parse(text);
}
async function key(hex,algorithm,usage){
 need(hash(hex)&&!/^0{64}$/.test(hex),'private-seed-key');
 const bytes=raw(hex);
 try{return await crypto.subtle.importKey('raw',bytes,algorithm,false,usage);}
 finally{bytes.fill(0);}
}
export async function resolvePrivateC38Count(env){
 const scope=env.SCOPE,db=env.XILE_ELECTION_DB,world=env.XILE_WORLD_DB;
 need(scopes.includes(scope)&&db&&world&&db!==world&&!env.XILE_DB&&!env.OWNER_APPROVAL_ED25519_PKCS8&&
  hash(env.BUILD_DIGEST)&&hash(env.TRUST_ROOT)&&validName(env.XILE_OWNER_UID),'private-role-config');
 const publicPins=json(env.XILE_C38_CUSTODY_PINS);
 need(publicPins?.owner?.officialId===env.XILE_OWNER_UID&&publicPins.signers?.length===3&&
  publicPins.signers.every(s=>s.custodianId===service(s.scope)),'wrong-role-custodian');
 const base={publicPins,buildDigest:env.BUILD_DIGEST};
 if(scope==='player'){
  need(!env.XILE_C38_COUNT_SOURCE&&!env.XILE_C38_ROLL_EVIDENCE&&!env.XILE_C38_ENTROPY_AES_HEX&&!env.XILE_C38_BALLOT_AES_HEX,'player-role-separation');
  return F({...base,playerRollKey:await key(env.XILE_PLAYER_ROLL_HMAC_HEX,{name:'HMAC',hash:'SHA-256'},['sign'])});
 }
 need(!env.XILE_PLAYER_ROLL_HMAC_HEX,'private-player-key-separation');
 if(scope==='certifier'){
  need(!env.XILE_C38_COUNT_SOURCE&&!env.XILE_C38_ROLL_EVIDENCE&&!env.XILE_C38_ENTROPY_AES_HEX&&!env.XILE_C38_BALLOT_AES_HEX,'certifier-role-separation');
  return F(base);
 }
 const a=env.XILE_C38_COUNT_SOURCE,roll=env.XILE_C38_ROLL_EVIDENCE;
 need(typeof roll?.readPrivatePackage==='function'&&['readProfileManifest','readProfileDirectory','readProfilePage','readMemoryAuthority']
  .every(k=>typeof a?.[k]==='function')&&
  hash(env.XILE_C38_MEMORY_PUBLIC_KEY)&&validName(env.XILE_C38_MEMORY_KEY_ID)&&validName(env.XILE_C38_BALLOT_KEY_ID)&&
  env.XILE_C38_ENTROPY_AES_HEX!==env.XILE_C38_BALLOT_AES_HEX,'npc-private-inputs');
 const approvers=json(env.XILE_C38_SNAPSHOT_PINS);
 need(Array.isArray(approvers)&&approvers.length===2,'independent-technical-signers');
 const publicKeys=[...publicPins.signers.map(s=>s.publicKey),publicPins.owner.publicKey,
  ...approvers.map(s=>s.publicKey),env.XILE_C38_MEMORY_PUBLIC_KEY];
 need(publicKeys.every(hash)&&new Set(publicKeys).size===publicKeys.length,'key-collision');
 const readClock=newCanonicalPublicationClock(world);
 const readApprovedPreset=createNpcV2PresetAuthority({db,approvers,readClock,readUtcNow:Date.now});
 const eligibility=newC38EligibilityFreezeReader({db:world,source:catalog,readClock});
 const readVerifiedShard=newPinnedNpcProfileSource({
  readManifestText:q=>a.readProfileManifest(q),
  readDirectoryText:q=>a.readProfileDirectory(q),
  readPageText:q=>a.readProfilePage(q),
  requireSourceContext:true
 });
 const readVerifiedMemory=newPinnedNpcMemoryReader({requireWorldClockRevision:true,async readAuthorityBundle(q){
  const b=await a.readMemoryAuthority(q);
  need(b?.publicKey===env.XILE_C38_MEMORY_PUBLIC_KEY&&b.pin?.keyId===env.XILE_C38_MEMORY_KEY_ID
   &&b.pin.root===q.root,'untrusted-frozen-memory');
  return {manifest:b.manifest,signature:b.signature,publicKey:b.publicKey,pin:b.pin};
 }});
 const [entropyKey,ballotKey]=await Promise.all([
  key(env.XILE_C38_ENTROPY_AES_HEX,{name:'AES-GCM'},['encrypt','decrypt']),
  key(env.XILE_C38_BALLOT_AES_HEX,{name:'AES-GCM'},['encrypt','decrypt'])
 ]);
 return F({...base,npc:F({readApprovedPreset,eligibility,readPrivatePackage:m=>roll.readPrivatePackage(m),
  entropyKey,ballotKey,ballotKeyId:env.XILE_C38_BALLOT_KEY_ID,readVerifiedShard,readVerifiedMemory})});
}
const Role=bindPrivateC38Counter(WorkerEntrypoint,resolvePrivateC38Count);
export class C38Counter extends Role {
 // Private scheduler/operator check only: no contest, vote, replay or export.
 async readiness(){
  try{
   const env=this.env;
   need(env?.ENVIRONMENT==='production'&&env.XILE_C38_COUNTER==='enabled','role-closed');
   const state=await resolvePrivateC38Count(env);
   const p=state.publicPins.signers.find(r=>r.scope===env.SCOPE);
   const pins=await custodyOwnerPinsV2(state.publicPins,env.XILE_OWNER_UID);
   need(localC38Runtime(env)&&env.TRUST_ROOT===pins.trustRoot&&env.KEY_ID===p.keyId&&
    env.NOT_BEFORE===p.notBefore&&env.NOT_AFTER===p.notAfter&&
    Date.now()>=p.notBefore&&Date.now()<p.notAfter,'registered-role-pin');
   if(env.SCOPE==='political-npc')await createLocalClosedC38Lane(env);
   const q=await env.XILE_ELECTION_DB.prepare("SELECT key_id FROM xile_ref_signer WHERE key_id=? AND public_key=? AND signer_scope=? AND algorithm='Ed25519' AND NOT EXISTS(SELECT 1 FROM xile_ref_signer_revocation r WHERE r.key_id=xile_ref_signer.key_id)")
    .bind(p.keyId,p.publicKey,env.SCOPE).first();
   need(q?.key_id===p.keyId&&/^302e020100300506032b657004220420[a-f0-9]{64}$/.test(env.CUSTODY_ED25519_PKCS8??''),'role-not-enrolled');
   const secret=raw(env.CUSTODY_ED25519_PKCS8);let privateKey;
   try{privateKey=await crypto.subtle.importKey('pkcs8',secret,'Ed25519',false,['sign']);}finally{secret.fill(0);}
   const sample=new TextEncoder().encode('xile-c38-private-runtime-readiness/1');
   const pub=await crypto.subtle.importKey('raw',raw(p.publicKey),'Ed25519',false,['verify']);
   need(await crypto.subtle.verify('Ed25519',pub,await crypto.subtle.sign('Ed25519',privateKey,sample),sample),'role-key-mismatch');
   return F({ready:true,scope:env.SCOPE});
  }catch{return F({ready:false});}
 }
}
