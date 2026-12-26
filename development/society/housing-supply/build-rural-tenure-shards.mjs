// Offline public game-geometry catalogue shard builder. No private
// identity/asset lookup, no deployment, no database writes.
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {ruralGeometryTuple,validPublishedRuralAddress} from '../world63-rural-tenure-catalogue.mjs';
const [input,out]=process.argv.slice(2),sha=x=>createHash('sha256').update(x).digest('hex');
if(!input||!out)throw Error('usage: node build-rural-tenure-shards.mjs <published catalogue json> <output directory>');
const raw=readFileSync(input,'utf8'),sourceRawSha=sha(raw);
assert.equal(sourceRawSha,'fc60a9f0363b27e1c36eea50e2a053dbff379daf7f9c7f0edea640546ebeffbb');
const data=JSON.parse(raw),sourceLabel=/^R615 formal physical map ([a-f0-9]{64}), no tenure or occupancy$/.exec(data.currentExactCandidate);assert.ok(sourceLabel,'unexpected exact published map provenance label');const sourceMainSha=sourceLabel[1];assert.equal(sourceMainSha,'1c6d977853c9fe6747c0014cbff0bc6782b770acb6993bd8fdac0023f22b9144');assert.equal(data.totalHomes,17298);assert.equal(data.rows.length,data.totalHomes);assert.equal(data.existingOnlyGeographicBuildings.length,15);
const byRelease={},seen=new Set();let beds=0,rooms=0;
for(const r of data.rows){assert.ok(validPublishedRuralAddress(r),r.homeId);assert.equal(sha(JSON.stringify(ruralGeometryTuple(r))),r.geometrySha,r.homeId);assert.ok(!seen.has(r.homeId),'duplicate '+r.homeId);seen.add(r.homeId);byRelease[r.mapStatus]=(byRelease[r.mapStatus]??0)+1;beds+=r.actualIndependentBeds;rooms+=r.actualRooms;}
assert.deepEqual(byRelease,{'R583-formal-map-unregistered-physical':362,'R601-formal-map-unregistered-physical':114,'R610-formal-map-unregistered-physical':1382,'R613-formal-map-unregistered-physical':5122,'R615-formal-map-unregistered-physical':10318});assert.equal(beds,51307);assert.equal(rooms,46017);
const rows=data.rows.slice().sort((a,b)=>a.district.localeCompare(b.district)||a.settlementClass.localeCompare(b.settlementClass)||a.homeId.localeCompare(b.homeId)),shards=[];mkdirSync(out,{recursive:true});
for(let i=0;i<rows.length;i+=1000){const list=rows.slice(i,i+1000),id=shards.length,file='rural-tenure-shard-'+String(id).padStart(3,'0')+'.json',body=JSON.stringify(list);writeFileSync(join(out,file),body);shards.push({id,file,homes:list.length,firstHome:list[0].homeId,lastHome:list.at(-1).homeId,sha256:sha(body)})}
const manifest={definition:'world63-published-rural-physical-tenure-shards-v1',sourceRawSha,sourceMainSha,totalHomes:rows.length,totalPhysicalBeds:beds,totalPhysicalRooms:rooms,byRelease,excludedGeographicOnlyBuildings:15,shards,actualOwnership:null,actualTenure:null,actualOccupancy:null,authorizesWrite:false};const body=JSON.stringify(manifest);writeFileSync(join(out,'manifest.json'),body);
console.log(JSON.stringify({manifestSha:sha(body),sourceRawSha,shards:shards.length,totalHomes:rows.length,beds,rooms,actualOccupants:null,productionWrites:0},null,2));
