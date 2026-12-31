// Immutable, independently bounded new physical addresses ONLY. The old
// 17,298 officially verified scope is excluded by exact source SHA and
// per-address set comparison. No D1/rights or personal data is touched.
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';import {join} from 'node:path';import assert from 'node:assert/strict';
import {ruralGeometryTuple,validPublishedRuralAddress} from '../world63-rural-tenure-catalogue.mjs';
const [oldPath,newPath,out]=process.argv.slice(2),sha=b=>createHash('sha256').update(b).digest('hex');if(!oldPath||!newPath||!out)throw Error('usage: build-rural-extension-shards <old verified R615 raw> <new R631-only raw> <out dir>');
const oldRaw=readFileSync(oldPath,'utf8'),raw=readFileSync(newPath,'utf8'),priorSourceRawSha=sha(oldRaw),sourceRawSha=sha(raw),sourceMainSha='f375f5b7c187afa163b13887af4f65a046bbfb97ae5a15e244bc670def603b45';
assert.equal(priorSourceRawSha,'fc60a9f0363b27e1c36eea50e2a053dbff379daf7f9c7f0edea640546ebeffbb');assert.equal(sourceRawSha,'9beafa8a699580f52d6a7bdacf6b7df326cf65fa53829e67305070b4d9d587e1');
const old=JSON.parse(oldRaw),data=JSON.parse(raw);assert.equal(old.rows.length,17298);assert.equal(data.rows.length,22263);assert.equal(data.totalHomes,22263);
const priorIds=new Set(old.rows.map(r=>r.homeId));assert.equal(priorIds.size,17298);const seen=new Set(),byRelease={};let beds=0,rooms=0;
for(const r of data.rows){assert.ok(validPublishedRuralAddress(r),r.homeId);assert.equal(sha(JSON.stringify(ruralGeometryTuple(r))),r.geometrySha,r.homeId);assert.ok(!priorIds.has(r.homeId)&&!seen.has(r.homeId),'duplicate or previously verified address');seen.add(r.homeId);byRelease[r.mapStatus]=(byRelease[r.mapStatus]??0)+1;beds+=r.actualIndependentBeds;rooms+=r.actualRooms;}
assert.deepEqual(byRelease,{'R628-formal-map-unregistered-physical':11810,'R631-formal-map-unregistered-physical':10453});assert.equal(beds,71666);assert.equal(rooms,71933);
const rows=data.rows.slice().sort((a,b)=>a.district.localeCompare(b.district)||a.settlementClass.localeCompare(b.settlementClass)||a.homeId.localeCompare(b.homeId)),shards=[];mkdirSync(out,{recursive:true});
for(let i=0;i<rows.length;i+=1000){const list=rows.slice(i,i+1000),id=shards.length,file='rural-tenure-shard-'+String(id).padStart(3,'0')+'.json',body=JSON.stringify(list);writeFileSync(join(out,file),body);shards.push({id,file,homes:list.length,firstHome:list[0].homeId,lastHome:list.at(-1).homeId,sha256:sha(body)})}
assert.equal(shards.length,23);
const manifest={definition:'world63-published-rural-physical-tenure-shards-v1',scope:'r631-new-physical-22263-v1',sourceRawSha,sourceMainSha,priorSourceRawSha,priorVerifiedHomesExcluded:17298,totalHomes:rows.length,totalPhysicalBeds:beds,totalPhysicalRooms:rooms,byRelease,excludedGeographicOnlyBuildings:0,shards,actualOwnership:null,actualTenure:null,actualOccupancy:null,authorizesWrite:false};const body=JSON.stringify(manifest);writeFileSync(join(out,'manifest.json'),body);console.log(JSON.stringify({manifestSha:sha(body),sourceRawSha,priorSourceRawSha,priorVerifiedHomesExcluded:17298,overlap:0,shards:shards.length,totalHomes:rows.length,beds,rooms,actualOccupants:null,productionWrites:0}));
