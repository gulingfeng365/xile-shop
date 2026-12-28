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
