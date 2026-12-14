import assert from 'node:assert/strict';
import {test} from 'node:test';
import {c38EligibilityBasisDigest} from './c38-eligibility-freeze.mjs';
import {encodeC38RollPackage} from './c38-sealed-roll-adapter.mjs';
import {createC38StationProjectionV3,crosswalkRootV3} from './official-r-launch-projection-v3.mjs';
import {npcV2FrozenRollRoot} from './npc-political-v2-receipt.mjs';
import {bindVerifiedV3Roster,v3RosterSource} from './c38-v3-verified-roster-binding.mjs';
import {readV3Phase,LIVE_ROLL_V3} from './official-national-station-authority-v3.mjs';
import {directoryRootV3,stationIdsV3,PHYSICAL_V3,ONLINE_V3,SCOPE_V3,MAP_VERSION_V3} from './official-national-station-v3.mjs';

const hid=n=>n.toString(16).padStart(64,'0');
const cid='PN000000001', sourceId='c38-ref-00000000-0000-4000-8000-000000000001';
const targetId=n=>'c38-ref-00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const world=Date.parse('2026-12-14T13:20:00Z');
const fence={rule:'c38-adult-resident/2',contestId:sourceId,cutoffWorldMs:world,clockRevision:1,eventHighWater:0,birthHighWater:0,
 censusManifest:'5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e',censusAdapter:'91b5dc6fdd390411ae9cd2ca7f3185714b103830d67f719a5c0b41ee2030367e',population:25000000,districts:[0,1,2,3,4,5,6,7]};
fence.basisDigest=await c38EligibilityBasisDigest(fence);
const roster={id:sourceId,registry:hid(1),commitment:hid(2),snapshotRoot:hid(3),identityRoot:hid(4),authorityPin:hid(5),fence,
 parts:Array.from({length:500},(_,part)=>({part,first:part*50000+1,count:50000,registered:part===0?1:0,rollRoot:hid(1000+part)}))};
roster.parts[0].rollRoot=await npcV2FrozenRollRoot({contestId:sourceId,commitment:roster.commitment,part:0},[cid]);
const pkg=await encodeC38RollPackage(roster);
async function context(i){
 const v={id:targetId(i),registry:roster.registry,commitment:hid(50+i),npcManifest:pkg.manifest,frozenWorldMs:world,
 snapshotRoot:roster.snapshotRoot,authorityPin:roster.authorityPin,playerRollRoot:hid(11+i),clockRevision:2,opensAtUtcMs:world+60000,closesAtUtcMs:world+180000,
 npcRegistered:1,playerRegistered:4,partCount:500,planDigest:hid(20+i),directoryRoot:await directoryRootV3()};
 v.crosswalkRoot=await crosswalkRootV3(v);
 v.rosterBinding=await bindVerifiedV3Roster({target:v,source:{...roster,manifest:pkg.manifest},ownerReleaseDigest:hid(40+i),extensionSignature:'a'.repeat(128),sourceAuditSignature:'b'.repeat(128)});
 const extras={sourceClockRevision:1,verified:true,confirmed:true,ownerGrantVerified:true,packageVerified:true,sourceContestId:sourceId,rollKind:LIVE_ROLL_V3,
 phase:'prepared-unopened',published:false,publicationSealVerified:false,closedAtUtcMs:null,revoked:false,nowUtcMs:world,kind:'referendum',scope:SCOPE_V3,mappingVersion:MAP_VERSION_V3,
 environment:'production',preview:false,activeKeyIds:['a','b'],onlineStationId:ONLINE_V3,stationIds:stationIdsV3()};
 return {...v,...extras};
}
const eligibility={async readPart(req){
 assert.equal(req.fence.contestId,sourceId);assert.equal(req.commitment,roster.commitment);
 for(let ordinal=1;ordinal<=50000;ordinal++)req.visit({ordinal,eligible:ordinal===1,cid,station:0,district:0,stationOrigin:'census',stationSourceRoot:fence.censusManifest});
 return {...roster.parts[0],basisDigest:fence.basisDigest};
}};
test('two future contests share one verified raw roster but have independent roots',async()=>{
 const a=await context(2),b=await context(3), roots=[];
 assert.notEqual(a.rosterBinding.bindingRoot,b.rosterBinding.bindingRoot);
 assert.equal(a.npcManifest,b.npcManifest);
 for(const c of [a,b]){
  const v=await readV3Phase(async()=>c,c.id,'prepare');
  assert.equal(v3RosterSource(v).commitment,roster.commitment);
  assert.equal(v.npcManifest,pkg.manifest);assert.equal(v.id,c.id);
  const projection=await createC38StationProjectionV3({...v,readPrivatePackage:async()=>pkg.text,readApprovedFutureCrosswalk:async()=>c,eligibility});
  const r=await projection.projectPart(0);assert.equal(r.part,0);roots.push(r.memberRoot);
 }
 assert.notEqual(roots[0],roots[1]);assert.equal(PHYSICAL_V3,2080);
});
test('rejects source from another binding, wrong package, or test contest',async()=>{
 const a=await context(2),b=await context(3);
 await assert.rejects(readV3Phase(async()=>({...a,rosterBinding:b.rosterBinding}),a.id,'prepare'),/invalid targeted/);
 await assert.rejects(readV3Phase(async()=>({...a,preview:true}),a.id,'prepare'),/not-a-verified/);
 await assert.rejects(createC38StationProjectionV3({...a,readPrivatePackage:async()=>pkg.text+' ',readApprovedFutureCrosswalk:async()=>a,eligibility}),/private-package-digest/);
 await assert.rejects(createC38StationProjectionV3({...a,readPrivatePackage:async()=>pkg.text,readApprovedFutureCrosswalk:async()=>b,eligibility}),/approved-future/);
});
