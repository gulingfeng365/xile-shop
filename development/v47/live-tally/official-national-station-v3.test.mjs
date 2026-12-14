import test from 'node:test';
import assert from 'node:assert/strict';
import {subdivisionDirectoryV3,projectFrozenNationalSubdivisionV3,stationByIdV3,directoryRootV3,MAP_VERSION_V3,SCOPE_V3,ONLINE_V3,PHYSICAL_V3,stationIdsV3} from './official-national-station-v3.mjs';
import {approvedSubdivisionDirectory,MAP_VERSION} from './official-national-station-v2.mjs';
import {encodeStationRowsV3,decodeStationRowsV3,ROW_BASE64_V3} from './official-station-compact-rows-v3.mjs';
import {packVerifiedStationProofV3,unpackAuthenticatedStationProofV3,PROOF_BYTES_V3} from './official-station-proof-codec-v3.mjs';
import {createC38StationProjectionV3,crosswalkRootV3} from './official-r-launch-projection-v3.mjs';
import {c38EligibilityBasisDigest} from './c38-eligibility-freeze.mjs';
import {encodeC38RollPackage} from './c38-sealed-roll-adapter.mjs';
import {npcV2FrozenRollRoot} from './npc-political-v2-receipt.mjs';

const h=x=>x.repeat(64),ctxArgs={scope:SCOPE_V3,version:MAP_VERSION_V3};
const stationIds=stationIdsV3();
const directory=subdivisionDirectoryV3(SCOPE_V3,MAP_VERSION_V3);
const partOpts={mode:'registered',source:'political-npc'};
const countOpts={mode:'count',source:'political-npc'};
const token='c38-ref-00000000-1111-2222-3333-444444444444';
const unique=(a)=>new Set(a).size;
test('2,080 physical, 1 separate online, 96×16 and 32×17; older v2 stays 1,024',async()=>{
 assert.equal(PHYSICAL_V3,2080);assert.equal(directory.length,2081);
 assert.equal(unique(directory.map(s=>s.id)),2081);
 assert.deepEqual(directory.at(-1),{id:ONLINE_V3,ordinal:2080,parentIndex:null,childIndex:null,kind:'online'});
 assert.ok(Object.isFrozen(directory));assert.ok(Object.isFrozen(directory[0]));
 assert.equal(approvedSubdivisionDirectory(SCOPE_V3,MAP_VERSION).length,1025);
 assert.equal(stationIds.filter(id=>/^c38-station-/.test(id)).length,0);
 const spine=Array.from({length:128},(_,i)=>directory.filter(s=>s.parentIndex===i));
 assert.equal(spine.filter(row=>row.length===16).length,96);assert.equal(spine.filter(row=>row.length===17).length,32);
 for(let i=0;i<128;i++)assert.equal(spine[i].length,i%4===3?17:16);
 for(let i=0;i<8;i++)assert.equal(spine.slice(i*16,i*16+16).reduce((n,a)=>n+a.length,0),260);
 assert.ok(directory.every((s,i)=>s.ordinal===i));
 assert.match(await directoryRootV3(),/^[0-9a-f]{64}$/);
 assert.equal(await directoryRootV3(),await directoryRootV3());
 await assert.rejects(projectFrozenNationalSubdivisionV3({...ctxArgs,cid:'PN000000001',parentIndex:128}),/parent-area/);
 await assert.rejects(projectFrozenNationalSubdivisionV3({...ctxArgs,cid:'PN000000001',parentIndex:0,version:MAP_VERSION}),/version-scope/);
});
test('every one of 2,080 station IDs is reachable, stable and remains in its frozen parent',async()=>{
 const seen=new Set();
 for(let parentIndex=0;parentIndex<128;parentIndex++){
  const calls=Array.from({length:256},(_,i)=>({cid:'PN'+String(i+1).padStart(9,'0'),parentIndex,...ctxArgs}));
  const sample=await Promise.all(calls.map(projectFrozenNationalSubdivisionV3));
  sample.forEach(id=>{seen.add(id);assert.equal(stationByIdV3(id,SCOPE_V3,MAP_VERSION_V3).parentIndex,parentIndex);});
  for(const idx of [0,127,255])assert.equal(sample[idx],await projectFrozenNationalSubdivisionV3({...calls[idx],ideology:'ignored',votes:'ignored'}));
 }
 assert.equal(seen.size,2080);
});
test('a dense V3 proof fits existing 32 KiB and rejects wrong version/entity/lane/total',()=>{
 const by=(registered,yes=0)=>({registered,yes,no:0,blank:0,invalid:0});
 const stations=stationIds.map((id,i)=>({id,counts:i===0?by(50000-2079,40000):by(1)}));
 const plan={verified:true,mappingVersion:MAP_VERSION_V3,stationIds,planRoot:h('1'),partitionRoot:h('2')};
 const record={id:token,registry:h('3'),commitment:h('4'),planRoot:h('1'),closedAt:1800000000000,part:499,source:'political-npc',
  verified:true,verifiedAt:1800000000001,memberRoot:h('5'),rollRoot:h('6'),partitionRoot:h('2'),progressDigest:h('7'),evidenceRoot:h('8'),
  counts:by(50000,40000),stations};
 const proof=packVerifiedStationProofV3(record,plan);
 assert.equal(PROOF_BYTES_V3,32768);
 assert.ok(Buffer.byteLength(proof)<20000);
 assert.ok(JSON.parse(proof).packedRows.payload.length<=ROW_BASE64_V3);
 assert.deepEqual(unpackAuthenticatedStationProofV3(proof,plan),record);
 assert.throws(()=>unpackAuthenticatedStationProofV3(proof,{...plan,mappingVersion:MAP_VERSION}),/signed-plan/);
 assert.throws(()=>packVerifiedStationProofV3({...record,stations:[...stations,{id:ONLINE_V3,counts:by(1)}]},plan),/station-rows/);
 assert.throws(()=>encodeStationRowsV3([{ordinal:2080,registered:1}],partOpts),/ordinal-lane/);
 const online=encodeStationRowsV3([{ordinal:2080,registered:4}],{...partOpts,source:'player'});
 assert.deepEqual(decodeStationRowsV3(online,{...partOpts,source:'player'}),[{ordinal:2080,registered:4}]);
 assert.throws(()=>decodeStationRowsV3(online,partOpts),/envelope/);
 assert.throws(()=>encodeStationRowsV3([{ordinal:0,registered:49999},{ordinal:2079,registered:2}],partOpts),/part-registered-total/);
 const count=encodeStationRowsV3([{ordinal:2079,counts:by(9,2)}],countOpts);
 assert.deepEqual(decodeStationRowsV3(count,countOpts),[{ordinal:2079,counts:by(9,2)}]);
});
test('real sealed package projection verifies frozen contiguous roll and private assignments',async()=>{
 const cids=['PN040000001','PN040000002'],base=Date.UTC(2060,0,1);
 const fence={rule:'c38-adult-resident/2',contestId:token,cutoffWorldMs:base,clockRevision:1,eventHighWater:0,birthHighWater:2,
 censusManifest:'5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e',
 censusAdapter:'91b5dc6fdd390411ae9cd2ca7f3185714b103830d67f719a5c0b41ee2030367e',
 population:25000002,districts:[0,1,2,3,4,5,6,7]};
 fence.basisDigest=await c38EligibilityBasisDigest(fence);
 const ctx={id:token,registry:h('1'),commitment:h('2'),snapshotRoot:h('3'),authorityPin:h('4')};
 const parts=Array.from({length:501},(_,part)=>({part,first:part*50000+1,count:part===500?2:50000,registered:part===500?2:0,
   rollRoot:(part+1).toString(16).padStart(64,'0')}));
 parts[500].rollRoot=await npcV2FrozenRollRoot({contestId:token,commitment:ctx.commitment,part:500},cids);
 const pkg=await encodeC38RollPackage({...ctx,identityRoot:h('5'),fence,parts});
 const input={...ctx,npcManifest:pkg.manifest,frozenWorldMs:base};
 const approval={...input,directoryRoot:await directoryRootV3(),crosswalkRoot:await crosswalkRootV3(input),
  scope:SCOPE_V3,mappingVersion:MAP_VERSION_V3,onlineStationId:ONLINE_V3,stationIds,verified:true,phase:'prepared-unopened',revoked:false,published:false};
 const opts={...input,readPrivatePackage:async()=>pkg.text,readApprovedFutureCrosswalk:async()=>approval,
  eligibility:{async readPart({part,visit}){
   assert.equal(part,500);
   for(const [i,cid] of cids.entries())visit({cid,ordinal:25000001+i,eligible:true,district:i?7:0,station:i?127:3,
    stationOrigin:'birth',stationSourceRoot:h('a')});
   return {...parts[part],basisDigest:fence.basisDigest};
  }}};
 const c=await createC38StationProjectionV3(opts);
 const history=[];
 const projected=await c.projectPart(500,(r,s)=>history.push([r.cid,s]));
 assert.equal(history.length,2);
 assert.equal(stationByIdV3(history[0][1],SCOPE_V3,MAP_VERSION_V3).parentIndex,3);
 assert.equal(stationByIdV3(history[1][1],SCOPE_V3,MAP_VERSION_V3).parentIndex,127);
 assert.equal(decodeStationRowsV3(projected.packed,partOpts).reduce((a,b)=>a+b.registered,0),2);
 assert.ok(history.every(([,s])=>stationIds.includes(s)));
 assert.doesNotMatch(JSON.stringify(projected),/PN\d/);
 const empty=parts.map(({part})=>({...projected,part,memberRoot:h('f'),packed:encodeStationRowsV3([],partOpts)}));
 empty[500]=projected;
 const a=await c.assemble(empty);assert.equal(a.physicalStations,2080);assert.equal(a.counts.reduce((x,y)=>x+y,0),2);
 assert.equal(a.counts.length,2080);assert.doesNotMatch(a.text,/PN\d/);
 approval.published=true;await assert.rejects(c.projectPart(500),/approved-future-v3/);
 approval.published=false;approval.mappingVersion=MAP_VERSION;await assert.rejects(createC38StationProjectionV3(opts),/approved-future-v3/);
});
