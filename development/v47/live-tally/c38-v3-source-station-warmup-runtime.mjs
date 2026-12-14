import {newC38EligibilityFreezeReader} from './c38-eligibility-freeze.mjs';
import {createV3SourceStationWarmup} from './c38-v3-source-station-warmup.mjs';
import {createSourceStationSealStore} from './c38-v3-source-station-seal-store.mjs';
import {createActiveSourceStationSignerPolicy} from './c38-v3-source-station-active-signer.mjs';
import {stationWarmupJobFor,validateSourceStationWarmupScope} from './c38-v3-source-station-workflow.mjs';

const PK=/^302e020100300506032b657004220420[0-9a-f]{64}$/,H=/^[a-f0-9]{64}$/;
const F=Object.freeze,need=(x,s)=>{if(!x)throw Error('source-station-warmup-worker:'+s);};
const noClock=async()=>{throw Error('station source warmup uses an existing signed fence only');};
const cn=(v)=>typeof v==='string'&&H.test(v);

export function createSourceStationWarmupRuntime(env,{source,now=Date.now}={}){
 const db=env.XILE_ELECTION_DB,world=env.XILE_WORLD_DB,roll=env.XILE_C38_ROLL_EVIDENCE,roles=env.XILE_C38_V3_SOURCE_ROLE_READ;
 need(env.ENVIRONMENT==='production'&&env.XILE_C38_V3_SOURCE_WARMUP==='isolated-source-station-warmup/2'&&
   db!==world&&typeof db?.prepare==='function'&&typeof world?.prepare==='function'&&!env.XILE_DB&&!env.C38_CROSSWALK_PRIVATE_KEY&&
   !env.XILE_C38_ENTROPY_VAULT_HEX&&!env.XILE_OWNER_APPROVAL_ED25519_PKCS8&&!env.XILE_C38_UNIQUENESS_ED25519_PKCS8&&!env.CUSTODY_ED25519_PKCS8&&
   typeof roll?.readPrivatePackage==='function'&&typeof roll?.readUniquenessCertificate==='function'&&typeof roles?.readCurrentStationSigner==='function'&&
   cn(env.XILE_C38_UNIQUENESS_PUB)&&typeof env.XILE_C38_V3_SOURCE_STATION_ED25519_PKCS8==='string'&&PK.test(env.XILE_C38_V3_SOURCE_STATION_ED25519_PKCS8),
   'isolated-production-bindings');
 const s=env.XILE_C38_V3_SOURCE_WARMUP_PINS;
 need(typeof s==='string'&&s.length<=2048,'private-pins');
 const allowed=validateSourceStationWarmupScope(JSON.parse(s));
 const policy=createActiveSourceStationSignerPolicy({readCurrentStationSigner:()=>roles.readCurrentStationSigner(),now});
 const eligibility=newC38EligibilityFreezeReader({db:world,source,readClock:noClock});
 let signingKey;
 async function ownKey(){
  if(!signingKey)signingKey=(async()=>{
   const bytes=Uint8Array.from(env.XILE_C38_V3_SOURCE_STATION_ED25519_PKCS8.match(/../g),v=>parseInt(v,16));
   try{return await crypto.subtle.importKey('pkcs8',bytes,'Ed25519',false,['sign']);}
   finally{bytes.fill(0);}
  })();
  return signingKey;
 }
 return async function readRuntime(expected,sourceManifest=expected?.sourceManifest){
  need(cn(sourceManifest)&&allowed.sourceManifests.includes(sourceManifest),'source-not-deployment-approved');
  const current=await policy.current();
  need(current?.signerScope?.keyId===allowed.keyId&&current.signerScope.evidenceVersion===allowed.evidenceVersion,
   'source-warmup-role-inactive-or-rotated');
  const {signerScope,publicKey,notAfterUtcMs}=current;
  const job=await stationWarmupJobFor({sourceManifest,signerScope,stationPublicKey:publicKey});
  need(!expected||Object.keys(job).every(k=>job[k]===expected[k]),'resumed-source-or-signer-changed');
  const warm=createV3SourceStationWarmup({readPrivatePackage:id=>roll.readPrivatePackage(id),
   readUniquenessCertificate:(id,manifest)=>roll.readUniquenessCertificate(id,manifest),
   eligibility,store:createSourceStationSealStore({db,signerScope}),sourceAuditPublicKey:env.XILE_C38_UNIQUENESS_PUB,
   stationSealPublicKey:publicKey,stationSealSigningKey:await ownKey(),signerScope,signerNotAfterUtcMs:notAfterUtcMs,
   isStationSealKeyActive:policy.isStationSealKeyActive,now});
  return F({job,warm});
 };
}
