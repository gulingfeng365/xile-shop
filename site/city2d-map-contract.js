// XL-MAP-02 v1. Shared by the builder and the game. No map data, credentials,
// sessions, or mutable release pointer are captured in this module.
import {metre,pixelsPerKm} from './city2d-grid.js';
import {parkingLength,parkingDepth,frontSetback,walkLine,directions,fromFloor,overlaps} from './city2d-rebuild-block.js';

import {verifyInstitutionalEnvelope} from './city2d-rebuild-services.js';

export const mapFormat=Object.freeze({
  world:'YD', major:1, minor:0, frame:'XL-KM-SE-1', unitsPerMetre:24
});
if(metre!==mapFormat.unitsPerMetre || pixelsPerKm!==1000*metre) throw Error('map scale mismatch');

export const mapKinds=Object.freeze([
  'state','city','district','settlement','plot','junction','street','building','door',
  'floor','unit','parking','station','line','run','bridge','water'
]);
const identifier=value=>typeof value==='string' && value.length>0 && value.length<=256 &&
  value.trim()===value && !/[\u0000-\u001f\u007f]/.test(value);
const count=n=>Number.isSafeInteger(n) && n>0;
const pair=p=>Array.isArray(p) && p.length===2 && p.every(Number.isFinite);
const digest=s=>typeof s==='string' && /^[a-f0-9]{64}$/.test(s);
export const rectangle=r=>Array.isArray(r) && r.length===4 && r.every(Number.isFinite) && r[2]>0 && r[3]>0;
const close=(a,b)=>Number.isFinite(a) && Number.isFinite(b) && Math.abs(a-b)<1e-6;
export function requireId(id) {
  if(!identifier(id))throw Error('invalid map identifier');
  return id;
}

// Kind is part of the key. A door and its building may have the very same
// legacy string, but neither can resolve to the other by accident.
export function mapKey(kind,id) {
  if(!mapKinds.includes(kind))throw Error('unknown map object kind');
  return kind+'/'+encodeURIComponent(requireId(id));
}

// A serial is allocated once within the source settlement. Persist the
// allocation with the object. Moving or resizing it must never reissue it.
export function buildingPrefix(settlementId) {
  const id=requireId(settlementId);
  // Legacy aliases, floor selection and street lookups accept lowercase
  // ASCII door tokens. Use the reversible city/kind/number form for the
  // national catalogue. Other source keys have their own escaped namespace.
  const slug=/^[A-Z0-9-]+\/[a-z]+\/\d+$/.test(id)?id.toLowerCase().replaceAll('/','-'):
    'z'+Array.from(new TextEncoder().encode(id),n=>n.toString(16).padStart(2,'0')).join('');
  return requireId('xlb-'+slug+'-');
}
export function newBuildingId(settlementId,serial) {
  if(!count(serial))throw Error('invalid building serial');
  return requireId(buildingPrefix(settlementId)+serial.toString(36));
}
export function nextBuildingSerial(highWater,countToAdd) {
  if(!Number.isSafeInteger(highWater)||highWater<0||!count(countToAdd)||!count(highWater+countToAdd))
    throw Error('invalid id reservation');
  return {first:highWater+1,last:highWater+countToAdd};
}
export function segmentId(a,b) {
  requireId(a);requireId(b);
  if(a===b)throw Error('self street');
  return 'street/'+[a,b].sort().map(encodeURIComponent).join('/');
}
export function bayId(buildingId,ordinal) {
  if(!count(ordinal))throw Error('invalid bay number');
  return 'bay/'+encodeURIComponent(requireId(buildingId))+'/'+ordinal;
}
export function unitId(door,room) {
  if(!/^[1-9]\d*0[1-4]$/.test(room)||typeof room!=='string'||requireId(door).includes('#'))
    throw Error('invalid room number');
  return door+'#'+room;
}
export function requirePin(pin) {
  if(pin?.world!==mapFormat.world || pin.major!==mapFormat.major ||
     !Number.isSafeInteger(pin.minor)||pin.minor<0||pin.minor>mapFormat.minor ||
     pin.frame!==mapFormat.frame || pin.unitsPerMetre!==metre || !identifier(pin.revision) ||
     !digest(pin.manifestDigest))throw Error('incompatible map revision');
  return pin;
}
export function sameRevision(a,b) {
  requirePin(a);requirePin(b);
  return a.revision===b.revision && a.manifestDigest===b.manifestDigest && a.minor===b.minor;
}
export function expectRevision(current,expected) {
  if(!sameRevision(current,expected))throw Error('stale map revision');
}
export function routeMetres(points) {
  if(!Array.isArray(points)||!points.length||!points.every(pair))throw Error('invalid route points');
  let d=0;
  for(let i=1;i<points.length;i++)d+=Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]);
  if(!Number.isFinite(d))throw Error('invalid route distance');
  return d/metre;
}

// v1 generates rectangular, full-depth slabs. A future setback, void or
// curved plot must supply explicit measured parts in a compatible adapter.
export function verifySpec(s) {
  if(!s || !['housing','service'].includes(s.kind) || !identifier(s.type)||!identifier(s.use) ||
     !count(s.frontage)||!count(s.depth)||!count(s.levels) ||
     !close(s.grossM2,s.frontage*s.depth*s.levels/metre**2) ||
     ![s.usableM2,s.freeM2,s.walkableM2].every(m=>Number.isFinite(m)&&m>=0&&m<=s.grossM2+1e-6) ||
     s.walkableM2>s.freeM2+1e-6)throw Error('inconsistent building geometry');
  if(s.kind==='housing' && (s.use!=='residential' || !count(s.units) || !count(s.people)))
    throw Error('invalid dwelling count');
  if(s.kind==='service' && (!identifier(s.capacity?.unit)||!Number.isSafeInteger(s.capacity.amount)||s.capacity.amount<0))
    throw Error('invalid design capacity');
  verifyInstitutionalEnvelope(s);
  return s;
}
export function verifyLot(b) {
  const s=verifySpec(b.spec);
  const v=directions[b.facing];
  if(!identifier(b.id)||!identifier(b.district)||!v||!pair(b.point)||!pair(b.sidewalk)||!pair(b.threshold)||
     !rectangle(b.rect)||!rectangle(b.parcel)||!rectangle(b.approach) ||
     !close(b.rect[2],v[0]?s.depth:s.frontage)||!close(b.rect[3],v[0]?s.frontage:s.depth))
    throw Error('invalid placed building');
  const threshold=fromFloor(b,[s.frontage/2,s.depth]);
  for(let k=0;k<2;k++){
    if(!close(threshold[k],b.threshold[k]) || !close(threshold[k]+v[k]*metre,b.point[k]) ||
       !close(threshold[k]+v[k]*(frontSetback-walkLine),b.sidewalk[k]))throw Error('door off frontage');
    if(b.rect[k]<b.parcel[k]||b.rect[k]+b.rect[k+2]>b.parcel[k]+b.parcel[k+2])throw Error('lot overflow');
  }
  if(!Array.isArray(b.bays)||!b.bays.length||b.bays.some((r,i)=>
    !rectangle(r)||r[2]!== (v[0]?parkingDepth:parkingLength) || r[3]!== (v[0]?parkingLength:parkingDepth) ||
    overlaps(r,b.rect)||overlaps(r,b.approach)||b.bays.some((q,n)=>n<i&&overlaps(r,q))))throw Error('invalid bay');
  return b;
}
export function parkingSpaces(b) {
  return b.bays.map(([x,y,w,h],i)=>({
    id:bayId(b.id,i+1),buildingId:b.id,district:b.district,rect:[x,y,w,h],point:[x+w/2,y+h/2],
    // The space is physical. Occupancy and assignment belong to the vehicle owner.
    occupied:null,assignedTo:null
  }));
}
export function buildingSpace(b) {
  const {id,district,spec:s}=verifyLot(b);
  const capacity=s.kind==='service'?{...s.capacity}:{unit:'residents',amount:s.people};
  return {
    id,district,plotId:b.plotId,kind:'building',use:s.use,type:s.type,footprint:[...b.rect],
    footprintM2:b.rect[2]*b.rect[3]/metre**2,levels:s.levels,grossM2:s.grossM2,usableM2:s.usableM2,
    freeM2:s.freeM2,walkableM2:s.walkableM2,
    door:{id,point:[...b.point],threshold:[...b.threshold],facing:b.facing,approach:[...b.approach]},
    units:s.kind==='housing'?s.units:0,parking:parkingSpaces(b),designCapacity:capacity,
    beds:s.kind==='housing'?s.people:s.beds??null,workstations:s.workstations??null,
    parkingCapacity:b.bays.length,
    operatingCapacity:null
  };
}

// Segments are named by permanent junction IDs. Geometry, length and
// permissions may change without changing either endpoint's identity.
export function streetSegment({from,to,points,lanes,sidewalks,crossings,turns,restrictions}) {
  const id=segmentId(from,to),lengthM=routeMetres(points);
  if(!lengthM || !Array.isArray(lanes)|| !lanes.length || lanes.some(l=>
    !['forward','reverse'].includes(l.direction) || !Number.isFinite(l.width) || l.width<=0 ||
    !Array.isArray(l.points)||l.points.length<2||!(routeMetres(l.points)>0)) ||
    !Array.isArray(sidewalks)||!sidewalks.every(rectangle) || !Array.isArray(crossings)||!crossings.every(rectangle) ||
    !Array.isArray(turns)||turns.some(t=>!identifier(t.to)||!['left','right','straight','u-turn'].includes(t.turn)) ||
    !Array.isArray(restrictions)||restrictions.some(r=>!identifier(r)))throw Error('invalid street segment');
  return {id,from,to,points,lengthM,lanes,sidewalks,crossings,turns,restrictions};
}
