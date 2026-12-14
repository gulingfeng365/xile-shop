
import assert from 'node:assert/strict';import test from 'node:test';
import {directoryRootV3,MAP_VERSION_V3} from './official-national-station-v3.mjs';
import {createV3WallClosure} from './c38-v3-wall-closure.mjs';
test('independent wall closure rejects early, replay drift and mutation',async()=>{
 const keys=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']), h=x=>Buffer.from(x).toString('hex');
 const id='c38-ref-00000000-0000-0000-0000-000000000001',t=1767225600000,H='a'.repeat(64);
 let at=t+100000,record,p={id,verified:true,revoked:false,published:true,clock:'wall-utc',mappingVersion:MAP_VERSION_V3,
  registry:H,commitment:H,planDigest:H,directoryRoot:await directoryRootV3(),crosswalkRoot:H,publicationSealRoot:H,
  publishedAtUtcMs:t,opensAtUtcMs:t+5000,closesAtUtcMs:t+120000};
 const x=createV3WallClosure({readOfficialPublication:async()=>p,readNowUtcMs:async()=>at,readSeal:async()=>record,putSeal:async r=>record=r,
  readFrozenParticipation:async()=>({verified:true,id,planDigest:H,closesAtUtcMs:p.closesAtUtcMs,onlineSealRoot:H,attendanceRoot:H}),
  trust:[{keyId:'audit-key',role:'wall-close-certifier',publicKey:h(await crypto.subtle.exportKey('raw',keys.publicKey)),notBeforeUtcMs:t-1,notAfterUtcMs:t+300000,revokedAtUtcMs:null}],
  activeSigner:{keyId:'audit-key',signBytes:async b=>h(await crypto.subtle.sign('Ed25519',keys.privateKey,b))}});
 await assert.rejects(x.close(id),/cannot seal open/);
 at=t+120000;const proof=await x.close(id);assert.equal(proof.closedAtUtcMs,at);assert.equal((await x.close(id)).closureSealRoot,proof.closureSealRoot);
 p={...p,crosswalkRoot:'b'.repeat(64)};await assert.rejects(x.readV3WallClose(id),/signature/);
});
