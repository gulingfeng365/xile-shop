// Exact source replay, static math only. Never starts a game or changes a map.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {inspectJointReach} from './joint-survey.mjs';
const [entryPath,archive,rawPath,riverPath]=process.argv.slice(2);assert(entryPath&&archive&&rawPath&&riverPath,'original R1272 entry + original archive source checkout + raw + #2898 geometry required');
const H=b=>createHash('sha256').update(b).digest('hex'),git=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const proof=JSON.parse(readFileSync(new URL('./proof.json',import.meta.url),'utf8')),entry=readFileSync(entryPath,'utf8'),rawBytes=readFileSync(rawPath),riverBytes=readFileSync(riverPath);
assert.equal(H(entry),proof.inputs.actualEntrySHA);assert.equal(git(rawBytes),proof.inputs.rawGitBlob);assert.equal(H(rawBytes),proof.inputs.rawSHA256);assert.equal(git(riverBytes),proof.inputs.riverProposalGitBlob);
const slots=new Map([...entry.matchAll(/"\/([^"]+?\.js)":"(H4sI[A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],gunzipSync(Buffer.from(m[2],'base64')).toString('utf8')]));
for(const [n,h] of Object.entries(proof.inputs.actualRuntimeLeaves))assert.equal(H(slots.get(n)),h,'actual R1272 source leaf drift '+n);
const sources={};for(const [n,h] of Object.entries(proof.inputs.archiveSources)){const b=readFileSync(join(archive,n));assert.equal(git(b),h,'exact original signed source drift '+n);sources[n]=b.toString('utf8')}
const m={};function staticModule(key,source,names){
 const imports=[...source.matchAll(/^import \{([\s\S]*?)\} from ['"]\.\/city2d-([^?'"]+)\.js(?:\?[^'"]*)?['"];\s*$/gm)],env={document:{documentElement:{dataset:{nation:'63'}}}};
 for(const q of imports){const o=m[q[2]]??{};for(const p of q[1].split(',')){const [n,as]=p.trim().split(/\s+as\s+/);if(n in o)env[as??n]=o[n]}}
 for(const q of imports)source=source.replace(q[0],'');source=source.replace(/^export\s+/gm,'');
 return m[key]=new Function(...Object.keys(env),source+'\nreturn {'+names.split(' ').join(',')+'}')(...Object.values(env));
}
const archived=(k,n)=>staticModule(k,sources['site/city2d-'+k+'.js'],n),actual=(k,n)=>staticModule(k,slots.get('city2d-'+k+'.js'),n);
archived('nation-data','seats land routes');
const grid=archived('grid','national across deep metre pixelsPerKm streetRow blockCoords blockKey coreI coreJ anchors placeBlock coreX coreY streetMotionMs localLane streetTop streetInset');assert.equal(grid.national,true);assert.equal(grid.metre,24);
archived('rebuild-block','streetX streetY streetRect contains overlaps directions lane parkingDepth parkingLength walkLine verge pavement frontSetback layoutBlock fromFloor toFloor crossingWidth');
archived('map-contract','mapFormat buildingPrefix requireId verifySpec segmentId rectangle streetSegment routeMetres parkingSpaces bayId');
const {openDistrict}=archived('rebuild-district','openDistrict readBlock');
actual('rebuild-physics','clip terrainClear');actual('rebuild-streets','streetId createStreetNetwork shortestPath walkSliceGate');
const {bridgeDeckRect,bridgeRails}=actual('rebuild-links','settlementStreets crossesWater bridgeDeckRect bridgeRails'),{streetGround}=actual('rebuild-ground','streetGround');
const raw=JSON.parse(rawBytes),river=JSON.parse(riverBytes),hydrology=JSON.parse(sources['design/world/hydrology.json']),before=JSON.stringify(raw),ground=streetGround(openDistrict(raw)),native={ground,bridgeDeckRect,bridgeRails,hydrology};
const result=inspectJointReach(raw,river,native);assert.deepEqual(result,proof.publicEvidence);assert.equal(JSON.stringify(raw),before);
const badRiver=[r=>r.designHierarchy.xlcPreferred.waterM=31,r=>r.designHierarchy.xlcPreferred.fullWaterOwner=true,r=>r.evaluation.local.origin[0]+=200,r=>r.parent.revision='other',r=>r.evaluation.local.results.find(x=>x.widthM===40&&x.offsetM===0).counts.parking=1,r=>r.evaluation.national.rivers.find(x=>x.name==='银杏江').sourceWidthM=4,r=>r.evaluation.actualOperationalWater=true,r=>r.evaluation.local.bridge.channel[0][0]+=10];
for(const change of badRiver){const r=structuredClone(river);change(r);assert.throws(()=>inspectJointReach(raw,r,native));}
const badNative=[n=>({...n,ground:{...n.ground,segment:(...e)=>e[0]===9559&&e[1]===11561&&e[2]===0?null:n.ground.segment(...e)}}),n=>({...n,ground:{...n.ground,clear:()=>false}}),n=>({...n,ground:{...n.ground,segment:(...e)=>e[0]===9560&&e[1]===11560&&e[2]===1?{}:n.ground.segment(...e)}}),n=>({...n,hydrology:{rivers:[]}})];
for(const change of badNative)assert.throws(()=>inspectJointReach(raw,river,change(native)));
console.log(JSON.stringify({sourceOnly:true,actualOldLaneSweeps:10,negative:badRiver.length+badNative.length,originalRawUnchanged:true,newWidthNativeCertification:false,actualOwnerVerified:false,mayActivate:false}));
