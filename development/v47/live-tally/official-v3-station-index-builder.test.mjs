import assert from 'node:assert/strict';import {test} from 'node:test';
import {makeV3IndexFromProjection} from './official-v3-station-index-builder.mjs';
import {stationIdsV3,MAP_VERSION_V3,SCOPE_V3} from './official-national-station-v3.mjs';
import {encodeStationRowsV3,PART_CAP_V3} from './official-station-compact-rows-v3.mjs';
const h=n=>n.toString(16).padStart(64,'0'), id='c38-ref-00000000-0000-4000-8000-000000000001';
const ids=stationIdsV3();const pin={verified:true,phase:'prepare',id,registry:h(1),commitment:h(2),npcManifest:h(3),playerRollRoot:h(4),directoryRoot:h(5),crosswalkRoot:h(6),snapshotRoot:h(7),authorityPin:h(8),frozenWorldMs:1767225600000,closesAtUtcMs:1767225700000,npcRegistered:2,playerRegistered:4,partCount:500};
const opts={mode:'registered',source:'political-npc',max:PART_CAP_V3};const empty=encodeStationRowsV3([],opts);
const hash=async s=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))).toString('hex');
async function params(memberRoot=h(5000)){
 const rows=Array.from({length:500},(_,i)=>[h(100+i),empty]);rows[0]=[memberRoot,encodeStationRowsV3([{ordinal:1,registered:1},{ordinal:2067,registered:1}],opts)];
 const d={...pin,format:'xile-frozen-c38-station-partitions/3',mappingVersion:MAP_VERSION_V3,scope:SCOPE_V3,stationIds:ids,rows};
 const body=JSON.stringify(d),partitionRoot=await hash(body);const counts=Array(2080).fill(0);counts[1]=1;counts[2067]=1;
 return {pin,partitionRoot,counts,readArtifact:async()=>body};
}
test('complete sealed roster indexes 2080 eligible sites and separate player box',async()=>{
 const a=await makeV3IndexFromProjection(await params());const b=await makeV3IndexFromProjection(await params(h(6000)));
 assert.equal(a.stations.length,2081);assert.equal(a.stations[1].registered.politicalNpc,1);assert.equal(a.stations[2080].registered.player,4);
 assert.equal(a.stations[2080].rollRoot,pin.playerRollRoot);assert.notEqual(a.stations[1].rollRoot,b.stations[1].rollRoot);
});
test('count distribution mismatch, altered manifest and unverified release reject',async()=>{
 const p=await params();
 await assert.rejects(makeV3IndexFromProjection({...p,counts:Array(2080).fill(0)}),/does not reconcile/);
 await assert.rejects(makeV3IndexFromProjection({...p,readArtifact:async()=>'{}'}),/damaged/);
 await assert.rejects(makeV3IndexFromProjection({...p,pin:{...pin,verified:false}}),/preopening/);
});
