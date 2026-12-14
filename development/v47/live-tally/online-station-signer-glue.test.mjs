import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const roleSource=readFileSync(new URL('./official-c38-crosswalk-signers-worker.mjs',import.meta.url),'utf8')
 .replace(/^import (?!(?:\{createV3OnlineStationRoleSigner\})).*\n/gm,'')
 .replace("'./online-first-npc-patch/v3-online-station-attestation.mjs'",JSON.stringify(new URL('./online-first-npc-patch/v3-online-station-attestation.mjs',import.meta.url).href));
const {C38V3CrosswalkSigner}=await import('data:text/javascript;base64,'+Buffer.from('class WorkerEntrypoint{constructor(env){this.env=env}};\n'+roleSource).toString('base64'));
import {verifyV3OnlineStationProof} from './online-first-npc-patch/v3-online-station-attestation.mjs';
import {createHash} from 'node:crypto';
const hex=b=>Buffer.from(b).toString('hex');
const keys=await Promise.all([crypto.subtle.generateKey('Ed25519',true,['sign','verify']),crypto.subtle.generateKey('Ed25519',true,['sign','verify'])]);
const id='c38-ref-185be579-7b19-4d07-a011-5fa26d748742',now=Date.now(),h='e'.repeat(64),k='f'.repeat(64),roles=['directory','roll-witness'];
const pins=await Promise.all(keys.map(async (x,i)=>({role:roles[i],keyId:'role-key-'+i,custodianId:'independent-'+i,publicKey:hex(await crypto.subtle.exportKey('raw',x.publicKey)),notBeforeUtcMs:now-100000,notAfterUtcMs:now+100000,revokedAtUtcMs:null})));
const pin={id,phase:'npc-background',processingOnly:true,verified:true,published:true,publicationSealVerified:true,revoked:false,nowUtcMs:now,publishedAtUtcMs:now-50000,opensAtUtcMs:now-49000,closesAtUtcMs:now-22000,processingExpiresAtUtcMs:now+70000,frozenWorldMs:now-90000,clockRevision:1,playerRegistered:1,npcRegistered:19176433,partCount:500,activeKeyIds:pins.map(x=>x.keyId)};
for(const x of ['registry','commitment','planDigest','npcManifest','authorityPin','snapshotRoot','playerRollRoot','directoryRoot','crosswalkRoot','publicationSealRoot','onlineReleaseIssueDigest','onlineReleasePlanDigest'])pin[x]=h;
const payload='{"fixture":true}',planRoot=createHash('sha256').update(payload).digest('hex');
const cand=kind=>({verified:true,id,kind,release:pin,...(kind!=='crosswalk'?{planRoot}:{}),...(kind==='partitions'?{partitionRoot:k}:{}),...(kind==='station-plan'?{payload}:{})});
const envs=await Promise.all(pins.map(async (p,i)=>({ENVIRONMENT:'production',C38_CROSSWALK_ROLE:p.role,C38_CROSSWALK_KEY_ID:p.keyId,C38_CROSSWALK_PRIVATE_KEY:hex(await crypto.subtle.exportKey('pkcs8',keys[i].privateKey)),XILE_C38_STATION_PINS:JSON.stringify(pins),XILE_C38_V3_STATION_ROLE_SCOPE:JSON.stringify(pins),XILE_C38_V3_ONLINE_STATION_SIGNING:'1',V3_ATTEST_AUTHORITY:{readOnlinePin:async target=>{assert.equal(target,id);return pin;}},V3_INDEX_AUTHORITY:{readOnlineCandidate:async (kind,target)=>{assert.equal(target,id);return cand(kind);}}})));
await assert.rejects(()=>new C38V3CrosswalkSigner({...envs[0],XILE_C38_V3_ONLINE_STATION_SIGNING:'0'}).attestOnline('crosswalk',id),/private online station signing scope/);
for(const kind of ['crosswalk','station-plan','partitions']){
 const proofs=await Promise.all(envs.map(e=>new C38V3CrosswalkSigner(e).attestOnline(kind,id)));
 const p=await verifyV3OnlineStationProof({kind,pin,candidate:cand(kind),proofs,roleKeys:pins});
 assert.equal(p.binding.release.publicationSealRoot,h);
 assert.ok(proofs.every(x=>x.signedAtUtcMs===now&&x.signedAtUtcMs>pin.closesAtUtcMs));
}
console.log('real independent signer glue: three exact purposes with post-close primary clock, disabled flag denied');
