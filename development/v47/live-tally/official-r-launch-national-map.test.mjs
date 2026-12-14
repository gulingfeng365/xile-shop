import test from 'node:test';
import assert from 'node:assert/strict';
import {createNationalCountingMap,nationalCountingMapRoot} from './official-r-launch-national-map.mjs';
import {compileOfficialStationIndex} from './official-r-launch-frozen-stations.mjs';
import {nationwideStationId,nationwideStationScope,nationwideStationVersion} from './official-national-station-policy.mjs';
const h=x=>x.repeat(64);
const pin={id:'c38-ref-fixture',verified:true,registry:h('1'),commitment:h('2'),authorityPin:h('3'),snapshotRoot:h('4'),frozenWorldMs:Date.UTC(2050,1),
 playerRollRoot:h('5'),npcManifest:h('6'),directoryRevision:nationwideStationVersion,directoryRoot:await nationalCountingMapRoot(),
 revision:'r',periodId:'t',rosterRoot:h('8'),scopeId:nationwideStationScope,tier:'federal',onlineStationId:nationwideStationId,players:1,npcs:2};
const input=[{cid:'C1',stationId:'national-online'},{cid:'PN000000001',stationId:'c38-station-001'},{cid:'PN000000002',stationId:'c38-station-128'}];
const readVerifiedNationalRoster=async req=>({...req,verified:true,frozen:true,rows:req.cids.map((cid,i)=>({
 cid,principalId:i?cid:'U1',source:i?'npc':'player',npcTier:'political',bornWorldMs:Date.UTC(2000,1),alive:true,registered:true,voteTiers:['federal'],
 station:i===1?0:127,district:i===1?0:7,stationOrigin:'residence',stationSourceRoot:h('a'),activeAtFreeze:true,nationalEligible:true,eligible:true
}))});
test('128 existing C38 counting buckets and one online station, explicitly not chamber units',async()=>{
 const map=await createNationalCountingMap({pin,readVerifiedNationalRoster});
 const result=await compileOfficialStationIndex({pin,...map,pages:[input]});
 const {rows}=JSON.parse(result.text);
 assert.equal(rows.length,129);
 assert.deepEqual(rows.filter(s=>s.registered.player+s.registered.politicalNpc).map(s=>s.id),['c38-station-001','c38-station-128','national-online']);
 const d=await map.directory.read({revision:pin.directoryRevision,expectedRoot:pin.directoryRoot,frozenWorldMs:pin.frozenWorldMs});
 assert.equal(d.verifierDirectory.units,undefined);assert.equal(d.readTerritory('state','count-only:c38-station-001'),null);
 const x=await map.readApprovedCrosswalk(pin);assert.equal(x.assignments.length,128);
 await assert.rejects(map.readApprovedCrosswalk({...pin,id:'other'}),/context/);
});
test('no automatic district status, forged policy, station switching or new eligibility',async()=>{
 for(const bad of [{verified:false},{directoryRoot:h('f')},{tier:'city'},{scopeId:'district'}])
  await assert.rejects(createNationalCountingMap({pin:{...pin,...bad}}),/unverified/);
 const map=await createNationalCountingMap({pin,readVerifiedNationalRoster});
 await assert.rejects(compileOfficialStationIndex({pin,...map,pages:[[input[0],{...input[1],stationId:input[2].stationId},input[2]]]}),/residence/);
 const denied=await createNationalCountingMap({pin,readVerifiedNationalRoster:async x=>{const r=await readVerifiedNationalRoster(x);r.rows[0].nationalEligible=false;return r}});
 await assert.rejects(compileOfficialStationIndex({pin,...denied,pages:[input]}),/franchise/);
});

