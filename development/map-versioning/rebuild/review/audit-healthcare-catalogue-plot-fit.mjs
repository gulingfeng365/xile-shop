// Static fictional map geometry / original compressed block reader only.
// No game, map replacement, titles, formal capacities or writes.
// Usage: node review/audit-healthcare-catalogue-plot-fit.mjs ORIGINAL_ARCHIVE_ROOT HEALTHCARE_V2_EVIDENCE_ROOT ORIGINAL_2769_TOPOLOGY_JSON
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import assert from 'node:assert/strict';
const [archive,priorRoot,topologyPath]=process.argv.slice(2);
assert.ok(archive&&priorRoot&&topologyPath,'supply the exact pinned original archive and prior source proofs');
const here=new URL('./evidence/healthcare-catalogue-existing-plot-fit-v1/',import.meta.url),manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',here),'utf8'));
const utf=s=>Buffer.from(s,'utf8'),sha=x=>crypto.createHash('sha256').update(x).digest('hex'),raw=(p,h)=>{const bytes=fs.readFileSync(p);assert.equal(sha(bytes),h,p);return bytes.toString('utf8')};
assert.equal(manifest.canonicalPackedRowsSHA,'bfc31de42f0e9af67e1bfa73ab1d094670c11532072c47982e466a385ae15d7e');
const q=JSON.parse(raw(path.join(priorRoot,'manifest.json'),manifest.healthcareCatalogue.manifestSHA)),prior=[];
for(const p of q.parts){const r=raw(path.join(priorRoot,p.file),p.sha);assert.equal(utf(r).length,p.bytes);const d=JSON.parse(r);assert.equal(d.rows.length,p.rows);prior.push(...d.rows)}
assert.equal(sha(utf(JSON.stringify(prior)+'\n')),manifest.healthcareCatalogue.canonicalRowsSHA);
const candidates=prior.filter(q=>q[23]!==q[4]);assert.equal(candidates.length,1159);
assert.ok(candidates.every(q=>q[4]==='clinic'&&q[23]==='hospital-outpatient-and-ward'));
const priorById=new Map(candidates.map(q=>[q[0]+'\0'+q[1],q]));assert.equal(priorById.size,1159);
const topology=JSON.parse(raw(topologyPath,manifest.prior2769.topologyVetoSHA)),rail=new Set(topology.map(x=>x.district));assert.equal(rail.size,263);
const originalMap=path.join(archive,'development/map-versioning/rebuild/rail-map'),originalManifest=JSON.parse(raw(path.join(originalMap,'manifest.json'),manifest.originalManifestSHA));assert.equal(originalManifest.districts.length,296);
const x={};for(const [k,h]of Object.entries(manifest.sourceSHA))x[k]=raw(path.join(archive,k),h);
const grid=x['site/city2d-grid.js'],nation=x['site/city2d-nation-data.js'];
const seats=Function(nation.replace(/^export /gm,"")+"\nreturn seats")();const unwrap=s=>s.replace(/^import[^\n]*\n/gm,"").replace(/^export /gm,"");const g=Function("seats","globalThis",unwrap(grid)+"\nreturn {metre,localLane,streetInset,streetTop,pixelsPerKm}") (seats,{process:{env:{CITY_NATIONAL:"1"}}});const b=Function(...Object.keys(g),unwrap(x["site/city2d-rebuild-block.js"])+"\nreturn {layoutBlock,streetRect,contains,overlaps,directions,lane,parkingDepth,parkingLength,walkLine,verge,pitch,rowDepth,sideSetback,rearGap,frontSetback}")(...Object.values(g));const c=Function("TextEncoder",...Object.keys(g),...Object.keys(b),unwrap(x["site/city2d-map-contract.js"])+"\nreturn {buildingPrefix,requireId}") (class{encode(s){return utf(s)}},...Object.values(g),...Object.values(b));const source=x["site/city2d-rebuild-district.js"],d=Function(...Object.keys(g),...Object.keys(b),...Object.keys(c),unwrap(source.slice(0,source.indexOf("export function checkDistrictHeader")))+"\nreturn {readBlock}")(...Object.values(g),...Object.values(b),...Object.values(c));const s=Function("metre",unwrap(x["site/city2d-rebuild-services.js"])+"\nreturn {serviceShell,serviceFloor}") (g.metre);

const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ck=(v,m)=>{if(!v)throw Error(m)};
const shell=s.serviceShell("hospital-outpatient-and-ward",{use:"healthcare",levels:3,programLevels:3});
const rowGeom=(q)=>[q.id,q.facing,q.rect,q.parcel,q.point,q.threshold,q.sidewalk,q.corner,q.approach,q.bays];
const retainGeom=(q)=>[q.id,q.facing,q.parcel,q.point,q.threshold,q.sidewalk,q.corner,q.approach,q.bays];
function scan(raw,ref,rows){
 const bytes=utf(raw);ck(bytes.length===ref.bytes&&sha(bytes)===ref.digest,ref.id+" raw mismatch");
 const shard=JSON.parse(raw);ck(shard.district===ref.id,ref.id);const wanted=new Map(rows.map(q=>[-q[2]-1,q]));const seen=new Set(),out=[];
 for(const p of shard.places)for(const r of p.blocks){
 const hits=[...r[5],...r[6]].filter(code=>wanted.has(code));if(!hits.length)continue;
 const block=d.readBlock(shard,p,r);
 for(const code of hits){
  const q=wanted.get(code),i=-code-1,[id,idx,name]=shard.legacy[i],lot=block.lots.find(l=>l.id===id);
  ck(!seen.has(id)&&q[1]===id&&q[3]===name&&q[5]===p.id&&lot&&lot.spec.type==="clinic"&&lot.spec.levels===q[6]&&lot.spec.frontage===q[7]&&lot.spec.depth===q[8]&&lot.spec.grossM2===q[9],id+" proof mismatch");seen.add(id);
  const horizontal=lot.facing==="N"||lot.facing==="S",front=shell.frontage,depth=shell.depth,[tx,ty]=lot.threshold;
  let anchor;if(lot.facing==="N")anchor=[tx-front/2,ty,front,depth];if(lot.facing==="S")anchor=[tx-front/2,ty-depth,front,depth];if(lot.facing==="W")anchor=[tx,ty-front/2,depth,front];if(lot.facing==="E")anchor=[tx-depth,ty-front/2,depth,front];
  const [px,py,pw,ph]=lot.parcel,required=anchor.slice();
  if(horizontal){required[0]-=g.metre/2;required[2]+=g.metre;if(lot.facing==="S")required[1]-=b.rearGap;required[3]+=b.rearGap}
  else{required[1]-=g.metre/2;required[3]+=g.metre;if(lot.facing==="E")required[0]-=b.rearGap;required[2]+=b.rearGap}
  // Positive overflow is the missing parcel margin from the original threshold, not an area entitlement.
  const overflow=[Math.max(0,px-required[0]),Math.max(0,py-required[1]),Math.max(0,required[0]+required[2]-px-pw),Math.max(0,required[1]+required[3]-py-ph)];
  const fixed=[...block.roads,...block.walks,...block.crossings,...block.aprons],other=block.lots.filter(l=>l.id!==id);
  const directSurfaces=fixed.filter(x=>b.overlaps(x,anchor)).length;
  const neighborParcel=other.filter(l=>b.overlaps(l.parcel,required)).map(l=>l.id);
  const neighborSolid=other.filter(l=>b.overlaps(l.rect,anchor)).map(l=>l.id);
  const otherAccess=other.filter(l=>b.overlaps(l.approach,anchor)||l.bays.some(z=>b.overlaps(z,anchor))).map(l=>l.id);
  const ownBay=lot.bays.some(z=>b.overlaps(z,anchor)),station=block.stations??[],stationHit=station.filter(z=>b.overlaps(z.rect,required,8)).map(z=>z.id);
  const host=station.filter(z=>z.plotId===id).map(z=>z.id);
  const anchored=overflow.every(v=>v===0)&&!directSurfaces&&!neighborParcel.length&&!neighborSolid.length&&!otherAccess.length&&!ownBay&&!stationHit.length&&!host.length;
  // Re-read the exact native compact block with only the candidate's design
  // replaced; no actual map data is written. This reveals what native row
  // repacking would really move, even when an anchored rectangle fits.
  const spec={...shell,levels:Math.max(lot.spec.levels,shell.levels),capacity:{...shell.capacity}},legacy=shard.legacy.slice();legacy[i]=[id,shard.specs.length,...shard.legacy[i].slice(2)];
  let native=null,nativeError=null;
  try{const newer=d.readBlock({...shard,legacy,specs:[...shard.specs,spec]},p,r),nl=newer.lots.find(l=>l.id===id),moved=other.filter(l=>!same(rowGeom(l),rowGeom(newer.lots.find(z=>z.id===l.id)))).map(l=>l.id);native={newRect:nl.rect,oldHostGeometryEqual:same(retainGeom(lot),retainGeom(nl)),otherChanged:moved,stationGeometryEqual:same(station,newer.stations??[]),fixedSurfacesEqual:same(fixed,[...newer.roads,...newer.walks,...newer.crossings,...newer.aprons]),sameSerialEnd:newer.end===block.end};native.exact=native.oldHostGeometryEqual&&!moved.length&&native.stationGeometryEqual&&native.fixedSurfacesEqual&&native.sameSerialEnd&&same(nl.rect,anchor)&&anchored;
  }catch(e){nativeError=String(e.message)}
  out.push({district:ref.id,id,ordinal:i,name,settlement:p.id,block:[...r.slice(0,5),r[7]],slot:block.lots.indexOf(lot),sourceSpec:idx,old:[lot.facing,lot.rect,lot.parcel,lot.point,lot.threshold,lot.sidewalk,lot.corner,lot.approach,lot.bays,lot.spec.levels],oldSpecSHA:sha(utf(JSON.stringify(lot.spec))),anchor,required,overflow,parcelM2:pw*ph/g.metre**2,requiredParcelEnvelopeM2:required[2]*required[3]/g.metre**2,widthAvailable:horizontal?pw:ph,depthAvailable:horizontal?ph:pw,neighborParcel,neighborSolid,otherAccess,ownBay,directSurfaces,host,stationHit,native,nativeError,anchored,status:native?.exact?"native-no-movement-geometry-only":anchored?"anchored-explicit-geometry-owner-required":"insufficient-existing-plot-or-protected-overlap"});
 }
 }
 ck(seen.size===rows.length,ref.id+" missing "+seen.size+"/"+rows.length);return {id:ref.id,rawSHA:ref.digest,rawBytes:ref.bytes,rows:out.sort((a,b)=>a.ordinal-b.ordinal)};
}

const groups=new Map();for(const r of candidates){if(!groups.has(r[0]))groups.set(r[0],[]);groups.get(r[0]).push(r)}assert.equal(groups.size,61);
const docs=[];for(const ref of originalManifest.districts.filter(x=>groups.has(x.id))){const body=raw(path.join(originalMap,'districts',ref.id+'.json'),ref.digest);docs.push(scan(body,ref,groups.get(ref.id)))}
assert.equal(docs.length,61);assert.equal(docs.reduce((a,b)=>a+b.rawBytes,0),22992970);assert.deepEqual(docs.map(r=>({id:r.id,sha:r.rawSHA,bytes:r.rawBytes,count:r.rows.length})),manifest.allDistrictPins);
const rows=docs.flatMap(d=>d.rows);
for(const row of rows){
 const original=priorById.get(row.district+'\0'+row.id);assert.ok(original);
 row.originalGrossM2=original[9];row.priorTopologyVeto=rail.has(row.district);row.workingProgrammeCandidateOnly=original[23];row.currentSignedType=original[4];row.retainOriginalClinic=true;row.actualLandExpansionAuthority=null;row.actualNewSite=null;row.actualCapacity=null;row.minProgrammeTotalGrossAreaOnly=row.originalGrossM2>=1348*476*3/576;row.futureDesignGate=row.host.length||row.stationHit.length?"preserve-original-station-host-and-gate; alternative-site-only-after-real-owner":"no-existing-plot-fit; separately verified new parcel-or-annex required";
 row.minimumParcelWidthU=1372;row.minimumParcelDepthU=536;row.additionalParcelWidthU=1372-row.widthAvailable;row.additionalParcelDepthU=Math.max(0,536-row.depthAvailable);row.proposedNativeGeometry=null;row.actualSignedChild=null;row.formalWriteAuthorized=false;
}
const packed=rows.map(r=>manifest.rowColumns.map(k=>r[k])),durable=[];
for(const p of manifest.parts){const r=raw(new URL(p.file,here),p.sha);assert.equal(utf(r).length,p.bytes);const d=JSON.parse(r);assert.equal(d.rows.length,p.rows);durable.push(...d.rows)}
assert.deepEqual(packed,durable);assert.equal(sha(utf(JSON.stringify(packed)+'\n')),manifest.canonicalPackedRowsSHA);
assert.equal(rows.length,1159);assert.ok(rows.every(r=>r.overflow.some(x=>x>0)&&r.neighborSolid.length&&r.neighborParcel.length&&r.widthAvailable<1372&&r.parcelM2<1372*536/576&&!r.anchored&&!r.native&&r.proposedNativeGeometry===null));
assert.equal(rows.filter(r=>r.nativeError==='frontage overbooked').length,910);assert.equal(rows.filter(r=>r.nativeError==='invalid block depth').length,249);
assert.equal(rows.filter(r=>r.directSurfaces).length,787);assert.equal(rows.filter(r=>r.host.length).length,8);assert.equal(rows.filter(r=>r.stationHit.length).length,4);assert.equal(rows.filter(r=>r.priorTopologyVeto).length,847);
assert.equal(rows.filter(r=>r.minProgrammeTotalGrossAreaOnly).length,155);
const first=originalManifest.districts.find(r=>groups.has(r.id)),body=raw(path.join(originalMap,'districts',first.id+'.json'),first.digest),r=groups.get(first.id);
assert.throws(()=>scan(body+' ',first,r),/raw mismatch/);
assert.throws(()=>scan(body,first,[[...r[0].slice(0,5),'bad',...r[0].slice(6)],...r.slice(1)]),/proof mismatch/);
assert.throws(()=>scan(body,first,[...r,r[0]]),/missing/);
console.log(JSON.stringify({sourceOnly:true,maySign:false,mayActivate:false,authorizesWrite:false,originalRows:1159,exactCurrentPlotFit:0,actualNewLand:null,actualOperatingCapacity:null,negative:3,canonicalPackedRowsSHA:manifest.canonicalPackedRowsSHA}));
