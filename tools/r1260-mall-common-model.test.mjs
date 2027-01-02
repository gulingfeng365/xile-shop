// Static source contract only: no createFloorVisit, packet admission,
// player session, browser, alternate game or model simulation is executed.
import {spawnSync} from 'node:child_process';import fs from 'node:fs';import assert from 'node:assert/strict';import test from 'node:test';
import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';import {gunzipSync} from 'node:zlib';
import {actualPins,packedLeaf,mallCommonPackSlots,mallCommonCacheOnly} from './compose-r1260-mall-common-model.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const entry=fs.readFileSync(process.env.XILE_R1260_MODERN_ENTRY,'utf8'),nativeDir=process.env.XILE_R1260_NATIVE_STATIC_DIR,sourceDir=process.env.XILE_ORIGINAL_SIGNED_MAP_SOURCE;
const actual=async(name,pin)=>{const p=resolve(nativeDir,name);assert.equal(sha(fs.readFileSync(p)),pin);return import(pathToFileURL(p).href);};
const {metre}=await actual('city2d-grid.js',actualPins.grid),{serviceFloor}=await actual('city2d-rebuild-services.js',actualPins.services),{floorClear,clip}=await actual('city2d-rebuild-physics.js',actualPins.physics);
for(const [name,pin] of [['city2d-map-contract.js',actualPins.mapContract],['city2d-rebuild-block.js',actualPins.block]])assert.equal(sha(fs.readFileSync(resolve(nativeDir,name))),pin);
const {openVerifiedSchoolBoundaryContext,expectedSchoolSourcePin}=await import(pathToFileURL(resolve(sourceDir,'development/map-versioning/rebuild/school-campus-site-review.mjs')).href),{readBlock}=await import(pathToFileURL(resolve(sourceDir,'site/city2d-rebuild-district.js')).href);
const proof=mallCommonPackSlots(entry),old=packedLeaf(entry,'threshold').source,candidate=proof.unversionedThreshold.source;
const rawHelper=candidate.slice(candidate.indexOf('function commonMallRows('),candidate.indexOf('function checkedRoutes('));
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite),same=(a,b)=>point(a)&&point(b)&&a[0]===b[0]&&a[1]===b[1],dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
// Evaluate only the extracted pure native-clearance function. Original
// signed geometry data below is read-only; no visit/actor/receipt is made.
const commons=Function('metre','floorClear','clip','same','dist','time',rawHelper+'\nreturn commonMallRows;')(metre,floorClear,clip,same,dist,Number.isSafeInteger);
export let verifiedMallSource;
await test('exact R1260 packed leaf inverse, cache inverse and unchanged entire admission function',()=>{
 assert.equal(sha(entry),actualPins.entry);assert.ok(Object.values(proof.checks).every(Boolean));assert.equal(proof.slots.length,8);assert.equal(proof.unversionedThreshold.anchors,4);
 const marker='export function projectSealedShopThreshold';assert.equal(old.slice(old.indexOf(marker)),candidate.slice(candidate.indexOf(marker)));
 assert.ok(candidate.includes('if(!rows.length)rows.push(...commonMallRows(spec,plan,venue));'));assert.ok(candidate.includes('2*r.legMs+MIN_DWELL_MS<=windowMs'));
 assert.ok(candidate.includes("['phase','publicTargetRoomId','publicTargetKind','routeProof']"));
 for(const s of proof.slots){const p=gunzipSync(Buffer.from(s.replacement,'base64')).toString('utf8');assert.equal(sha(p),s.leafSha);const syntax=spawnSync(process.execPath,['--check','--input-type=module'],{input:p,encoding:'utf8'});assert.equal(syntax.status,0,syntax.stderr);if(s.key!=='threshold')assert.equal(p,s.cacheChanges.reduce((n,e)=>n.split(e.before).join(e.after),packedLeaf(entry,s.key).source));}
 assert.throws(()=>mallCommonPackSlots(entry+' '),/exact R1260/);assert.throws(()=>mallCommonCacheOnly('visitors',packedLeaf(entry,'visitors').source+' '),/exact approved/);
});
await test('all 156 native signed mall IDs across 296 shards, four exact source profiles and 4 actual bidirectional room-free common paths',()=>{
 const ctx=openVerifiedSchoolBoundaryContext(resolve(sourceDir,'development/map-versioning/rebuild/rail-map')),profiles=new Map(),rows=[];let shards=0;
 for(const ref of ctx.artifact.manifest.districts){const sh=ctx.artifact.district(ref.id);shards++;
  const indexes=new Set(sh.specs.map((x,i)=>x.kind==='service'&&x.type==='multi-tenant-shopping-centre'&&x.use==='retail'?i:-1).filter(i=>i>=0));if(!indexes.size)continue;
  for(const place of sh.places)for(const rec of place.blocks){const n=[...rec[5],...rec[6]].filter(k=>indexes.has(k<0?sh.legacy[-k-1]?.[1]:k)).length;if(!n)continue;
   const b=readBlock(sh,place,rec),lots=b.lots.filter(x=>x.spec.type==='multi-tenant-shopping-centre'&&x.spec.use==='retail');assert.equal(lots.length,n);
   for(const lot of lots){const {view,adminDigest}=ctx.districtFor(ref.id),actualLot=view.locate(lot.id);assert.equal(actualLot.id,lot.id);assert.deepEqual(actualLot.rect,lot.rect);assert.deepEqual(actualLot.point,lot.point);assert.deepEqual(actualLot.threshold,lot.threshold);
    const key=sha(JSON.stringify(lot.spec)),plan=serviceFloor(lot.spec,1);if(!profiles.has(key)){
     const sourceRoutes=commons(lot.spec,plan,lot.id);assert.equal(sourceRoutes.length,4);
     assert.deepEqual(sourceRoutes.map(x=>2*x.legMs+150000),[820834,1291668,1691668,1691668]);
     for(const r of sourceRoutes){assert.equal(r.roomId,null);assert.equal(r.targetKind,'common-circulation');for(let i=1;i<r.pts.length;i++){const a=r.pts[i-1],b=r.pts[i];assert.ok(floorClear(lot.spec,plan,a,b)&&floorClear(lot.spec,plan,b,a));assert.ok(!plan.rooms.some(x=>clip(x.rect,a,b,8)));}}
     profiles.set(key,{spec:lot.spec,example:lot.id,district:ref.id,sourceDigest:ref.digest,adminDigest,sourceRoutes,planDigest:sha(JSON.stringify(plan))});
    }
    rows.push({id:lot.id,district:ref.id,sourceDigest:ref.digest,adminDigest,profileKey:key,footprint:lot.rect,streetDoor:lot.point,streetThreshold:lot.threshold});
   }
  }
 }
 assert.equal(shards,296);assert.equal(rows.length,156);assert.equal(new Set(rows.map(x=>x.id)).size,156);assert.equal(new Set(rows.map(x=>x.district)).size,42);assert.equal(profiles.size,4);
 assert.deepEqual([...profiles.keys()].map(k=>rows.filter(x=>x.profileKey===k).length).sort((a,b)=>a-b),[1,3,46,106]);
 verifiedMallSource={schema:'r1260-original-signed-mall-common-native-static-v1',pin:expectedSchoolSourcePin,shards,rows,profiles:[...profiles].map(([profileKey,proof])=>({profileKey,...proof})),geometryOnly:true,modelAdmissionChanged:false,actualNewCustomers:0,actualFormalVisits:null,actualStoreRights:null,formalWrites:0};
});
await test('unknown map type, geometry, room order or blocked native corridor fail closed, and no extra model via helper',()=>{
 for(const {spec} of verifiedMallSource.profiles){const p=serviceFloor(spec,1);
  assert.deepEqual(commons({...spec,type:'shop'},p,'original-geometry-only'),[]);
  assert.deepEqual(commons({...spec,frontage:spec.frontage+24},p,'original-geometry-only'),[]);
  assert.deepEqual(commons(spec,{...p,corridor:[638,299]},'original-geometry-only'),[]);
  assert.deepEqual(commons(spec,{...p,rooms:[...p.rooms].reverse()},'original-geometry-only'),[]);
  assert.deepEqual(commons(spec,{...p,walls:[...p.walls,[610,450,56,4]]},'original-geometry-only'),[]);
 }
 assert.ok(!rawHelper.includes('packet')&&!rawHelper.includes('modelId')&&!rawHelper.includes('fetch(')&&!rawHelper.includes('createFloorVisit'));
});
