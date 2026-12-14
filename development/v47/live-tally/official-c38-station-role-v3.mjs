// V3 role-only signer core. The existing independently held custody secret,
// if explicitly re-authorized, stays inside its original private Worker.
import {MAP_VERSION_V3} from './official-national-station-v3.mjs';
import {LIVE_ROLL_V3,STATION_INDEX_V3,readV3Phase,stationV3AttestationBytes} from './official-national-station-authority-v3.mjs';
import {stationV3IndexApprovalBytes,stationV3IndexCandidate} from './official-station-evidence-store-v3.mjs';

const ID=/^c38-ref-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const H=/^[a-f0-9]{64}$/,PK=/^302e020100300506032b657004220420[a-f0-9]{64}$/;
const roles=['directory','roll-witness'],F=Object.freeze;
export const PRIVATE_V3_MODE='verified-owner-v3-live-release-only/1';
const need=(x,s)=>{if(!x)throw Error('c38-v3-role-worker:'+s);};
const is=(s,r)=>typeof s==='string'&&r.test(s);
const bytes=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16));
const hex=a=>Array.from(new Uint8Array(a),x=>x.toString(16).padStart(2,'0')).join('');
const equal=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
const fields=['id','registry','commitment','planDigest','npcManifest','authorityPin','snapshotRoot','playerRollRoot',
 'frozenWorldMs','clockRevision','opensAtUtcMs','closesAtUtcMs','npcRegistered','playerRegistered','partCount','directoryRoot','crosswalkRoot'];

export function createC38V3RoleSigner({env,roleScope,readBoundRelease,authority,readIndependentlyVerifiedIndexCandidate}={}){
 const role=env?.C38_CROSSWALK_ROLE,keyId=env?.C38_CROSSWALK_KEY_ID;
 const receiver=roleScope?.pins?.find(x=>x.role===role&&x.keyId===keyId);
 need(env?.ENVIRONMENT==='production'&&env.XILE_C38_STATION_CONTROL==='verified-owner-release-only/1'&&
   env.XILE_C38_V3_STATION_CONTROL===PRIVATE_V3_MODE&&roles.includes(role)&&receiver&&is(receiver.publicKey,H)&&
   is(roleScope.roleScopeDigest,H)&&typeof readBoundRelease==='function'&&typeof authority?.prepare==='function'&&
   typeof readIndependentlyVerifiedIndexCandidate==='function'&&!env.XILE_DB&&!env.OWNER_APPROVAL_ED25519_PKCS8&&
   !env.CUSTODY_ED25519_PKCS8,'dedicated-v3-role-scope-required');
 const verifier=crypto.subtle.importKey('raw',bytes(receiver.publicKey),'Ed25519',false,['verify']);verifier.catch(()=>{});
 let custody;
 const getKey=async()=>{
  if(!custody){
   need(is(env.C38_CROSSWALK_PRIVATE_KEY,PK),'existing-role-custody-unavailable');
   const copy=bytes(env.C38_CROSSWALK_PRIVATE_KEY);
   try{custody=crypto.subtle.importKey('pkcs8',copy,'Ed25519',false,['sign']);return await custody;}
   finally{copy.fill(0);}
  }
  return custody;
 };
 async function fresh(id,pin){
  const x=await readV3Phase(readBoundRelease,id,'prepare');
  need(equal(x,pin,fields)&&x.activeKeyIds.includes(keyId),'role-grant-raced-or-revoked');return x;
 }
 async function attestation(kind,id){
  need(is(id,ID)&&(kind==='crosswalk'||kind==='partitions'||kind==='station-plan'),'one-exact-new-contest-only');
  const p=await readV3Phase(readBoundRelease,id,'prepare');
  need(p.activeKeyIds.includes(keyId),'role-not-in-owner-mode-scope');
  let payload;
  const build=async()=>{
   if(kind==='station-plan'){
    const c=await readIndependentlyVerifiedIndexCandidate(id,p); // separate local/role service recomputes the basis
    need(c?.verified===true&&c.rollKind===LIVE_ROLL_V3&&c.format===STATION_INDEX_V3&&c.id===id&&
      equal(c,p,['planDigest','npcManifest','crosswalkRoot','directoryRoot'])&&typeof c.payload==='string'&&is(c.planRoot,H),
      'unverified-independent-index');
    const q=await stationV3IndexCandidate(p,JSON.parse(c.payload));
    need(q.planRoot===c.planRoot&&q.payload===c.payload,'changed-index-candidate');
    return q;
   }
   const a=await authority.prepare(kind,id);
   need(a?.mappingVersion===MAP_VERSION_V3&&a.rollKind===LIVE_ROLL_V3&&a.kind===kind&&equal(a,p,fields),'wrong-signing-context');
   return a;
  };
  payload=await build();
  const r=await fresh(id,p),signedAtUtcMs=r.nowUtcMs;
  need(signedAtUtcMs>=receiver.notBeforeUtcMs&&signedAtUtcMs<receiver.notAfterUtcMs&&
    (receiver.revokedAtUtcMs===null||signedAtUtcMs<receiver.revokedAtUtcMs),'role-expired');
  const keyArgs={role,keyId,signedAtUtcMs};
  const message=kind==='station-plan'?stationV3IndexApprovalBytes({...keyArgs,pin:p,planRoot:payload.planRoot}):
    await stationV3AttestationBytes({...keyArgs,kind,approval:payload});
  // Private bytes are imported only after the server-selected grant and exact
  // V3 wire have been validated. No generic sign-bytes or key export method.
  const signature=hex(await crypto.subtle.sign('Ed25519',await getKey(),message));
  need(await crypto.subtle.verify('Ed25519',await verifier,bytes(signature),message)&&
    JSON.stringify(await build())===JSON.stringify(payload),'unverified-or-raced-role-signature');
  await fresh(id,p);
  return F({...keyArgs,signature});
 }
 function only(args){need(args.length===1,'one-exact-new-contest-only');return args[0];}
 return F({
  attestCrosswalk(...args){return attestation('crosswalk',only(args));},
  attestStationPlan(...args){return attestation('station-plan',only(args));},
  attestPartitions(...args){return attestation('partitions',only(args));},
 });
}
