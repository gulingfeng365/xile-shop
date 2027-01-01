// Source-only proposed XL-MAP-02 signed special-floor extension.
// NO live manifest, map geometry, position, room, collision, permission or
// storey changes. No route/mount. Existing v1 contract remains untouched.
// The map publisher and actual floor/collision owner must authorize the
// new signed extension together before any real consumer may use it.
import {createHash} from 'node:crypto';
import {measurePublicFloorOutline} from './xl-map-02-a-building-area-review.mjs';
import {requirePin,sameRevision,requireId,buildingSpace} from '../../site/city2d-map-contract.js';
import {metre} from '../../site/city2d-grid.js';

export const specialFloorReadAuthority=Symbol('original published floor geometry owner only');
export const specialFloorSchema='xl-map-02-signed-special-floor-v2';
const publicMetricKeys=Object.freeze(['grossM2','exteriorM2','voidM2','usableM2','freeM2','walkableM2']);
const sha=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const num=n=>Number.isFinite(n)&&n>=0;
const integer=n=>Number.isSafeInteger(n);
const id=v=>{try{return requireId(v)===v}catch{return false}};
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const near=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=Math.max(1e-6,Math.abs(a)*1e-9,Math.abs(b)*1e-9);
const hashBytes=b=>createHash('sha256').update(b).digest('hex');
const hashRecord=o=>hashBytes(JSON.stringify(o));
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const maxDistrictIndex=2*1024*1024,maxBuildingAsset=512*1024,maxFloorAsset=512*1024;
const maxFloors=200, maxDistrictBuildings=100000;
const readFailure=e=>['unsupported world coordinate','unsupported exact decimal precision','bounded clearance geometry','bounded clearance subset proof','degenerate exact clearance edge'].includes(e?.message)?'clearance-geometry-proof-outside-supported-bound':'actual-special-floor-source-unverified';
const ref=r=>exact(r,['digest','bytes'])&&sha(r.digest)&&integer(r.bytes)&&r.bytes>0;
const unknown=(reason,extra={})=>Object.freeze({ok:false,status:'unknown-special-floor-geometry',reason,
  footprintM2:null,grossM2:null,exteriorM2:null,voidM2:null,usableM2:null,freeM2:null,walkableM2:null,
  exactFloorCount:null,routeVerified:false,authorizesEntry:false,writes:0,...extra});
const deepFreeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){for(const y of Object.values(x))deepFreeze(y);Object.freeze(x)}return x};
const shapeKeys=['type','frame','coordinates'];
const floorShape=g=>exact(g,shapeKeys)&&g.frame==='world-units'&&['Rectangle','Polygon','MultiPolygon'].includes(g.type);
const checkedArea=g=>{
  if(!floorShape(g)||metre!==24)throw Error('unverified world floor frame');
  // Every single held ground/slab/surface, even a gross-only floor with
  // no measured child, must pass the same exact lattice/vertex guard
  // before the original topology/area calculation.
  exactShapes(g);
  const a=measurePublicFloorOutline(g);
  if(!num(a.grossM2)||a.grossM2<=0||!num(a.exteriorM2)||!num(a.voidM2)||!near(a.grossM2+a.voidM2,a.exteriorM2))
    throw Error('invalid signed floor area');
  return a;
};
const metrics=m=>exact(m,publicMetricKeys)&&publicMetricKeys.every(k=>m[k]===null||num(m[k]))&&
  num(m.grossM2)&&m.grossM2>0&&num(m.exteriorM2)&&num(m.voidM2)&&near(m.grossM2+m.voidM2,m.exteriorM2)&&
  ['usableM2','freeM2','walkableM2'].every(k=>m[k]===null||m[k]<=m.grossM2+1e-6)&&
  (m.walkableM2===null||m.walkableM2===0||m.freeM2!==null&&m.walkableM2<=m.freeM2+1e-6);
const metricNear=(a,b)=>publicMetricKeys.every(k=>a[k]===null?b[k]===null:b[k]!==null&&(a[k]===0)===(b[k]===0)&&near(a[k],b[k]));

// Existing v1 signed polygon topology validator remains the ONLY arithmetic
// area source. The following exact rational boundary relation adds only set
// containment for clearance/usable subsets (shared boundaries are allowed).
// It never rounds geometry, fills holes, invents room topology, or grants
// route traversal. Bound the work for one requested actual floor.
const decimal=n=>{
  if(!Number.isFinite(n)||Math.abs(n)>1e9)throw Error('unsupported world coordinate');
  const [mant,exp='0']=String(n).toLowerCase().split('e'),negative=mant.startsWith('-');
  const [a,b='']=mant.replace('-','').split('.');
  const scale=b.length-Number(exp);
  if(!integer(scale)||scale>9||scale< -9)throw Error('unsupported exact decimal precision');
  const key=(negative? -1n:1n)*BigInt(a+b);
  return {key,scale};
};
const addDecimal=(a,b)=>{
  const scale=Math.max(a.scale,b.scale);
  return {key:a.key*10n**BigInt(scale-a.scale)+b.key*10n**BigInt(scale-b.scale),scale};
};
const decimalInWorld=d=>{
  const a=d.key<0n?-d.key:d.key,limit=1000000000n;
  return d.scale<0?a*10n**BigInt(-d.scale)<=limit:a<=limit*10n**BigInt(d.scale);
};
function decimalParts(g,take){
  if(g.type==='Rectangle'){
    // Original JSON x,y,width,height are independently exact decimals.
    // Never derive the rectangle endpoint with floating x+w (0.1+0.2).
    if(!Array.isArray(g.coordinates)||g.coordinates.length!==4||!g.coordinates.every(Number.isFinite))throw Error('invalid exact rectangle');
    take(5);
    const [x,y,w,h]=g.coordinates.map(decimal);
    if(w.key<=0n||h.key<=0n)throw Error('degenerate exact clearance edge');
    const right=addDecimal(x,w),bottom=addDecimal(y,h);
    if(!decimalInWorld(right)||!decimalInWorld(bottom))throw Error('unsupported world coordinate');
    return [[[[x,y],[right,y],[right,bottom],[x,bottom],[x,y]]]];
  }
  const parts=g.type==='Polygon'?[g.coordinates]:g.coordinates;
  if(!Array.isArray(parts)||parts.length<1||parts.length>128)throw Error('bounded clearance geometry');
  return parts.map(p=>{
    if(!Array.isArray(p)||p.length<1||p.length>256)throw Error('bounded clearance geometry');
    return p.map(ring=>{
      if(!Array.isArray(ring)||ring.length<4||ring.length>1024)throw Error('bounded clearance geometry');
      // Reject cumulative work before allocating converted vertices, also
      // for inspectSpecialFloorArithmetic without a signed byte envelope.
      take(ring.length);
      return ring.map(pt=>{if(!point(pt))throw Error('invalid exact geometry point');return pt.map(decimal)});
    });
  });
}
function exactShapes(a,b){
  let maxScale=0,vertices=0;
  const take=n=>{vertices+=n;if(vertices>1024)throw Error('bounded clearance geometry')};
  const raw=b===undefined?[decimalParts(a,take)]:[decimalParts(a,take),decimalParts(b,take)];
  for(const set of raw)for(const p of set)for(const ring of p)for(const pt of ring){
    for(const d of pt){if(!decimalInWorld(d))throw Error('unsupported world coordinate');maxScale=Math.max(maxScale,d.scale)}
  }
  const scaled=raw.map(p=>p.map(r=>r.map(ring=>ring.map(pt=>pt.map(d=>d.key*10n**BigInt(maxScale-d.scale))))));
  for(const set of scaled)for(const p of set)for(const ring of p)for(let i=1;i<ring.length;i++)
    if(ring[i][0]===ring[i-1][0]&&ring[i][1]===ring[i-1][1])throw Error('degenerate exact clearance edge');
  return scaled;
}
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
const frac=(n,d)=>d<0n?{n:-n,d:-d}:{n,d};
const compare=(a,b)=>{const q=a.n*b.d-b.n*a.d;return q<0n?-1:q>0n?1:0};
const within=t=>t.d>0n&&t.n>=0n&&t.n<=t.d;
const mid=(a,b)=>frac(a.n*b.d+b.n*a.d,2n*a.d*b.d);
const ptAt=(a,b,t)=>({x:a[0]*t.d+(b[0]-a[0])*t.n,y:a[1]*t.d+(b[1]-a[1])*t.n,d:t.d});
const edges=parts=>parts.flatMap(p=>p.flatMap(r=>r.slice(1).map((b,i)=>[r[i],b])));
function cuts(a,b,c,d,tick){
  tick();
  const u=sub(b,a),v=sub(d,c),w=sub(c,a),den=cross(u,v);
  if(den!==0n){
    const t=frac(cross(w,v),den),f=frac(cross(w,u),den);
    return within(t)&&within(f)?[t]:[];
  }
  if(cross(w,u)!==0n)return [];
  const axis=u[0]===0n?1:0;
  return [frac(c[axis]-a[axis],u[axis]),frac(d[axis]-a[axis],u[axis])].filter(within);
}
function ringClass(r,p,tick){
  let inside=false;
  for(let i=1;i<r.length;i++){
    tick();
    const a=r[i-1],b=r[i],ax=a[0]*p.d,ay=a[1]*p.d,bx=b[0]*p.d,by=b[1]*p.d;
    const z=(b[0]-a[0])*(p.y-ay)-(b[1]-a[1])*(p.x-ax);
    if(z===0n&&p.x>=(ax<bx?ax:bx)&&p.x<=(ax>bx?ax:bx)&&p.y>=(ay<by?ay:by)&&p.y<=(ay>by?ay:by))return 0;
    if((ay>p.y)!==(by>p.y)&&((by>ay&&z>0n)||(by<ay&&z<0n)))inside=!inside;
  }
  return inside?1:-1;
}
function setClass(parts,p,tick){
  for(const [outer,...holes] of parts){
    const c=ringClass(outer,p,tick);if(c===0)return 0;if(c<0)continue;
    let inside=true;
    for(const h of holes){const q=ringClass(h,p,tick);if(q===0)return 0;if(q>0){inside=false;break}}
    if(inside)return 1;
  }
  return -1;
}
function boundaryCondition(a,b,accept,tick){
  const other=edges(b);
  for(const [p,q] of edges(a)){
    const ts=[frac(0n,1n),frac(1n,1n)];
    for(const [c,d] of other)ts.push(...cuts(p,q,c,d,tick));
    ts.sort(compare);
    const uniq=ts.filter((t,i)=>i===0||compare(t,ts[i-1])!==0);
    for(let i=0;i<uniq.length;i++){
      if(!accept(setClass(b,ptAt(p,q,uniq[i]),tick)))return false;
      if(i&& !accept(setClass(b,ptAt(p,q,mid(uniq[i-1],uniq[i])),tick)))return false;
    }
  }
  return true;
}
// Check all child edge intervals/endpoints, and also forbid any boundary of
// the parent (including a courtyard hole fully enclosed by the child) from
// lying in the interior of the child. Topology was already checked by the
// existing measurePublicFloorOutline; this does not claim collision clearance.
function subset(child,parent){
  const [a,b]=exactShapes(child,parent);
  let ops=0;const tick=()=>{if(++ops>250000)throw Error('bounded clearance subset proof')};
  return boundaryCondition(a,b,c=>c>=0,tick)&&boundaryCondition(b,a,c=>c<=0,tick);
}
const surfaceKeys=['state','geometry','sourceDigest'];
function surface(s){
  if(!exact(s,surfaceKeys)||!['unknown','empty','measured'].includes(s.state))throw Error('invalid explicit area surface');
  if(s.state==='unknown'){if(s.geometry!==null||s.sourceDigest!==null)throw Error('unknown surface has false proof');return {area:null,shape:null}}
  if(!sha(s.sourceDigest))throw Error('missing actual area source');
  if(s.state==='empty'){if(s.geometry!==null)throw Error('empty surface has geometry');return {area:0,shape:null}}
  return {area:checkedArea(s.geometry).grossM2,shape:s.geometry};
}
function below(child,parent){
  if(child.area===null)return true;
  // Actual owner-confirmed empty is a subset of every possible parent,
  // even when the parent's measured area is still unknown.
  if(child.area===0)return true;
  if(parent.area===null)return false;
  return parent.area>0&&subset(child.shape,parent.shape);
}
function readMetrics(f){
  const slab=checkedArea(f.slab),base={area:slab.grossM2,shape:f.slab};
  const u=surface(f.usable),free=surface(f.free),walk=surface(f.walkable);
  if(!below(u,base)||!below(free,base)||!below(walk,free))throw Error('area surface outside verified owner geometry');
  const m={...slab,usableM2:u.area,freeM2:free.area,walkableM2:walk.area};
  if(!metrics(m)||!metrics(f.metrics)||!metricNear(m,f.metrics))throw Error('signed floor metrics disagree');
  return m;
}
// Original map owner may reuse this in its future publication validator.
// It proves strictly arithmetic/topological consistency only, never that a
// source was published, a floor really exists, or an actor may enter it.
export function inspectSpecialFloorArithmetic(record){
  try{return deepFreeze({ok:true,status:'geometry-arithmetic-only',metrics:readMetrics(record),actualGeometry:null,authorizesEntry:false})}
  catch{return Object.freeze({ok:false,status:'geometry-arithmetic-unverified',metrics:null,actualGeometry:null,authorizesEntry:false})}
}

// Current v1 is deliberately separate. Consumers existing against
// buildingSpace() are unchanged; this result never says that a rectangular
// v1 lot proves a missing special-level outline or that a house is rentable.
function v1Reference(lot){
  try{
    const s=buildingSpace(lot);
    return {basis:'current-v1-rectangular-contract-only',buildingId:s.id,district:s.district,
      footprintM2:s.footprintM2,grossM2:s.grossM2,usableM2:s.usableM2,freeM2:s.freeM2,walkableM2:s.walkableM2,
      levels:s.levels,specialGeometry:null,authorizesEntry:false};
  }catch{return null}
}
function validManifestExt(ext,pin,view){
  if(!exact(ext,['schema','revision','frame','unitsPerMetre','districts'])||ext.schema!==specialFloorSchema||
     ext.revision!==pin.revision||ext.frame!==pin.frame||ext.unitsPerMetre!==24||!Array.isArray(ext.districts)||
     ext.districts.length>296||new Set(ext.districts.map(r=>r.districtId)).size!==ext.districts.length)return false;
  return ext.districts.every(r=>exact(r,['districtId','districtDigest','index'])&&id(r.districtId)&&sha(r.districtDigest)&&
    view.ref(r.districtId)?.digest===r.districtDigest&&ref(r.index)&&r.index.bytes<=maxDistrictIndex);
}
const floorIdentity=x=>exact(x,['floorId','ordinal'])&&id(x.floorId)&&integer(x.ordinal);
const floorRef=x=>exact(x,['floorId','ordinal','asset','metrics','sourceFloorDigest','sourceCollisionDigest'])&&
  floorIdentity({floorId:x.floorId,ordinal:x.ordinal})&&ref(x.asset)&&x.asset.bytes<=maxFloorAsset&&metrics(x.metrics)&&
  sha(x.sourceFloorDigest)&&(sha(x.sourceCollisionDigest)||x.sourceCollisionDigest===null&&x.metrics.freeM2===null&&x.metrics.walkableM2===null);
const uniqueFloors=a=>Array.isArray(a)&&a.length<=maxFloors&&new Set(a.map(x=>x.floorId)).size===a.length&&
  new Set(a.map(x=>x.ordinal)).size===a.length;
const inventoryKey=x=>JSON.stringify([x.floorId,x.ordinal]);
function buildingRecord(r,b,ctx){
  const keys=['schema','revision','districtId','districtDigest','buildingId','doorId','doorPoint',
   'ground','groundSourceDigest','groundM2','inventory','inventoryComplete','inventoryDigest','floorRefs'];
  if(!exact(r,keys)||r.schema!==specialFloorSchema||r.revision!==ctx.pin.revision||r.districtId!==ctx.districtId||
     r.districtDigest!==ctx.districtDigest||r.buildingId!==b.id||r.doorId!==b.id||!point(r.doorPoint)||!same(r.doorPoint,b.point)||
     typeof r.inventoryComplete!=='boolean'||!sha(r.groundSourceDigest)||!sha(r.inventoryDigest)||!num(r.groundM2)||r.groundM2<=0||
     !uniqueFloors(r.inventory)||!r.inventory.every(floorIdentity)||!uniqueFloors(r.floorRefs)||!r.floorRefs.every(floorRef)||
     new Set(r.floorRefs.map(f=>f.asset.digest)).size!==r.floorRefs.length||
     hashRecord(r.inventory)!==r.inventoryDigest)return false;
  const ids=new Set(r.inventory.map(inventoryKey)),refs=new Set(r.floorRefs.map(inventoryKey));
  const groundM2=checkedArea(r.ground).grossM2;
  return r.floorRefs.every(x=>ids.has(inventoryKey(x)))&&
    (!r.inventoryComplete||r.inventory.length>0&&ids.size===refs.size)&&
    near(groundM2,r.groundM2)?groundM2:null;
}
function floorRecord(f,b,r,ctx){
  if(!exact(f,['schema','revision','districtId','districtDigest','buildingId','floorId','ordinal','sourceFloorDigest','sourceCollisionDigest',
    'actorRadiusUnits','clearanceModel','slab','usable','free','walkable','metrics'])||f.schema!==specialFloorSchema||
    f.revision!==ctx.pin.revision||f.districtId!==ctx.districtId||f.districtDigest!==ctx.districtDigest||
    f.buildingId!==b.id||f.floorId!==r.floorId||f.ordinal!==r.ordinal||f.sourceFloorDigest!==r.sourceFloorDigest||
    f.sourceCollisionDigest!==r.sourceCollisionDigest||f.actorRadiusUnits!==8||
    f.clearanceModel!=='original-owner-walls-fixtures-and-perimeter-square-actor-centre-v1')return null;
  const m=readMetrics(f);return metricNear(m,r.metrics)?m:null;
}
const scopeKeys=['districtId','buildingId','districtDigest','extensionIndexDigest','buildingAssetDigest','inventoryDigest'];
function ownerProofMatches(proof,ctx,recordDigest){
  return proof?.status==='current-published-original-owner'&&proof.schema===specialFloorSchema&&
    sameRevision(proof.pin,ctx.pin)&&scopeKeys.every(k=>proof[k]===ctx[k])&&proof.recordDigest===recordDigest&&
    sha(proof.originalOwnerRevision)&&sha(proof.originalOwnerDigest);
}
const completeTotals=(r,accepted)=>{
  const refs=r.floorRefs;
  const coverage=r.inventoryComplete&&accepted===true&&refs.length===r.inventory.length;
  const totals=Object.fromEntries(publicMetricKeys.map(k=>[k,
    coverage&&refs.every(f=>num(f.metrics[k]))?refs.reduce((n,f)=>n+f.metrics[k],0):null]));
  return {status:coverage?'complete-verified-signed-floors':'partial-verified-signed-floors',exactFloorCount:coverage?refs.length:null,
    verifiedFloorCount:refs.length,...totals};
};

// Server-only owner contract: readAsset reads EXACT bytes in a single actual
// immutable signed map root. verifyBuilding/verifyFloor are original published
// geometry AND collision owner checks, not client request or candidate proof
// callbacks. The trusted host supplies verifyPublishedPin for its authorized
// official current map pointer (a candidate digest alone isn't authorization).
// All these remain UNMOUNTED pending actual published v2 sources.
export function createSpecialFloorReader({mapOwner,readAsset,verifyPublishedPin,sourceOwner}={},authority){
  if(authority!==specialFloorReadAuthority||!Object.isFrozen(mapOwner)||typeof mapOwner?.view!=='function'||
     typeof readAsset!=='function'||typeof verifyPublishedPin!=='function'||!Object.isFrozen(sourceOwner)||
     typeof sourceOwner?.verifyBuilding!=='function'||typeof sourceOwner?.verifyFloor!=='function'||
     typeof sourceOwner?.currentRevision!=='function')throw Error('missing original special floor reader authority');
  async function checked(path,r,max,pin,current){
    if(!ref(r)||r.bytes>max||!current())throw Error('unverified asset reference');
    const raw=await readAsset(path,pin);
    if(!current()||!(raw instanceof Uint8Array||raw instanceof ArrayBuffer))throw Error('special-floor asset unavailable');
    const bytes=raw instanceof ArrayBuffer?new Uint8Array(raw.slice(0)):new Uint8Array(raw);
    if(bytes.byteLength!==r.bytes||hashBytes(bytes)!==r.digest)throw Error('special-floor asset digest mismatch');
    const text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes),value=JSON.parse(text);
    // Future v2 assets use exact canonical compact JSON. Reject duplicate
    // keys, alternate numeric lexical encodings (including silent parse
    // rounding) and BOM/whitespace instead of reconstructing signed bytes.
    if(JSON.stringify(value)!==text)throw Error('noncanonical signed special-floor asset');
    return deepFreeze(value);
  }
  async function context(buildingId,expected){
    if(!id(buildingId))throw Error('invalid actual building id');
    const pin=Object.freeze({...requirePin(expected)}),view=mapOwner.view();
    const ownerRevision=sourceOwner.currentRevision();
    if(!Object.isFrozen(view)||!Object.isFrozen(view?.manifest)||!Object.isFrozen(view?.pin)||
       !sha(ownerRevision)||!sameRevision(view.pin,pin)||view.manifest.revision!==pin.revision||
       verifyPublishedPin(pin,view.manifest)!==true)throw Error('official signed map pointer unverified');
    const current=()=>mapOwner.view()===view&&sameRevision(view.pin,pin)&&verifyPublishedPin(pin,view.manifest)===true&&
      sourceOwner.currentRevision()===ownerRevision;
    const districtId=view.districtFor(buildingId),districtDigest=view.ref(districtId)?.digest;
    if(!id(districtId)||!sha(districtDigest)||!current())throw Error('current district reference unverified');
    const lot=await view.locate(buildingId,pin);
    if(!current()||!lot||lot.id!==buildingId||lot.district!==districtId||!point(lot.point))throw Error('actual current building unavailable');
    const legacy=v1Reference(lot),ext=view.manifest.specialFloorGeometryV2;
    if(ext===undefined)return {unknown:unknown('current-signed-map-has-no-v2-floor-extension',{legacyV1:legacy})};
    if(!validManifestExt(ext,pin,view))throw Error('invalid signed special-floor extension');
    const district=ext.districts.find(x=>x.districtId===districtId);
    if(!district)return {unknown:unknown('current-district-has-no-v2-floor-source',{legacyV1:legacy})};
    const idx=await checked('special-floors-v2/districts/'+district.index.digest+'.json',district.index,maxDistrictIndex,pin,current);
    if(!exact(idx,['schema','revision','districtId','districtDigest','buildings'])||idx.schema!==specialFloorSchema||
       idx.revision!==pin.revision||idx.districtId!==districtId||idx.districtDigest!==districtDigest||
       !Array.isArray(idx.buildings)||idx.buildings.length>maxDistrictBuildings||
       idx.buildings.some(x=>!exact(x,['buildingId','asset'])||!id(x.buildingId)||view.districtFor(x.buildingId)!==districtId||!ref(x.asset)||x.asset.bytes>maxBuildingAsset)||
       new Set(idx.buildings.map(x=>x.buildingId)).size!==idx.buildings.length)throw Error('unverified special floor index');
    const item=idx.buildings.find(x=>x.buildingId===buildingId);
    if(!item)return {unknown:unknown('current-building-has-no-v2-floor-source',{legacyV1:legacy})};
    const r=await checked('special-floors-v2/buildings/'+item.asset.digest+'.json',item.asset,maxBuildingAsset,pin,current);
    const ctx=Object.freeze({pin,districtId,buildingId,districtDigest,extensionIndexDigest:district.index.digest,
      buildingAssetDigest:item.asset.digest,inventoryDigest:r.inventoryDigest});
    const groundM2=buildingRecord(r,lot,ctx);
    if(!num(groundM2)||groundM2<=0||!current())throw Error('invalid actual floor inventory/geometry');
    const proof=await sourceOwner.verifyBuilding(r,ctx);
    if(!current()||!ownerProofMatches(proof,ctx,item.asset.digest)||proof.originalOwnerRevision!==ownerRevision||
       proof.actualPlacementVerified!==true||proof.actualStoreyInventoryVerified!==true||proof.currentAuthoritativeGeometryMounted!==true||proof.uniqueActualFloorOwnership!==true||proof.actualGroundSourceDigest!==r.groundSourceDigest||
       !same(proof.actualInventory,r.inventory)||proof.inventoryComplete!==r.inventoryComplete||
       !same(proof.actualMeasuredFloorRefs,r.floorRefs)||!same(proof.verifiedFloorAssetDigests,r.floorRefs.map(f=>f.asset.digest))||
       proof.measurementPartitionVerified!==true||
       (r.floorRefs.some(f=>f.metrics.freeM2!==null||f.metrics.walkableM2!==null)&&proof.currentCollisionContractMounted!==true)||
       proof.referenceOnly!==false)throw Error('actual published floor owner unverified');
    // The original owner explicitly attests that every published reference
    // has its independent actual polygon/measurement source, not a C/D plan
    // or a proposed footprint multiplied by floors. Per-floor reads recheck.
    return {r,lot,ctx,current,legacy,ownerRevision,groundM2};
  }
  return Object.freeze({
    async building(buildingId,expected){
      try{
        const c=await context(buildingId,expected);
        if(c.unknown)return c.unknown;if(!c.current())return unknown('active-map-changed');
        const {r,ctx}=c;
        return deepFreeze({ok:true,source:specialFloorSchema,buildingId,districtId:ctx.districtId,pin:ctx.pin,
          footprintM2:c.groundM2,...completeTotals(r,true),floorRefs:r.floorRefs.map(f=>({floorId:f.floorId,ordinal:f.ordinal,metrics:f.metrics})),
          routeVerified:false,authorizesEntry:false,writes:0,legacyV1:c.legacy});
      }catch(e){return unknown(readFailure(e))}
    },
    async floor(buildingId,{floorId,ordinal,expected}={}){
      try{
        if(!floorIdentity({floorId,ordinal}))return unknown('exact-floor-id-required');
        const c=await context(buildingId,expected);
        if(c.unknown)return c.unknown;if(!c.current())return unknown('active-map-changed');
        const {r,ctx,lot}=c;
        const ref=r.floorRefs.find(f=>f.floorId===floorId&&f.ordinal===ordinal);
        if(!ref)return unknown('actual-floor-geometry-unavailable');
        const f=await checked('special-floors-v2/floors/'+ref.asset.digest+'.json',ref.asset,maxFloorAsset,ctx.pin,c.current);
        const m=floorRecord(f,lot,ref,ctx);
        if(!m||!c.current())return unknown('signed-floor-measurement-unverified');
        const proof=await sourceOwner.verifyFloor(f,ctx);
        if(!c.current()||!ownerProofMatches(proof,ctx,ref.asset.digest)||proof.originalOwnerRevision!==c.ownerRevision||
           proof.floorId!==floorId||proof.ordinal!==ordinal||proof.actualFloorDigest!==f.sourceFloorDigest||
           proof.actualCollisionDigest!==f.sourceCollisionDigest||proof.actualGeometryVerified!==true||proof.currentAuthoritativeGeometryMounted!==true||proof.referenceOnly!==false||
           proof.actorRadiusUnits!==8||proof.clearanceModel!==f.clearanceModel||
           !same(proof.measuredSurfaceSourceDigests,[f.usable.sourceDigest,f.free.sourceDigest,f.walkable.sourceDigest])||
           (f.metrics.freeM2!==null&&(proof.actualFreeSurfaceVerified!==true||proof.currentCollisionContractMounted!==true))||
           (f.metrics.walkableM2!==null&&(proof.actualWalkableClearanceVerified!==true||proof.currentCollisionContractMounted!==true))||
           (f.metrics.usableM2!==null&&proof.actualUsablePartitionVerified!==true))
          return unknown('original-floor-collision-owner-unverified');
        return deepFreeze({ok:true,source:specialFloorSchema,pin:ctx.pin,buildingId,districtId:ctx.districtId,
          floorId,ordinal,...m,actorRadiusUnits:8,unitsPerMetre:24,
          routeVerified:false,authorizesEntry:false,writes:0});
      }catch(e){return unknown(readFailure(e))}
    }
  });
}
