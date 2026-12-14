import assert from 'node:assert/strict';
import {makeV3IndexFromProjection} from './official-v3-station-index-builder.mjs';
import {MAP_VERSION_V3,PHYSICAL_V3,SCOPE_V3,stationIdsV3,directoryRootV3,ONLINE_V3} from '../official-national-station-v3.mjs';
import {PART_CAP_V3,encodeStationRowsV3} from '../official-station-compact-rows-v3.mjs';
const h=c=>c.repeat(64),ids=stationIdsV3(),hash=async s=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))).toString('hex');
const id='c38-ref-00000000-0000-4000-8000-000000000003',opts={mode:'registered',source:'political-npc',max:PART_CAP_V3};
const context={id,registry:h('a'),commitment:h('b'),npcManifest:h('c'),frozenWorldMs:1767225600000,snapshotRoot:h('e'),
 authorityPin:h('f'),directoryRoot:await directoryRootV3(),crosswalkRoot:h('1')};
const rows=Array.from({length:500},(_,i)=>[h('2'),encodeStationRowsV3(i===0?[{ordinal:0,registered:1},{ordinal:PHYSICAL_V3-1,registered:2}]:[],opts)]);
const text=JSON.stringify({format:'xile-frozen-c38-station-partitions/3',...context,scope:SCOPE_V3,mappingVersion:MAP_VERSION_V3,stationIds:ids,rows});
const partitionRoot=await hash(text),optsPin={...context,verified:true,npcRegistered:3,playerRegistered:2,partCount:500,playerRollRoot:h('3'),closesAtUtcMs:1330};
const counts=Array(PHYSICAL_V3).fill(0);counts[0]=1;counts[PHYSICAL_V3-1]=2;
const readArtifact=async (i,key)=>i===id&&key===partitionRoot?text:null;
const pre=await makeV3IndexFromProjection({pin:{...optsPin,phase:'prepare'},partitionRoot,counts,readArtifact});
const marker={...optsPin,phase:'npc-background',processingOnly:true,publicationSealVerified:true,planDigest:h('4'),onlineReleasePlanDigest:h('4'),
 onlineReleaseIssueDigest:h('5'),publicationSealRoot:h('6'),nowUtcMs:1360,processingExpiresAtUtcMs:1600};
const online=await makeV3IndexFromProjection({pin:marker,partitionRoot,counts,readArtifact});
assert.deepEqual(online,pre);
assert.equal(online.stations.length,2081);
assert.equal(online.stations[0].registered.politicalNpc,1);
assert.equal(online.stations[2079].registered.politicalNpc,2);
assert.deepEqual(online.stations.at(-1),{id:ONLINE_V3,rollRoot:h('3'),registered:{player:2,politicalNpc:0}});
for(const broken of [{onlineReleaseIssueDigest:null},{processingExpiresAtUtcMs:marker.nowUtcMs},{publicationSealVerified:false},{onlineReleasePlanDigest:h('7')}]){
 await assert.rejects(makeV3IndexFromProjection({pin:{...marker,...broken},partitionRoot,counts,readArtifact}),/exact native-derived inputs/);
}
await assert.rejects(makeV3IndexFromProjection({pin:marker,partitionRoot,counts,readArtifact:async()=>text+'\n'}),/damaged projection artifact/);
console.log('500 parts -> actual deterministic 2,080 physical station roots + separate online box; online and original projections agree, marker and damages rejected');
