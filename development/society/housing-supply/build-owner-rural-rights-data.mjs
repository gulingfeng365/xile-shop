// Private Worker module generator. Reads only public physical geometry
// and the already verified #878 shard artifacts. No production access.
import {readFileSync,writeFileSync} from 'node:fs';import {join} from 'node:path';import {createHash} from 'node:crypto';import {gzipSync} from 'node:zlib';import assert from 'node:assert/strict';
const [dir,out,scope='original']=process.argv.slice(2);if(!dir||!out||!['original','extension-r631'].includes(scope))throw Error('usage: build-owner-rural-rights-data <verified shard dir> <private generated mjs> [extension-r631]');
const extension=scope==='extension-r631',expected=extension?{homes:22263,beds:71666,rooms:71933,shards:23,raw:'9beafa8a699580f52d6a7bdacf6b7df326cf65fa53829e67305070b4d9d587e1',main:'f375f5b7c187afa163b13887af4f65a046bbfb97ae5a15e244bc670def603b45'}:{homes:17298,beds:51307,rooms:46017,shards:18,raw:'fc60a9f0363b27e1c36eea50e2a053dbff379daf7f9c7f0edea640546ebeffbb',main:'1c6d977853c9fe6747c0014cbff0bc6782b770acb6993bd8fdac0023f22b9144'};
const sha=b=>createHash('sha256').update(b).digest('hex'),pack=b=>gzipSync(b,{level:9,mtime:0}).toString('base64');
const mr=readFileSync(join(dir,'manifest.json')),m=JSON.parse(mr),sourceRawSha=expected.raw,sourceMainSha=expected.main;
assert.equal(m.definition,'world63-published-rural-physical-tenure-shards-v1');assert.equal(m.sourceRawSha,sourceRawSha);assert.equal(m.sourceMainSha,sourceMainSha);assert.equal(m.totalHomes,expected.homes);assert.equal(m.totalPhysicalBeds,expected.beds);assert.equal(m.totalPhysicalRooms,expected.rooms);assert.equal(m.shards.length,expected.shards);if(extension){assert.equal(m.scope,'r631-new-physical-22263-v1');assert.equal(m.priorVerifiedHomesExcluded,17298);assert.equal(m.priorSourceRawSha,'fc60a9f0363b27e1c36eea50e2a053dbff379daf7f9c7f0edea640546ebeffbb');}assert.equal(m.authorizesWrite,false);
const parts=[],ids=new Set();let homes=0,beds=0,rooms=0;
for(let i=0;i<m.shards.length;i++){
 const x=m.shards[i],expected='rural-tenure-shard-'+String(i).padStart(3,'0')+'.json';assert.equal(x.id,i);assert.equal(x.file,expected);assert.ok(Number.isSafeInteger(x.homes)&&x.homes>=1&&x.homes<=1000);
 const raw=readFileSync(join(dir,expected));assert.equal(sha(raw),x.sha256);
 const rows=JSON.parse(raw);assert.equal(rows.length,x.homes);assert.equal(rows[0].homeId,x.firstHome);assert.equal(rows.at(-1).homeId,x.lastHome);
 for(const r of rows){assert.ok(!ids.has(r.homeId));ids.add(r.homeId);assert.equal(r.rightsAssigned,false);assert.equal(r.actualTenure,null);assert.equal(r.rentalListing,null);assert.equal(r.actualOccupants,null);beds+=r.actualIndependentBeds;rooms+=r.actualRooms}
 homes+=rows.length;parts.push({id:i,file:expected,sha256:x.sha256,homes:x.homes,gzip:pack(raw)});
}
assert.equal(homes,expected.homes);assert.equal(beds,expected.beds);assert.equal(rooms,expected.rooms);
const approval={verifiedPublishedMap:true,approvedManifestSha:sha(mr),sourceRawSha,sourceMainSha};
const moduleSource='// Generated private data, not a static public route.\nexport const catalogueApproval=Object.freeze('+JSON.stringify(approval)+');\nconst encodedManifest='+JSON.stringify(pack(mr))+';\nconst parts='+JSON.stringify(parts)+';\nconst unpack=async encoded=>await new Response(new Blob([Uint8Array.from(atob(encoded),v=>v.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream("gzip"))).text();\nexport const readManifest=()=>unpack(encodedManifest);\nexport async function readShard(x){const p=parts[x?.id];if(!p||p.id!==x.id||p.file!==x.file||p.sha256!==x.sha256||p.homes!==x.homes)return null;return unpack(p.gzip)}\n';
writeFileSync(out,moduleSource);console.log(JSON.stringify({moduleSha:sha(moduleSource),moduleBytes:Buffer.byteLength(moduleSource),...approval,shards:parts.length,homes,beds,rooms,productionWrites:0}));
