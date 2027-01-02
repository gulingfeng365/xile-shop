// Offline static geometry review only. No map publisher, gameplay, or write path.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const H=s=>createHash('sha256').update(s).digest('hex'),git=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const e=JSON.parse(readFileSync(new URL('./geometry.json',import.meta.url),'utf8'));
const [entryPath,rawPath,gridPath,nationPath]=process.argv.slice(2);
assert(entryPath&&rawPath&&gridPath&&nationPath,'exact original source arguments required');
const entry=readFileSync(entryPath,'utf8'),bytes=readFileSync(rawPath),gridBytes=readFileSync(gridPath),nationBytes=readFileSync(nationPath);
assert.equal(H(entry),'384eb93439ec306448c53bc3db5618edecbff5b0032caca33ed2cef80591bc0c');
assert.equal(git(bytes),e.parent.rawGitBlob);
assert.equal(git(gridBytes),'cddbf6363768f7f649f90759a3458a46eca63b5e');
assert.equal(git(nationBytes),e.sourcePins.nation);
const raw=JSON.parse(bytes);assert.equal(raw.district,e.parent.district);
const modules=new Map([...entry.matchAll(/"\/([^"]+?\.js)":"(H4sI[A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],gunzipSync(Buffer.from(m[2],'base64')).toString('utf8')]));
for(const [k,v]of Object.entries({'rebuild-links':'ab5ecb787887583286ddda6d1c6264d4ba2ddc7c44ec9a145270931d3a315ec8','rebuild-ground':'5170d15902351e12ea47b067a40492f19893db44201c45d47dae9553097ac1e3','rebuild-physics':'1e4ed55cd93496d88d3d23013a12146616d744d639ef44c8f71879eddbfaca99','rebuild-streets':'54b6235c99c39441d9fa30b391c3ddfdc7118abf917a15fe79cc20f9bd3c41e2'}))assert.equal(H(modules.get('city2d-'+k+'.js')),v);
const m={};
function staticModule(key,source,names){
 const imports=[...source.matchAll(/^import \{([\s\S]*?)\} from ['"]\.\/city2d-([^?'"]+)\.js(?:\?[^'"]*)?['"];\s*$/gm)],env={document:{documentElement:{dataset:{nation:'63'}}}};
 for(const q of imports){const o=m[q[2]]??{};for(const p of q[1].split(',')){const [n,as]=p.trim().split(/\s+as\s+/);if(n in o)env[as??n]=o[n]}}
 for(const q of imports)source=source.replace(q[0],'');source=source.replace(/^export\s+/gm,'');
 return m[key]=new Function(...Object.keys(env),source+'\nreturn {'+names.split(' ').join(',')+'}')(...Object.values(env));
}
staticModule('nation-data',nationBytes.toString('utf8'),'seats land');
const grid=staticModule('grid',gridBytes.toString('utf8'),'national across deep metre pixelsPerKm streetRow blockCoords blockKey coreI coreJ anchors placeBlock coreX coreY streetMotionMs localLane streetTop streetInset');
assert.equal(grid.national,true);assert.equal(grid.metre,24);
const mod=(k,n)=>staticModule(k,modules.get('city2d-'+k+'.js'),n);
mod('rebuild-block','streetX streetY streetRect contains overlaps directions lane parkingDepth parkingLength walkLine verge pavement frontSetback layoutBlock fromFloor toFloor crossingWidth');
mod('map-contract','mapFormat buildingPrefix requireId verifySpec segmentId rectangle streetSegment routeMetres');
const {openDistrict}=mod('rebuild-district','openDistrict readBlock');
mod('rebuild-physics','clip terrainClear');
const {streetId}=mod('rebuild-streets','streetId createStreetNetwork shortestPath');
mod('rebuild-links','settlementStreets crossesWater bridgeDeckRect bridgeRails');
const {streetGround}=mod('rebuild-ground','streetGround');
const ground=streetGround(openDistrict(raw)),oldFootways=JSON.stringify(raw.footways);
assert.equal(ground.segment(9560,11561,1).id,e.original.bridge.id);
for(const a of e.original.arms.slice(1)) assert.equal(ground.segment(...a.edge),null);
assert.equal(raw.footways.bridges.length,16);
const overlap=(a,b,p=0)=>a[0]-p<b[0]+b[2]&&a[0]+a[2]+p>b[0]&&a[1]-p<b[1]+b[3]&&a[1]+a[3]+p>b[1];
const order=(a,b)=>a<b?-1:a>b?1:0;
const out=[];
for(const a of e.alternatives.slice(0,2)){
 assert.equal(a.formalWriteAuthorized,false);assert.equal(a.mayActivate,false);
 assert(!raw.footways.roads.some(r=>streetId(...r)===streetId(...a.edge)));
 assert(!raw.metro?.links?.some(r=>streetId(...r)===streetId(...a.edge)));
 assert.deepEqual(a.bridge.channel,e.original.bridge.bridge.channel);
 const candidate=structuredClone(raw);
 candidate.footways.roads.push(a.edge);
 candidate.footways.bridges.push(a.bridge);
 candidate.footways.roads.sort((x,y)=>order(streetId(...x),streetId(...y)));
 candidate.footways.bridges.sort((x,y)=>order(streetId(...x.edge),streetId(...y.edge)));
 assert.deepEqual(candidate.footways.pairs,raw.footways.pairs);
 assert.deepEqual(candidate.footways.transfers,raw.footways.transfers);
 const view=openDistrict(candidate),next=streetGround(view),seg=next.segment(...a.edge);
 assert(seg?.connector&&seg.id===a.candidateTopology.id);
 for(const key of ['points','lanes','sidewalks','crossings','turns'])assert.deepEqual(seg[key],a.candidateTopology[key],key);
 for(const lane of seg.lanes)assert.equal(next.clear(...lane.points,24),true);
 for(const p of [a.candidatePedestrian,a.candidateReverse]){
  let length=0;
  for(let k=1;k<p.points.length;k++){assert.equal(next.clear(p.points[k-1],p.points[k],8),true);length+=Math.hypot(p.points[k][0]-p.points[k-1][0],p.points[k][1]-p.points[k-1][1]);}
  assert(Math.abs(length/24-p.distanceM)<1e-8);
 }
 const lot=view.locate(a.oldLot.id),old=openDistrict(raw).locate(a.oldLot.id);
 assert(lot&&old);assert.deepEqual(lot.point,old.point);assert.deepEqual(lot.point,a.oldLot.point);
 assert(a.oldLot.bays.every(b=>overlap(a.corridor,b.r)));
 assert(!overlap(a.corridor,a.oldLot.approach.r)&&overlap(a.corridor,a.oldLot.approach.r,8));
 assert.equal(JSON.stringify(raw.footways),oldFootways); // original data untouched
 out.push({kind:a.kind,localLaneSweeps:2,localPathSweeps:2,strictExistingBayContacts:2,fullOriginalOwnerCertification:null,previewRawSha:H(JSON.stringify(candidate)+'\n')});
}
for(const arm of e.alternatives[2].originalAdjacent)assert.equal(ground.segment(...arm[0]),null);
console.log(JSON.stringify({format:e.format,parent:e.parent,alternatives:out,southAddsAnotherDeadEnd:true,formalWriteAuthorized:false,mayActivate:false,actualAuthority:null,landTitle:null,parkingRightProof:null}));
