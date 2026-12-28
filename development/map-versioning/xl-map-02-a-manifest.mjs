// Shadow source manifest. No activation, writes, runtime routing or authority.
import { createHash } from 'node:crypto';
import { metre } from '../../site/city2d-grid.js';
const digest = value => createHash('sha256').update(typeof value === 'string' ? value : JSON.stringify(value)).digest('hex');
const fail = message => { throw new Error(message); };
const unique = (xs, key) => {
  const by = new Map();
  for (const x of xs) {
    const id = key(x);
    if (typeof id !== 'string' || !id || by.has(id)) fail('Missing/duplicate ID: '+id);
    by.set(id,x);
  }
  return by;
};
const point = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
const same = (p,q) => p[0]===q[0] && p[1]===q[1];
function ringArea(ring) {
  if(!Array.isArray(ring)||ring.length<4||!ring.every(point)||!same(ring[0],ring.at(-1))) fail('Invalid closed ring');
  // Translate to local coordinates before computing, avoiding cancellation
  // at national-scale offsets.
  const [ox,oy]=ring[0]; let area=0;
  for(let i=1;i<ring.length;i++) {
    const [x,y]=ring[i-1], [u,v]=ring[i];
    if(same(ring[i-1],ring[i])) fail('Zero-length edge');
    area+=(x-ox)*(v-oy)-(u-ox)*(y-oy);
  }
  if(!Number.isFinite(area)||area===0) fail('Invalid zero/nonfinite area');
  return Math.abs(area/2);
}
export function measurePolygon(geometry,{unitsPerMetre=metre}={}) {
  if(!(unitsPerMetre>0)||!Number.isFinite(unitsPerMetre)) fail('Invalid coordinate scale');
  const parts=geometry?.type==='Polygon'?[geometry.coordinates]:geometry?.type==='MultiPolygon'?geometry.coordinates:null;
  if(!parts?.length) fail('Expected polygon geometry');
  const area=parts.reduce((sum,polygon)=>{
    if(!polygon?.length) fail('Missing exterior ring');
    const exterior=ringArea(polygon[0]), holes=polygon.slice(1).reduce((s,r)=>s+ringArea(r),0);
    if(holes>=exterior) fail('Invalid hole area');
    return sum+exterior-holes;
  },0);
  return area/unitsPerMetre**2;
}
// Requires a producer whose geometry has already passed topology validation.
// Totals are never inferred from a floor count, footprint or sprite.
export function measureBuilding({id,footprint,floors,geometryValidated=false,floorCoverageComplete=false}) {
  if(typeof id!=='string'||!id) fail('Missing stable building ID');
  if(!geometryValidated) return {id,footprintM2:null,grossM2:null,usableM2:null,status:'unverified-geometry'};
  const footprintM2=footprint?measurePolygon(footprint):null;
  if(!Array.isArray(floors)||!floors.length) return {id,footprintM2,grossM2:null,usableM2:null,status:'unknown-floor-coverage'};
  unique(floors,f=>f.id);
  const levels=floors.map(f=>{
    const grossM2=f.geometry?measurePolygon(f.geometry):null;
    const nonUsableM2=f.nonUsableM2??null;
    if(nonUsableM2!==null&&(!Number.isFinite(nonUsableM2)||nonUsableM2<0||grossM2!==null&&nonUsableM2>grossM2)) fail('Invalid nonusable area');
    return {id:f.id,grossM2,usableM2:grossM2===null||nonUsableM2===null?null:grossM2-nonUsableM2};
  });
  const total=key=>levels.some(f=>f[key]===null)?null:levels.reduce((sum,f)=>sum+f[key],0);
  return {id,footprintM2,grossM2:floorCoverageComplete?total('grossM2'):null,usableM2:floorCoverageComplete?total('usableM2'):null,
    suppliedGrossM2:total('grossM2'),suppliedUsableM2:total('usableM2'),levels,status:floorCoverageComplete?'measured-complete-floors':'partial-floor-coverage'};
}
// Administrative shared edge proof: exact endpoints only, no snapping or
// implication of traversability. Multiple edges for one stable district pair
// have a common revision. Missing/unaligned edges remain unverified.
export function readAdministrativeSeams(boundaries) {
  if(boundaries.localFrame!=='XL-KM-SE-1') fail('Unsupported administrative frame');
  const edges=new Map(), pairs=new Map();
  const features=boundaries.features.filter(f=>f.properties.tier==='district');
  for(const f of features) {
    const parts=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.type==='MultiPolygon'?f.geometry.coordinates:fail('Unsupported boundary');
    for(const polygon of parts) for(const ring of polygon) {
      ringArea(ring);
      for(let i=1;i<ring.length;i++) {
        const endpoints=[ring[i-1],ring[i]].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
        const key=JSON.stringify(endpoints), row=edges.get(key)??{endpoints,ids:new Set()};
        if(row.ids.has(f.id)) fail('Duplicate district edge '+f.id);
        row.ids.add(f.id); edges.set(key,row);
      }
    }
  }
  for(const [key,row] of edges) {
    if(row.ids.size>2) fail('Ambiguous administrative seam');
    if(row.ids.size!==2) continue;
    const ids=[...row.ids].sort(), id=JSON.stringify(ids);
    const pair=pairs.get(id)??{districtIds:ids,segments:[]};
    pair.segments.push(key); pairs.set(id,pair);
  }
  return [...pairs.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([id,pair])=>{
    const segments=pair.segments.sort().map(s=>JSON.parse(s));
    return {seamId:id,districtIds:pair.districtIds,segments,revision:digest(segments),scope:'candidate-administrative-exact-edges',navRevision:null};
  });
}
// Existing district IDs are immutable shard IDs. Existing spatial tiles are
// load dependencies, NOT verified shared boundary nodes or legal routes.
export function createMapManifest({regions,boundaries,spatialIndex,ruralIndex,revision}) {
  if(typeof revision!=='string'||!revision) fail('Missing source revision');
  const byRegion=unique(regions,r=>r.id), byBoundary=unique(boundaries.features,f=>f.id);
  const seams=readAdministrativeSeams(boundaries);
  const districts=regions.filter(r=>r.tier==='district').sort((a,b)=>a.id.localeCompare(b.id));
  const cities=regions.filter(r=>r.tier==='city'),states=regions.filter(r=>r.tier==='state');
  if(districts.length!==296||cities.length!==63||states.length!==12) fail('Incomplete national coverage');
  const districtIds=new Set(districts.map(r=>r.id));
  const tiles=unique(spatialIndex,t=>t.tile), rural=unique(ruralIndex,r=>r.district);
  for(const id of rural.keys()) if(!districtIds.has(id)) fail('Unknown rural district '+id);
  const references=new Map(districts.map(d=>[d.id,[]]));
  for(const [tile,row] of tiles) for(const id of new Set(row.areas??[])) {
    if(!byRegion.has(id)) fail('Unknown spatial area '+id);
    if(districtIds.has(id)) references.get(id).push(tile);
  }
  const shards=districts.map(d=>{
    const city=byRegion.get(d.parentId), state=byRegion.get(city?.parentId);
    if(city?.tier!=='city'||state?.tier!=='state') fail('Invalid district lineage '+d.id);
    const f=byBoundary.get(d.id);
    if(f?.properties?.parentId!==city.id||f?.properties?.tier!=='district') fail('Missing district boundary '+d.id);
    const tileIds=references.get(d.id).sort();
    if(!tileIds.length) fail('Missing spatial coverage '+d.id);
    const boundarySeams=seams.filter(s=>s.districtIds.includes(d.id));
    const payload={boundarySeams,shardId:d.id,districtId:d.id,cityId:city.id,stateId:state.id,
      boundary:f.geometry, tileIds, tiles:tileIds.map(id=>tiles.get(id)), ruralAsset:rural.get(d.id)??null};
    return {shardId:d.id,districtId:d.id,cityId:city.id,stateId:state.id,
      candidateBoundaryM2:measurePolygon(f.geometry,{unitsPerMetre:0.001}),tileIds,
      ruralAsset:payload.ruralAsset, digest:digest(payload), geometryRevision:digest(f.geometry),
      navRevision:null, versionScope:'candidate-admin-index', payload};
  });
  const scope={world:'YD',sourceRevision:revision,sourceGeometryVersion:boundaries.version??null,
    stateCount:states.length,cityCount:cities.length,districtCount:districts.length};
  return {...scope,shards,seams,manifestDigest:digest(shards.map(s=>[s.shardId,s.digest]))};
}
export function readMapShard(manifest,shardId,expectedDigest) {
  const shard=manifest.shards.find(s=>s.shardId===shardId);
  if(!shard||shard.digest!==expectedDigest||digest(shard.payload)!==expectedDigest) return null;
  return shard.payload;
}
export function diffMapManifests(base,next) {
  if(base.world!==next.world) fail('World mismatch');
  const prev=unique(base.shards,s=>s.shardId), after=unique(next.shards,s=>s.shardId);
  const changed=[],unchanged=[];
  if(prev.size!==after.size||[...prev.keys()].some(id=>!after.has(id))) fail('Shard ID migration required');
  for(const [id,s] of after) (s.digest===prev.get(id).digest?unchanged:changed).push(id);
  return {changed,unchanged,activationEligible:false};
}

// Candidate planner for source snapshots only. This is not authenticated
// serving state and cannot stage or activate anything. Recompute all derived
// references from supplied manifests rather than trusting caller's summary.
function verifyShadowManifest(m) {
  if(m?.world!=='YD'||typeof m.sourceRevision!=='string'||!m.sourceRevision||
    m.stateCount!==12||m.cityCount!==63||m.districtCount!==296||m.shards?.length!==296)
    fail('Incomplete/unrecognized shadow manifest');
  const index=unique(m.shards,s=>s.shardId), tiles=new Map(), features=[];
  const stateIds=new Set(),cityIds=new Set();
  for(const [id,s] of index) {
    const p=s.payload;
    if(!p||p.shardId!==id||p.districtId!==id||s.districtId!==id||
      p.cityId!==s.cityId||p.stateId!==s.stateId||!p.cityId||!p.stateId||
      s.digest!==digest(p)||s.geometryRevision!==digest(p.boundary)||
      s.navRevision!==null||s.versionScope!=='candidate-admin-index'||
      digest(p.tileIds)!==digest(s.tileIds)||digest(p.ruralAsset)!==digest(s.ruralAsset)||
      p.ruralAsset!==null&&p.ruralAsset?.district!==id||
      measurePolygon(p.boundary,{unitsPerMetre:.001})!==s.candidateBoundaryM2)
      fail('Invalid shadow shard payload '+id);
    stateIds.add(p.stateId);cityIds.add(p.cityId);
    const local=unique(p.tiles,t=>t.tile);
    if(!local.size||digest([...local.keys()].sort())!==digest(p.tileIds)) fail('Missing tile references '+id);
    for(const [tile,row] of local){
      if(!row.areas?.includes(id)) fail('Missing tile ownership reference '+tile);
      const prev=tiles.get(tile);
      if(prev&&digest(prev.row)!==digest(row)) fail('Mismatched shared tile '+tile);
      const holders=prev?.holders??new Set();holders.add(id);
      tiles.set(tile,{row,holders});
    }
    features.push({id,properties:{tier:'district'},geometry:p.boundary});
  }
  if(stateIds.size!==12||cityIds.size!==63) fail('Invalid district coverage');
  if(digest(m.shards.map(s=>[s.shardId,s.digest]))!==m.manifestDigest) fail('Invalid manifest digest');
  for(const [tile,{row,holders}] of tiles) {
    const expected=[...new Set(row.areas.filter(id=>index.has(id)))].sort();
    if(digest(expected)!==digest([...holders].sort())) fail('Incomplete shared tile '+tile);
  }
  const seams=readAdministrativeSeams({localFrame:'XL-KM-SE-1',features});
  if(digest(seams)!==digest(m.seams)) fail('Incomplete/mismatched boundary seams');
  for(const [id,s] of index) if(digest(seams.filter(x=>x.districtIds.includes(id)))!==digest(s.payload.boundarySeams))
    fail('Incorrect shard seam dependencies '+id);
  return {index,tiles};
}
function snapshotPin(m) {
  return {sourceRevision:m.sourceRevision,sourceGeometryVersion:m.sourceGeometryVersion,manifestDigest:m.manifestDigest};
}
function equalPin(a,b) { return a?.sourceRevision===b?.sourceRevision&&a?.sourceGeometryVersion===b?.sourceGeometryVersion&&a?.manifestDigest===b?.manifestDigest; }
export function planMapChange(base,candidate,{expectedBase,declaredDistricts}={}) {
  return planVerifiedMapChange(base,candidate,verifyShadowManifest(base),verifyShadowManifest(candidate),{expectedBase,declaredDistricts});
}
// Only private store-owned snapshots may reuse a verified base incidence index.
function planVerifiedMapChange(base,candidate,verifiedBefore,verifiedAfter,{expectedBase,declaredDistricts}) {
  const before=verifiedBefore.index,after=verifiedAfter.index;
  if(!equalPin(expectedBase,snapshotPin(base))) fail('Stale expected base');
  const delta=diffMapManifests(base,candidate);
  if(!Array.isArray(declaredDistricts)||!declaredDistricts.length||
    new Set(declaredDistricts).size!==declaredDistricts.length) fail('Missing/duplicate declared districts');
  const declared=new Set(declaredDistricts);
  for(const id of declared) if(!before.has(id)) fail('Unknown declared district '+id);
  const changedTiles=new Set(), changedSeams=new Set(), direct=new Set();
  for(const id of delta.changed) {
    const a=before.get(id).payload,b=after.get(id).payload;
    if(a.cityId!==b.cityId||a.stateId!==b.stateId) fail('District lineage migration required');
    if(digest(a.boundary)!==digest(b.boundary)||digest(a.ruralAsset)!==digest(b.ruralAsset)) direct.add(id);
    const compare=(left,right,key,output)=>{
      const l=unique(left,key),r=unique(right,key);
      for(const k of new Set([...l.keys(),...r.keys()]))
        if(!l.has(k)||!r.has(k)||digest(l.get(k))!==digest(r.get(k))) output.add(k);
    };
    compare(a.tiles,b.tiles,x=>x.tile,changedTiles);
    compare(a.boundarySeams,b.boundarySeams,x=>x.seamId,changedSeams);
  }
  // A changed shared tile must be referenced by a declared district in at
  // least one snapshot. It may invalidate other districts' loads, not grant
  // the right to edit those districts' independent geometry/assets.
  for(const id of direct) if(!declared.has(id)) fail('Undeclared direct district change '+id);
  for(const tile of changedTiles) if(![verifiedBefore,verifiedAfter].some(v=>
    [...(v.tiles.get(tile)?.holders??[])].some(id=>declared.has(id)))) fail('Undeclared tile change '+tile);
  // Every seam alteration must involve at least one declared district.
  for(const id of changedSeams) {
    const ids=JSON.parse(id);
    if(!ids.some(x=>declared.has(x))) fail('Undeclared seam change '+id);
  }
  // Dependency districts may be unchanged but still need downstream
  // revalidation if their shared tile or seam is affected. Original nav,
  // parcel/address rights and object mapping are unknown and owner-gated.
  const dependencies=new Set(delta.changed);
  for(const id of declared) {
    dependencies.add(id);
    for(const v of [verifiedBefore,verifiedAfter]) {
      const p=v.index.get(id).payload;
      for(const seam of p.boundarySeams) for(const neighbor of seam.districtIds) dependencies.add(neighbor);
      for(const tile of p.tileIds) for(const other of v.tiles.get(tile).holders) dependencies.add(other);
    }
  }
  const sort=x=>[...x].sort();
  const report={schema:'xl-map-02-shadow-plan-v1',scope:'candidate-admin-index-only',
    base:snapshotPin(base),candidate:snapshotPin(candidate),declaredDistricts:sort(declared),
    directDistrictChanges:sort(direct),changedDistricts:sort(delta.changed),
    unchangedDistricts:sort(delta.unchanged),dependencyValidationDistricts:sort(dependencies),
    changedSharedTiles:sort(changedTiles),changedAdministrativeSeams:sort(changedSeams),
    unresolved:['physical-object-id-mapping','street-and-building-topology','navigation-compatibility',
      'signed-serving-artifacts','formal-address-and-property-rights','owner-approval'],
    activationEligible:false};
  return {...report,planId:digest(report)};
}
export function validateMapChange(plan,base,candidate,{expectedBase}={}) {
  // A fresh base pin by the caller is required each time; plan hashes are
  // integrity checks, not proof of owner authorization or formal approval.
  const computed=planMapChange(base,candidate,{expectedBase,declaredDistricts:plan?.declaredDistricts});
  return validateComputedPlan(plan,computed);
}
function validateComputedPlan(plan,computed) {
  if(digest(plan)!==digest(computed)) fail('Changed plan or candidate');
  return {planId:computed.planId,candidateStructureVerified:true,formalValidationComplete:false,
    activationEligible:false,unresolved:computed.unresolved,validationDigest:digest(computed)};
}

// Bounded process-local shadow content store. No filesystem, network, route,
// production cache, deployment, or mutation of the supplied base. The base
// stays fixed; use a new store for a newly verified source baseline.
export function createShadowMapStore(base,{expectedBase,maxStages=8,maxBytes=64*1024*1024}={}) {
  const baseFrozen=structuredClone(base);
  const verifiedBase=verifyShadowManifest(baseFrozen);
  const basePin=snapshotPin(baseFrozen);
  if(!equalPin(expectedBase,basePin)) fail('Stale shadow store base');
  if(!Number.isSafeInteger(maxStages)||maxStages<1||!Number.isSafeInteger(maxBytes)||maxBytes<1) fail('Invalid store limits');
  const objects=new Map(),requests=new Map(),stages=new Map(),references=new Map();
  let bytes=0;
  const refs=manifest=>manifest.shards.map(s=>({shardId:s.shardId,digest:s.digest}));
  const baseRef={schema:'xl-map-02-shadow-reference-v1',scope:'candidate-admin-index-only',pin:basePin,shards:refs(baseFrozen)};
  const baseReferenceId=digest(baseRef);
  function prepareObjects(manifest) {
    const pending=new Map();let additionalBytes=0;
    for(const shard of manifest.shards) {
      const known=objects.get(shard.digest)??pending.get(shard.digest);
      if(known!==undefined) {
        // verifyShadowManifest has already checked the payload digest.
        // Identical content address is reused, not serialized as an extra copy.
        continue;
      }
      const serialized=JSON.stringify(shard.payload);
      if(digest(serialized)!==shard.digest) fail('Corrupt candidate content');
      additionalBytes+=Buffer.byteLength(serialized,'utf8');
      if(bytes+additionalBytes>maxBytes) fail('Shadow content budget exceeded');
      pending.set(shard.digest,serialized);
    }
    return {pending,additionalBytes};
  }
  function commitObjects({pending,additionalBytes}) {
    for(const [hash,data] of pending) objects.set(hash,data);
    bytes+=additionalBytes;
  }
  commitObjects(prepareObjects(baseFrozen));
  const indexReference=reference=>({reference,byId:new Map(reference.shards.map(s=>[s.shardId,s.digest]))});
  references.set(baseReferenceId,indexReference(baseRef));
  const lookupReference=ref=>references.get(ref)??references.get(stages.get(ref)?.candidateReferenceId);
  const readReference=ref=> {
    const r=lookupReference(ref)?.reference;
    return r?structuredClone(r):null;
  };
  return Object.freeze({
    baseReferenceId,
    // Revalidate current caller-supplied pin even on idempotent replay.
    // The store is shadow-only: no evidence that a source pin is an active
    // serving version or a verified owner approval.
    stageMapChange(plan,candidate,{expectedBase,requestId}={}) {
      if(typeof requestId!=='string'||!requestId.length||requestId.length>128) fail('Invalid shadow request ID');
      if(!equalPin(expectedBase,basePin)) fail('Stale shadow store base');
      // Copy candidate first; never cache a caller-owned mutable manifest.
      candidate=structuredClone(candidate);
      const verifiedCandidate=verifyShadowManifest(candidate);
      const validation=validateComputedPlan(plan,planVerifiedMapChange(baseFrozen,candidate,
        verifiedBase,verifiedCandidate,{expectedBase,declaredDistricts:plan?.declaredDistricts}));
      const candidateReference={schema:'xl-map-02-shadow-reference-v1',scope:'candidate-admin-index-only',pin:snapshotPin(candidate),shards:refs(candidate)};
      const candidateReferenceId=digest(candidateReference);
      const requestDigest=digest({planId:plan.planId,candidateReferenceId,baseReferenceId});
      const prior=requests.get(requestId);
      if(prior) {
        if(prior.requestDigest!==requestDigest) fail('Shadow request ID conflict');
        return structuredClone(prior.receipt);
      }
      const stageId=digest({schema:'xl-map-02-shadow-stage-v1',requestDigest});
      const old=stages.get(stageId);
      if((!old&&stages.size>=maxStages)||requests.size>=maxStages) fail('Shadow stage/request limit exceeded');
      const admission=prepareObjects(candidate);
      const receipt={stageId,requestId,planId:validation.planId,validationDigest:validation.validationDigest,
        baseReferenceId,candidateReferenceId,scope:'candidate-admin-index-only',
        newContentObjects:admission.pending.size,reusedShardCount:candidate.shards.length-admission.pending.size,
        changedDistricts:[...plan.changedDistricts],unchangedDistricts:[...plan.unchangedDistricts],
        rollbackReference:baseReferenceId,activationEligible:false,formalValidationComplete:false};
      // Nothing mutated until all checks and resource limits have passed.
      commitObjects(admission);
      if(!old) stages.set(stageId,{candidateReferenceId});
      if(!references.has(candidateReferenceId)) references.set(candidateReferenceId,indexReference(candidateReference));
      requests.set(requestId,{requestDigest,receipt});
      return structuredClone(receipt);
    },
    readReference,
    readStagedShard(referenceId,shardId,expectedDigest) {
      const reference=lookupReference(referenceId);
      if(!reference||reference.byId.get(shardId)!==expectedDigest) return null;
      const bytes=objects.get(expectedDigest);
      if(bytes===undefined||digest(bytes)!==expectedDigest) return null;
      return JSON.parse(bytes);
    },
    rollbackReference(stageId) {
      // Retrieve immutable base reference only. No active pointer or
      // transaction/data compensation exists in this process-local store.
      return stages.has(stageId)?structuredClone(baseRef):null;
    },
    stats() { return {contentObjects:objects.size,contentBytes:bytes,stages:stages.size,requests:requests.size}; }
  });
}

// One-time validation of a process-local candidate before serving small
// index projections. No formal route, permission, active-version claim or
// per-player metadata. Keep large geometry/tile records at the shard URL
// boundary (here a pure local read), not in every index response.
export function createMapManifestReader(manifest) {
  verifyShadowManifest(manifest);
  const pin=snapshotPin(manifest),world=manifest.world;
  const refs=manifest.shards.map(s=>({
    shardId:s.shardId,districtId:s.districtId,cityId:s.cityId,stateId:s.stateId,
    digest:s.digest,geometryRevision:s.geometryRevision,navRevision:null,
    tileDependencies:[...s.payload.tileIds],
    seamDependencies:s.payload.boundarySeams.map(x=>({seamId:x.seamId,revision:x.revision})),
    ruralAsset:s.ruralAsset===null?null:{asset:s.ruralAsset.asset,sha256:s.ruralAsset.sha256,bytes:s.ruralAsset.bytes}
  }));
  const index=new Map(refs.map(s=>[s.shardId,s]));
  // Cache serialized payload once to protect local snapshot from mutation.
  const payloads=new Map(manifest.shards.map(s=>[s.shardId,JSON.stringify(s.payload)]));
  const base={schema:'xl-map-02-shadow-index-v1',scope:'candidate-admin-index-only',world,pin,
    stateCount:12,cityCount:63,districtCount:296,activationEligible:false};
  function matches(query) {
    return query?.world===world&&query.revision===pin.sourceRevision&&query.manifestDigest===pin.manifestDigest;
  }
  return Object.freeze({
    readMapManifest(query) {
      if(!matches(query)) return null;
      const districtId=query.districtId??null;
      const selected=districtId===null?refs:index.has(districtId)?[index.get(districtId)]:null;
      return selected?structuredClone({...base,districtId,selectedCount:selected.length,shards:selected}):null;
    },
    readMapShard(query) {
      if(!matches(query)||!index.has(query.shardId)) return null;
      const shard=index.get(query.shardId);
      if(shard.digest!==query.digest) return null;
      const data=payloads.get(query.shardId);
      return digest(data)===shard.digest?JSON.parse(data):null;
    }
  });
}
// Convenience one-shot reader for tooling. Reuse createMapManifestReader for
// repeated local index/shard calls; don't repeatedly validate the whole input.
export function readMapManifest(manifest,query) {
  return createMapManifestReader(manifest).readMapManifest(query);
}
