import assert from 'node:assert/strict';
import { createV3OnlineStationAttestationAuthority,createV3OnlineStationRoleSigner,
 ONLINE_STATION_FORMAT,verifyV3OnlineStationProof } from './v3-online-station-attestation.mjs';
const H=c=>c.repeat(64),hex=b=>Buffer.from(b).toString('hex');
const id='c38-ref-00000000-0000-4000-8000-000000000003',other='c38-ref-00000000-0000-4000-8000-000000000004';
const kinds=['crosswalk','station-plan','partitions'];
const payload='{"stations":[["site-a",1],["site-b",2]]}';
const planRoot=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(payload)));
let p={id,phase:'npc-background',processingOnly:true,published:true,verified:true,publicationSealVerified:true,revoked:false,
 registry:H('1'),commitment:H('2'),planDigest:H('3'),onlineReleasePlanDigest:H('3'),npcManifest:H('4'),authorityPin:H('5'),
 snapshotRoot:H('6'),playerRollRoot:H('7'),frozenWorldMs:1,clockRevision:1,opensAtUtcMs:10000,closesAtUtcMs:14000,
 npcRegistered:19176433,playerRegistered:3,partCount:500,directoryRoot:H('8'),crosswalkRoot:H('9'),publicationSealRoot:H('a'),
 publishedAtUtcMs:9000,onlineReleaseIssueDigest:H('b'),nowUtcMs:11000,processingExpiresAtUtcMs:18000,
 activeKeyIds:['directory-v1','roll-v1']};
let release=()=>({...p}), malformed={};
const readPrimaryPin=async x=>x===id?{...p}:null;
const readCandidate=async (kind,x)=>({verified:true,id:x,kind,release:release(),...(kind!=='crosswalk'?{planRoot}:{}),
 ...(kind==='station-plan'?{payload}:{}),...(kind==='partitions'?{partitionRoot:H('c')}:{}),...malformed});
const rawRoles=await Promise.all(p.activeKeyIds.map(async (keyId,i)=>{
 const pair=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
 return {keyId,role:['directory','roll-witness'][i],custodianId:'custodian-'+i,notBeforeUtcMs:8000,notAfterUtcMs:25000,revokedAtUtcMs:null,
  publicKey:hex(await crypto.subtle.exportKey('raw',pair.publicKey)),pair};
}));
const roleKeys=rawRoles.map(({pair,...x})=>x);
const sign=async (r,b)=>hex(await crypto.subtle.sign('Ed25519',r.pair.privateKey,b));
const bind=(r,over={})=>({enabled:true,role:r.role,keyId:r.keyId,roleKeys,readPrimaryPin,readIndependentCandidate:readCandidate,signBytes:b=>sign(r,b),...over});
const signers=rawRoles.map(r=>createV3OnlineStationRoleSigner(bind(r)));
const saved=new Map();
const authority=createV3OnlineStationAttestationAuthority({roleKeys,readPrimaryPin,readCandidate,
 readRecord:async (i,k)=>saved.get(i+k),writeRecord:async ({id:i,kind:k},v)=>saved.set(i+k,v)});
const checks=arr=>Promise.all(arr.map(f=>f()));
assert.throws(()=>createV3OnlineStationRoleSigner(bind(rawRoles[0],{enabled:false})),/explicit-online/);
assert.throws(()=>createV3OnlineStationRoleSigner(bind(rawRoles[0],{roleKeys:[roleKeys[0],{...roleKeys[1],custodianId:roleKeys[0].custodianId}]})),/independent-role/);
await assert.rejects(signers[0]('crosswalk',other),/native-release-marker/);
const proof={};
for (const kind of kinds) {
 const c=await authority.prepare(kind,id);
 assert.equal(c.format,ONLINE_STATION_FORMAT);
 assert.equal(c.release.publicationSealRoot,p.publicationSealRoot);
 proof[kind]=await checks(signers.map(f=>()=>f(kind,id)));
 assert(proof[kind].every(x=>x.signedAtUtcMs===11000),'signed at actual now (not cutoff or opening)');
 assert.equal((await authority.register(kind,id,proof[kind])).planRoot,kind==='crosswalk'?null:planRoot);
}
p={...p,nowUtcMs:15000};
for (const kind of kinds) assert.equal((await authority.read(kind,id)).verified,true);
const postClose=await signers[0]('partitions',id);
assert.equal(postClose.signedAtUtcMs,15000);
const pass=(kind,ps,over={})=>verifyV3OnlineStationProof({kind,pin:p,candidate:readCandidateSync(kind),proofs:ps,roleKeys,...over});
function readCandidateSync(kind){
 return {verified:true,id,kind,release:release(),...(kind!=='crosswalk'?{planRoot}:{}),...(kind==='station-plan'?{payload}:{}),...(kind==='partitions'?{partitionRoot:H('c')}:{}),...malformed};
}
await assert.rejects(pass('partitions',proof.crosswalk),/online-proof-invalid/);
await assert.rejects(pass('station-plan',[proof['station-plan'][0],proof['station-plan'][0]]),/online-role-proof-context/);
await assert.rejects(pass('station-plan',[{...proof['station-plan'][0],signedAtUtcMs:9999},proof['station-plan'][1]]),/online-proof-invalid/);
await assert.rejects(pass('station-plan',[{...proof['station-plan'][0],signedAtUtcMs:15001},proof['station-plan'][1]]),/online-role-proof-context/);
await assert.rejects(pass('station-plan',proof['station-plan'],{roleKeys:[{...roleKeys[0],revokedAtUtcMs:15000},roleKeys[1]]}),/online-role-proof-context/);
await assert.rejects(pass('station-plan',proof['station-plan'],{pin:{...p,phase:'prepared-unopened'}}),/native-release-marker/);
await assert.rejects(pass('station-plan',proof['station-plan'],{pin:{...p,onlineReleasePlanDigest:H('d')}}),/native-release-marker/);
p={...p,publicationSealRoot:H('d')};
await assert.rejects(pass('station-plan',proof['station-plan']),/online-proof-invalid/);
p={...p,publicationSealRoot:H('a'),onlineReleaseIssueDigest:H('d')};
await assert.rejects(pass('partitions',proof.partitions),/online-proof-invalid/);
p={...p,onlineReleaseIssueDigest:H('b'),closesAtUtcMs:14500};
await assert.rejects(pass('partitions',proof.partitions),/online-proof-invalid/);
p={...p,closesAtUtcMs:14000};
malformed={payload:'different plan under same root'};
await assert.rejects(signers[0]('station-plan',id),/payload-root-changed/);
malformed={};
const racer=createV3OnlineStationRoleSigner(bind(rawRoles[0],{signBytes:async b=>{
  p={...p,nowUtcMs:18000}; return sign(rawRoles[0],b);
}}));
await assert.rejects(racer('crosswalk',id),/native-release-marker/);
await assert.rejects(authority.read('crosswalk',id),/native-release-marker/);
console.log('post-release station proof: 3 distinct Ed25519 purposes, actual database-clock signing, close-safe bounded evidence, strict rejection checks passed');
