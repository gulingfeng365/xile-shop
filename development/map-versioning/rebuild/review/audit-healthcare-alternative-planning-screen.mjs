// Static planning-geometry comparison only. No assigned land, game, replacement map or rights.
// Usage: node audit-healthcare-alternative-planning-screen.mjs SIGNED_ARCHIVE_ROOT ORIGINAL_PLANNING_ROOT FIT_PROOF_ROOT
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import assert from 'node:assert/strict';
const [archive,planning,fitRoot]=process.argv.slice(2);assert.ok(archive&&planning&&fitRoot);
const here=new URL('./evidence/healthcare-catalogue-alternative-planning-screen-v1/',import.meta.url),manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',here),'utf8'));
const utf=s=>Buffer.from(s,'utf8'),sha=b=>crypto.createHash('sha256').update(b).digest('hex'),raw=(p,h)=>{const b=fs.readFileSync(p);assert.equal(sha(b),h,p);return b.toString('utf8')};
const gitBlob=(b)=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const originalBlob=(file)=>{const b=fs.readFileSync(path.join(planning,file));assert.equal(gitBlob(b),manifest.originalWorldBlobs[file],file);return b.toString('utf8')};
assert.equal(manifest.canonicalRowsSHA,'1746266f2b528621f9ba8303731ed97c18b35f4876a10557e9486a823688a58e');assert.equal(manifest.canonicalMainSourceRowsSHA,'b21b8de395ae2ff665e11cc430e148b3f6b8bb731bd5db422a282252f98d49ce');
const f=JSON.parse(raw(path.join(fitRoot,'manifest.json'),manifest.sourceFit.manifestSHA)),fit=[];
for(const p of f.parts){const r=raw(path.join(fitRoot,p.file),p.sha);assert.equal(utf(r).length,p.bytes);const d=JSON.parse(r);assert.equal(d.rows.length,p.rows);fit.push(...d.rows)}
assert.equal(sha(utf(JSON.stringify(fit)+'\n')),manifest.sourceFit.canonicalPackedRowsSHA);const fitRows=fit.map(r=>Object.fromEntries(f.rowColumns.map((k,i)=>[k,r[i]])));assert.equal(fitRows.length,1159);
assert.ok(fitRows.every(q=>q.retainOriginalClinic&&q.actualNewSite===null&&q.actualLandExpansionAuthority===null));
const x={};for(const[k,h]of Object.entries(manifest.originalCodeSHA))x[k]=raw(path.join(archive,k),h);
const grid=x['site/city2d-grid.js'],nation=x['site/city2d-nation-data.js'],worldRaw={};
for(const [file,h]of Object.entries(manifest.originalWorldRawSHA)){worldRaw[file]=originalBlob(file);assert.equal(sha(utf(worldRaw[file])),h,file)}
const footprintLines=originalBlob('design/world/settlement-footprints.geojson').split(/\r?\n/),settlementLines=originalBlob('design/world/settlements.json').split(/\r?\n/);
const mainRows=[];
for(const p of manifest.sourceParts){const r=raw(new URL(p.file,here),p.sha);assert.equal(utf(r).length,p.bytes);const d=JSON.parse(r);assert.equal(d.rows.length,p.rows);mainRows.push(...d.rows)}
assert.equal(sha(utf(JSON.stringify(mainRows)+'\n')),manifest.canonicalMainSourceRowsSHA);
const main=new Map();for(const r of mainRows){const q=Object.fromEntries(manifest.sourceLineColumns.map((k,i)=>[k,r[i]]));assert.equal(footprintLines[q.line-1],q.footprintRaw);assert.equal(settlementLines[q.line-1],q.settlementRaw);assert.equal(sha(utf(q.footprintRaw)),q.footprintSHA);assert.equal(sha(utf(q.settlementRaw)),q.settlementSHA);
 const parse=s=>JSON.parse(s.trim().replace(/,$/,'')),p=parse(q.footprintRaw),v=parse(q.settlementRaw);assert.equal(p.id,q.settlement);assert.equal(v.id,q.settlement);assert.equal(p.properties.districtId,q.district);assert.equal(v.districtId,q.district);assert.equal(v.cityId,q.city);assert.equal(q.settlement,q.city+'/main/0001');assert.ok(!main.has(q.district));main.set(q.district,{...q,geometry:p.geometry,center:v.center,areaKm2:v.areaKm2})}
assert.equal(main.size,61);
const admin=new Map(JSON.parse(worldRaw['design/world/administrative-boundaries.geojson']).features.map(p=>[p.properties.id,p]));
const originalMap=path.join(archive,'development/map-versioning/rebuild/rail-map'),originalManifest=JSON.parse(raw(path.join(originalMap,'manifest.json'),manifest.originalManifestSHA));assert.equal(originalManifest.districts.length,296);
const {seats,routes}=Function(nation.replace(/^export /gm,"")+"\nreturn {seats,routes}")();const unwrap=s=>s.replace(/^import[^\n]*\n/gm,"").replace(/^export /gm,"");const g=Function("seats","globalThis",unwrap(grid)+"\nreturn {metre,localLane,streetInset,streetTop,streetRow,pixelsPerKm,across,deep,blockKey}") (seats,{process:{env:{CITY_NATIONAL:"1"}}});const b=Function(...Object.keys(g),unwrap(x["site/city2d-rebuild-block.js"])+"\nreturn {layoutBlock,streetRect,streetX,streetY,contains,overlaps,directions,lane,parkingDepth,parkingLength,walkLine,verge,pitch,rowDepth,sideSetback,rearGap,frontSetback}")(...Object.values(g));const c=Function("TextEncoder",...Object.keys(g),...Object.keys(b),unwrap(x["site/city2d-map-contract.js"])+"\nreturn {buildingPrefix,requireId}") (class{encode(s){return utf(s)}},...Object.values(g),...Object.values(b));const source=x["site/city2d-rebuild-district.js"],d=Function(...Object.keys(g),...Object.keys(b),...Object.keys(c),unwrap(source.slice(0,source.indexOf("export function checkDistrictHeader")))+"\nreturn {readBlock}")(...Object.values(g),...Object.values(b),...Object.values(c));const s=Function("metre",unwrap(x["site/city2d-rebuild-services.js"])+"\nreturn {serviceShell,serviceFloor}") (g.metre);

const land=x["development/map-versioning/rebuild/land.mjs"],surfaceCode=land.slice(land.indexOf("const worldPoint="),land.indexOf("function protectedJunctions")).replace(/^export /gm,"");
const surf=Function("pixelsPerKm","overlaps",surfaceCode+";return {surface,touches}")(g.pixelsPerKm,b.overlaps);
const hydrology=JSON.parse(worldRaw["design/world/hydrology.json"]),transport=JSON.parse(worldRaw["design/world/transport-network.json"]);
const sourceConstraints=land.slice(land.indexOf("export function siteConstraints"),land.indexOf("// The interior is owned by one block.")).replace(/^export /gm,"");
// Deliberate, explicit PARTIAL ORIGINAL TERRAIN ONLY: no original fixed
// junction owner or separate native railAxes have been certified in this run.
const partialTerrain=Function("protectedJunctions","railAxes","routes","seats","pixelsPerKm","metre","worldPoint","touches","across","deep","blockKey",sourceConstraints+";return siteConstraints")(()=>new Set(),[],routes,seats,g.pixelsPerKm,g.metre,([x,y])=>[x*g.pixelsPerKm,y*g.pixelsPerKm],surf.touches,g.across,g.deep,g.blockKey)(hydrology,transport);

const ck=(ok,msg)=>{if(!ok)throw Error(msg)},shell=s.serviceShell('hospital-outpatient-and-ward',{use:'healthcare',levels:3,programLevels:3}),R=800*g.metre;
function scan(raw,ref,rows,main,admin){
 const bytes=utf(raw);ck(bytes.length===ref.bytes&&sha(bytes)===ref.digest,ref.id+' raw mismatch');
 const shard=JSON.parse(raw);ck(shard.district===ref.id&&main.district===ref.id&&admin.properties.id===ref.id,ref.id+' scope mismatch');
 const shape=surf.surface(main.geometry),district=surf.surface(admin.geometry),occupied=new Set(),edges=new Set();
 const key=(i,j)=>i*30000+j;
 for(const p of shard.places)for(const[i,j,nx,ny]of p.blocks)for(let y=j;y<j+ny;y++)for(let x=i;x<i+nx;x++)occupied.add(key(x,y));
 const putEdge=q=>{if(Array.isArray(q)&&q.length>=3&&q.slice(0,3).every(Number.isSafeInteger)&&[0,1].includes(q[2]))edges.add(q.slice(0,3).join(','));else throw Error('unknown original public edge')};
 for(const e of shard.footways?.roads??[])putEdge(e);
 for(const e of shard.footways?.bridges??[])putEdge(e.edge);
 for(const e of shard.metro?.links??[])putEdge(e);
 // Conservative protection of explicit signed ground/rail projections
 // from this shard only. This is NOT a complete owner/foundation/route fence.
 const nearX0=Math.min(...rows.map(r=>r.old[3][0]))-R-4*840,nearX1=Math.max(...rows.map(r=>r.old[3][0]))+R+4*840,nearY0=Math.min(...rows.map(r=>r.old[3][1]))-R-4*720,nearY1=Math.max(...rows.map(r=>r.old[3][1]))+R+4*720;
 const protection=new Set(),pad=8;let pathCount=0,rectCount=0,unknownProjection=0;
 function protectRectRange(x0,y0,x1,y1,hit){
  x0=Math.max(x0,nearX0);x1=Math.min(x1,nearX1);y0=Math.max(y0,nearY0);y1=Math.min(y1,nearY1);if(x0>x1||y0>y1)return;
  const i0=Math.max(0,Math.floor((x0-420)/840)-1),i1=Math.min(20827,Math.floor((x1-420)/840)+1),j0=Math.max(0,g.streetRow(y0)-1),j1=Math.min(22899,g.streetRow(y1)+1);
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const [x,y,w,h]=b.streetRect(i,j,1,1);if(hit(x,y,x+w,y+h))protection.add(key(i,j))}
 }
 const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
 function protectPath(path){if(path==null)return;if(!Array.isArray(path)||!path.length||!path.every(point)){unknownProjection++;return}
  pathCount++;
  for(let k=1;k<path.length;k++){const a=path[k-1],z=path[k];protectRectRange(Math.min(a[0],z[0])-pad,Math.min(a[1],z[1])-pad,Math.max(a[0],z[0])+pad,Math.max(a[1],z[1])+pad,(x,y,right,bottom)=>surf.touches(a,z,x-pad,y-pad,right+pad,bottom+pad))}
 }
 function protectRect(q){if(q==null)return;if(!Array.isArray(q)||q.length!==4||!q.every(Number.isFinite)||q[2]<=0||q[3]<=0){unknownProjection++;return}
  rectCount++;protectRectRange(q[0]-pad,q[1]-pad,q[0]+q[2]+pad,q[1]+q[3]+pad,(x,y,r,bottom)=>b.overlaps(q,[x,y,r-x,bottom-y],pad))
 }
 for(const line of shard.metro?.lines??[]){protectPath(line.track);protectPath(line.returnTrack);
  for(const station of line.stations??[]){protectRect(station.rect);protectPath(station.access);protectPath(station.returnAccess);
   for(const t of station.transfers??[]){if(point(station.shaft)&&point(t.shaft)&&(!t.via||Array.isArray(t.via)&&t.via.every(point)))protectPath([station.shaft,...(t.via??[]),t.shaft]);else unknownProjection++}
   for(const e of station.exits??[]){protectRect(e.rect);protectPath(e.access);protectPath(e.returnAccess)}
  }
 }
 for(const terminal of shard.metro?.terminals??[]){protectRect(terminal.rect);for(const a of terminal.anchors??[]){protectPath(a.path);protectPath(a.returnPath)}}
 const cache=new Map(),witnesses=new Set(),out=[];let tested=0,reasons={occupied:0,originalPublicEdge:0,knownSignedProjection:0,partialOriginalTerrain:0,mainPolygon:0,districtBoundary:0,nativeGeometry:0,possible:0};
 function block(i,j,nx,ny){
  const name=[i,j,nx,ny].join(',');if(cache.has(name))return cache.get(name);
  let val=null;const nope=r=>{reasons[r]++;cache.set(name,null);return null};tested++;
  if(i<0||i+nx>=20829||j<0||j+ny>=22901)return nope('districtBoundary');
  for(let y=j;y<j+ny;y++)for(let x=i;x<i+nx;x++)if(occupied.has(key(x,y)))return nope('occupied');
  for(let y=j;y<j+ny;y++)for(let x=i;x<i+nx;x++)if(protection.has(key(x,y)))return nope('knownSignedProjection');
  // Original explicit street/bridge/metro edges crossing the interior cannot
  // be replaced by a new block. Boundary street edges remain present.
  for(let y=j+1;y<j+ny;y++)for(let x=i;x<i+nx;x++)if(edges.has([x,y,0].join(',')))return nope('originalPublicEdge');
  for(let x=i+1;x<i+nx;x++)for(let y=j;y<j+ny;y++)if(edges.has([x,y,1].join(',')))return nope('originalPublicEdge');
  const r=b.streetRect(i,j,nx,ny);
  if(!partialTerrain.terrainClear(r))return nope('partialOriginalTerrain');
  if(!shape.contains(r))return nope('mainPolygon');
  if(!district.contains([r[0]-420,r[1]-440,r[2]+840,r[3]+880]))return nope('districtBoundary');
  const axis=nx<ny,one=[{id:'geometry-only',district:ref.id,spec:shell}],gates=[];
  try{for(const side of [0,1]){const native=b.layoutBlock(r,axis,side?[]:one,side?one:[]);const lot=native.lots[0];gates.push({facing:lot.facing,point:lot.point,rect:lot.rect,parcel:lot.parcel})}}
  catch(e){return nope('nativeGeometry')}
  val={q:[i,j,nx,ny],gates};reasons.possible++;cache.set(name,val);return val;
 }
 for(const row of rows){
  ck(row.settlement===main.settlement&&row.district===ref.id,row.id);
  const [x,y]=row.old[3],loI=Math.floor((x-R-420)/840)-3,hiI=Math.floor((x+R-420)/840)+1,loJ=g.streetRow(y-R)-3,hiJ=g.streetRow(y+R)+1;
  let count=0,nearest=[],min=null;const found=new Set();
  for(let j=loJ;j<=hiJ;j++)for(let i=loI;i<=hiI;i++)for(const [nx,ny]of [[3,2],[2,3]]){
    const c=block(i,j,nx,ny);if(!c)continue;
    const distances=c.gates.map(z=>({facing:z.facing,point:z.point,rect:z.rect,parcel:z.parcel,distanceU:Math.hypot(z.point[0]-x,z.point[1]-y)})).sort((a,b)=>a.distanceU-b.distanceU);
    const g0=distances[0];if(g0.distanceU>R)continue;
    const qk=c.q.join(',');if(found.has(qk))continue;found.add(qk);count++;witnesses.add(qk);
    const v={q:c.q,...g0};if(min==null||v.distanceU<min)min=v.distanceU;nearest.push(v);nearest.sort((a,b)=>a.distanceU-b.distanceU||a.q[0]-b.q[0]||a.q[1]-b.q[1]||a.q[2]-b.q[2]);if(nearest.length>3)nearest.pop();
  }
  out.push({district:ref.id,id:row.id,originalDoor:row.old[3],settlement:row.settlement,independentOriginalFootprintEmptyBlockUpperBound:count,nearestComparison:nearest,nearestStraightLineM:min==null?null:min/g.metre,actualSameDistrictRoadPath:null,partialOriginalRoadRiverLakeAirportAndIntercityRailTerrainApplied:true,actualOriginalLandIndexConstraintClear:null,unifiedOtherOwnerInventory:null,actualAssignableLand:null,actualLandRight:null,actualNewSite:null,actualCapacity:null,mayReserve:false,maySign:false});
 }
 return {district:ref.id,rawSHA:ref.digest,rawBytes:ref.bytes,mainSourceLine:main.line,mainFootprintSHA:main.footprintSHA,mainSettlementSHA:main.settlementSHA,signedOccupiedCells:occupied.size,explicitOriginalRoadEdges:edges.size,knownSignedProjectionPaths:pathCount,knownSignedProjectionRects:rectCount,unknownProjectionShapes:unknownProjection,knownSignedProjectionBlockedCells:protection.size,distinctBlocksTested:tested,reasons,distinctPossibleComparisonBlocks:witnesses.size,rows:out};
}

const groups=new Map();for(const q of fitRows){if(!groups.has(q.district))groups.set(q.district,[]);groups.get(q.district).push(q)}const docs=[];
for(const ref of originalManifest.districts.filter(r=>groups.has(r.id))){const body=raw(path.join(originalMap,'districts',ref.id+'.json'),ref.digest);docs.push(scan(body,ref,groups.get(ref.id),main.get(ref.id),admin.get(ref.id)))}
assert.equal(docs.length,61);assert.deepEqual(docs.map(({rows,...r})=>({...r,rows:rows.length})),manifest.districtProof);
const rows=docs.flatMap(d=>d.rows);
for(const r of rows){r.partialScreenIndependentlyPassingBlockCount=r.independentOriginalFootprintEmptyBlockUpperBound;delete r.independentOriginalFootprintEmptyBlockUpperBound;r.comparisonGeometryNotReserved=true;r.fullOriginalFixedJunctionsApplied=false;r.fullOriginalRailAxesApplied=false;r.actualOriginalLandCellOutsideExpansionSearch=null;r.actualFormalNewSiteApproval=null;}
assert.equal(rows.length,1159);assert.ok(rows.every(r=>r.partialScreenIndependentlyPassingBlockCount>0&&r.actualNewSite===null&&r.actualAssignableLand===null&&r.actualSameDistrictRoadPath===null&&r.actualOriginalLandIndexConstraintClear===null&&r.mayReserve===false&&r.maySign===false));
const packed=rows.map(r=>manifest.rowColumns.map(k=>r[k])),durable=[];
for(const p of manifest.parts){const s=raw(new URL(p.file,here),p.sha);assert.equal(utf(s).length,p.bytes);const v=JSON.parse(s);assert.equal(v.rows.length,p.rows);durable.push(...v.rows)}
assert.deepEqual(packed,durable);assert.equal(sha(utf(JSON.stringify(packed)+'\n')),manifest.canonicalRowsSHA);
const first=originalManifest.districts.find(r=>groups.has(r.id)),body=raw(path.join(originalMap,'districts',first.id+'.json'),first.digest),rr=groups.get(first.id),mm=main.get(first.id),aa=admin.get(first.id);
assert.throws(()=>scan(body+' ',first,rr,mm,aa),/raw mismatch/);
assert.throws(()=>scan(body,first,rr,{...mm,district:'wrong'},aa),/scope mismatch/);
assert.throws(()=>scan(body,first,rr,mm,{...aa,properties:{...aa.properties,id:'wrong'}}),/scope mismatch/);
assert.throws(()=>scan(body,first,[{...rr[0],settlement:'wrong'},...rr.slice(1)],mm,aa),new RegExp(rr[0].id));
console.log(JSON.stringify({sourceOnly:true,mayReserve:false,maySign:false,authorizesWrite:false,oldClinics:1159,partialGeometryWitnessRows:1159,actualAssignableLandCount:null,actualFormalNewSites:0,actualFormalNewBeds:0,canonicalRowsSHA:manifest.canonicalRowsSHA,negatives:4}));
