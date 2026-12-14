import assert from 'node:assert/strict';
import {createV3WallClosure} from './c38-v3-wall-closure.mjs';
import {directoryRootV3,MAP_VERSION_V3} from '../official-national-station-v3.mjs';
const H=c=>c.repeat(64),hex=a=>Buffer.from(a).toString('hex');
const id='c38-ref-00000000-0000-4000-8000-00000000000a';
const k=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
const trust=[{role:'wall-close-certifier',keyId:'wall-key',publicKey:hex(await crypto.subtle.exportKey('raw',k.publicKey)),
 notBeforeUtcMs:900,notAfterUtcMs:2000,revokedAtUtcMs:null}];
const p={id,registry:H('1'),commitment:H('2'),planDigest:H('3'),directoryRoot:await directoryRootV3(),
 crosswalkRoot:H('4'),publicationSealRoot:H('5'),publishedAtUtcMs:1000,opensAtUtcMs:1100,closesAtUtcMs:1200,
 npcManifest:H('6'),verified:true,published:true,revoked:false,mappingVersion:MAP_VERSION_V3,clock:'wall-utc',
 evidenceDomain:'native-derived-v3',onlineReleaseIssueDigest:H('7'),processingExpiresAtUtcMs:1500};
const run=(over={})=>{
 let now=over.now??1300,saved=null,signCalls=0,readCalls=0;
 const svc=createV3WallClosure({trust,readNowUtcMs:async()=>now,readSeal:async()=>saved,
 putSeal:async x=>{saved=x;},readOfficialPublication:async()=>{readCalls++;return {...p,...over.plan,...(readCalls===3?over.finalPlan:{})};},
 readFrozenParticipation:async()=>{if(over.attendanceAt)now=over.attendanceAt;return {id,planDigest:p.planDigest,closesAtUtcMs:p.closesAtUtcMs,
 verified:over.noEvidence!==true,attendanceRoot:H('8'),onlineSealRoot:H('9')};},
 activeSigner:{keyId:'wall-key',async signBytes(b){signCalls++;if(over.afterSign){now=over.afterSign;}return hex(await crypto.subtle.sign('Ed25519',k.privateKey,b));}}});
 return {...svc,read:()=>saved,count:()=>signCalls};
};
const v=run({attendanceAt:1360});
const closed=await v.close(id);
assert(closed.verified);
assert.equal(closed.closedAtUtcMs,1360);
assert.equal(await v.readV3WallClose(id).then(x=>x.closureSealRoot),closed.closureSealRoot);
const pre=run({now:1199});
await assert.rejects(pre.close(id),/cannot seal open/);
assert.equal(pre.count(),0);
const late=run({attendanceAt:1500});
await assert.rejects(late.close(id),/signing authority expired/);
assert.equal(late.count(),0);
const revokedDuringSigning=run({afterSign:1500});
await assert.rejects(revokedDuringSigning.close(id),/expired before persistence/);
assert.equal(revokedDuringSigning.read(),null);
const changed=run({finalPlan:{onlineReleaseIssueDigest:H('a')}});
await assert.rejects(changed.close(id),/changed or authorization expired/);
assert.equal(changed.read(),null);
const pending=run({noEvidence:true});
await assert.rejects(pending.close(id),/participation not ready/);
assert.equal(pending.count(),0);
const scheduled=run({plan:{evidenceDomain:undefined,processingExpiresAtUtcMs:undefined}});
assert.equal((await scheduled.close(id)).closedAtUtcMs,1300);
console.log('independent wall role signs actual primary UTC after completed attendance only; expiry and signature races leave no receipt; legacy wall verification preserved');
