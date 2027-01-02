// Actual static source/geometry audit only. No browser, game, draw, actor,
// alternate runtime, formal state or account is started.
import fs from 'node:fs';import assert from 'node:assert/strict';import test from 'node:test';import {createHash} from 'node:crypto';import {spawnSync} from 'node:child_process';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';import {gunzipSync} from 'node:zlib';
import {actualPins,packedLeaf,metricPackSlots,metricCacheOnly} from './compose-r1260-map-metric-ruler.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),entry=fs.readFileSync(process.env.XILE_R1260_MODERN_ENTRY,'utf8'),nativeDir=process.env.XILE_R1260_NATIVE_STATIC_DIR,sourceDir=process.env.XILE_ORIGINAL_SIGNED_MAP_SOURCE;
const grid=fs.readFileSync(resolve(nativeDir,'city2d-grid.js'),'utf8');assert.equal(sha(grid),actualPins.grid);
const actual=async(name,pin)=>{const p=resolve(nativeDir,name);assert.equal(sha(fs.readFileSync(p)),pin);return import(pathToFileURL(p).href);};
const {metre}=await actual('city2d-grid.js',actualPins.grid),{buildingSpace}=await actual('city2d-map-contract.js',actualPins.mapContract),{serviceFloor}=await actual('city2d-rebuild-services.js',actualPins.services);
assert.equal(sha(fs.readFileSync(resolve(nativeDir,'city2d-rebuild-block.js'))),actualPins.block);
const {openVerifiedSchoolBoundaryContext,expectedSchoolSourcePin}=await import(pathToFileURL(resolve(sourceDir,'development/map-versioning/rebuild/school-campus-site-review.mjs')).href),{readBlock}=await import(pathToFileURL(resolve(sourceDir,'site/city2d-rebuild-district.js')).href);
const {housingFloor,housingSlots}=await import(pathToFileURL(resolve(sourceDir,'site/city2d-rebuild-housing.js')).href),{measureFloor}=await import(pathToFileURL(resolve(sourceDir,'site/city2d-rebuild-area.js')).href);
for(const [k,n] of [['housing','city2d-rebuild-housing.js'],['area','city2d-rebuild-area.js']]){
 const source=packedLeaf(entry,k).source;assert.equal(sha(source),actualPins[k]);
 assert.equal(source.replace(/\?v=[^']+(?=')/g,''),fs.readFileSync(resolve(sourceDir,'site',n),'utf8'));
}
const proof=metricPackSlots(entry,grid),oldAccess=packedLeaf(entry,'access').source,newAccess=proof.rawLeaves.access.source,newFloor=proof.rawLeaves.floor.source;
const extractAccess=s=>s.slice(s.indexOf('function formatDoorArea('),s.indexOf('// A search response contains a reference, not geometry.'));
const accessFormat=s=>Function('metre','buildingSpace',extractAccess(s)+'\nreturn formatDoorArea;')(metre,buildingSpace);
const oldFormat=accessFormat(oldAccess),newFormat=accessFormat(newAccess);
const metricFunction=newFloor.slice(newFloor.indexOf('function floorRulerMetrics('),newFloor.indexOf('function drawFloorRuler('));
const ruler=Function('metre',metricFunction+'\nreturn floorRulerMetrics;')(metre);
export let verifiedMetricSource;
await test('actual R1260 metric leaves preserve original authority, camera scale and old compact street summary',()=>{
 assert.equal(proof.slots.length,9);assert.ok(Object.values(proof.checks).every(Boolean));
 for(const s of proof.slots){const p=gunzipSync(Buffer.from(s.replacement,'base64')).toString('utf8');assert.equal(sha(p),s.leafSha);const syntax=spawnSync(process.execPath,['--check','--input-type=module'],{input:p,encoding:'utf8'});assert.equal(syntax.status,0,syntax.stderr);}
 assert.throws(()=>metricPackSlots(entry+' ',grid),/exact R1260/);assert.throws(()=>metricCacheOnly('game',packedLeaf(entry,'game').source+' '),/exact approved/);
 assert.ok(newFloor.includes('drawFloorRuler(c,width,height,scale);\n  return {x,y,scale};'));
 const oldFloor=packedLeaf(entry,'floor').source,marker='export function createFloorVisit';assert.equal(newFloor.slice(newFloor.indexOf(marker)),oldFloor.slice(oldFloor.indexOf(marker)));
});
await test('actual 24u/m ruler follows exact current projection, DPR-independent logical pixels, bounded on narrow screens',()=>{
 let count=0;for(const [width,height] of [[320,480],[390,840],[844,390],[1080,720]])for(const scale of [.2,.5,1.08,2.65,4.2,10]){
  const q=ruler(width,height,scale);assert.ok(q);assert.ok(Math.abs(q.length-q.metres*24*scale)<1e-8);assert.ok(q.length<=Math.min(100,width*.2-14)+1e-8);assert.ok(q.left===10&&q.top>=78&&q.top+q.panelHeight<=height-70&&q.left+q.panelWidth<=width);assert.ok(q.length>=24);count++;
 }
 assert.equal(count,24);assert.equal(ruler(220,480,1),null);assert.equal(ruler(400,160,1),null);assert.equal(ruler(390,840,NaN),null);assert.equal(ruler(390,840,-1),null);assert.equal(ruler(390,840,1000),null);
 assert.equal(Function('metre',metricFunction+'\nreturn floorRulerMetrics;')(12)(390,840,1),null);
});
await test('actual original 296 signed shards, all 676 exact building specs, original dwelling and service area agree; detailed dimensions only',()=>{
 const ctx=openVerifiedSchoolBoundaryContext(resolve(sourceDir,'development/map-versioning/rebuild/rail-map')),all=new Map();let total=0,shards=0;
 for(const ref of ctx.artifact.manifest.districts){const sh=ctx.artifact.district(ref.id);shards++;
  const keys=sh.specs.map(s=>['housing','service'].includes(s.kind)?sha(JSON.stringify(s)):null);
  for(const place of sh.places)for(const rec of place.blocks){const first=new Set();
   for(const k of [...rec[5],...rec[6]]){const i=k<0?sh.legacy[-k-1]?.[1]:k,key=keys[i];if(!key)continue;total++;
    if(!all.has(key)){all.set(key,{spec:sh.specs[i],n:0,sample:null});first.add(key)}all.get(key).n++;}
   if(first.size){const block=readBlock(sh,place,rec);for(const lot of block.lots){const key=sha(JSON.stringify(lot.spec));if(!first.has(key))continue;const g=all.get(key);g.sample={id:lot.id,district:ref.id,door:lot.point,threshold:lot.threshold,footprint:lot.rect,sourceDigest:ref.digest};first.delete(key);}
    assert.equal(first.size,0);}
  }
 }
 assert.equal(shards,296);assert.equal(total,4936772);assert.equal(all.size,676);
 const groups={housing:{buildings:0,profiles:0,slots:0,maxAreaError:0,maxUnitError:0},service:{buildings:0,profiles:0,slots:0,maxAreaError:0,maxUnitError:0}},samples=[];
 for(const [key,row] of all){const {spec,n,sample}=row,g=groups[spec.kind];g.buildings+=n;g.profiles++;
  const {view,adminDigest}=ctx.districtFor(sample.district),lot=view.locate(sample.id);assert.deepEqual(lot.spec,spec);assert.deepEqual(lot.rect,sample.footprint);assert.deepEqual(lot.point,sample.door);assert.deepEqual(lot.threshold,sample.threshold);
  const space=buildingSpace(lot),[w,d]=space.footprint.slice(2);assert.ok(Math.abs(w*d/576-space.footprintM2)<1e-8);assert.ok(Math.abs(space.footprintM2*space.levels-space.grossM2)<1e-6);
  const q={...sample,kind:spec.kind,type:spec.type,use:spec.use},compact=oldFormat(lot,q,false),detail=newFormat(lot,q,true);
  assert.equal(newFormat(lot,q,false),compact);assert.ok(detail.startsWith(compact+' · 楼体长×宽 '+(Math.max(w,d)/24).toFixed(2)+'×'+(Math.min(w,d)/24).toFixed(2)+' m'));
  assert.equal(newFormat(lot,{...q,type:'not-original'},true),'');
  const sums={grossM2:0,usableM2:0,freeM2:0,walkableM2:0},units=new Map(),declared=[];
  const uKey=(level,slot,room)=>spec.type==='detached'&&spec.levels===2?'duplex:'+slot+':'+room:level+':'+slot+':'+room;
  for(let level=1;level<=spec.levels;level++){
   const plan=spec.kind==='housing'?housingFloor(spec,level):serviceFloor(spec,level),area=measureFloor(spec,plan);for(const k of Object.keys(sums))sums[k]+=area[k];
   if(spec.kind==='housing'){for(const h of housingSlots(spec,level)){const id=uKey(level,h.slot,h.room);assert.ok(!units.has(id));units.set(id,0);declared.push({id,usableM2:h.usableM2})}
    for(const r of plan.rooms){if(r.common)continue;const id=uKey(level,r.slot,r.unit??null);assert.ok(units.has(id));units.set(id,units.get(id)+r.rect[2]*r.rect[3]/576);}}
  }
  for(const k of Object.keys(sums)){const e=Math.abs(sums[k]-spec[k]);g.maxAreaError=Math.max(g.maxAreaError,e);assert.ok(e<1e-6);}
  if(spec.kind==='housing'){g.slots+=declared.length*n;for(const h of declared){const e=Math.abs(units.get(h.id)-h.usableM2);g.maxUnitError=Math.max(g.maxUnitError,e);assert.ok(e<1e-8);}}
  samples.push({profileKey:key,specKind:spec.kind,specType:spec.type,count:n,sample:{...sample,adminDigest},originalLevels:space.levels,originalFootprintM2:space.footprintM2,originalGrossM2:space.grossM2,originalUsableM2:space.usableM2,compact,detail});
 }
 assert.equal(groups.housing.buildings,4811184);assert.equal(groups.housing.profiles,432);assert.equal(groups.housing.slots,14287935);assert.equal(groups.service.buildings,125588);assert.equal(groups.service.profiles,244);
 verifiedMetricSource={schema:'r1260-native-signed-building-metric-static-review-v1',sourcePin:expectedSchoolSourcePin,shards,total,profiles:all.size,groups,samples,actualNewArea:0,actualMapPlacementChanged:false,actualOwnershipChanged:false,formalWrites:0,actualOfficialAcceptance:false};
});
