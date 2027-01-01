// Unsigned replay/impact guard for measured reblocking. No production owner,
// authorization, asset mutation, map signing or game runtime. Complement to
// original revise.mjs and compat-ledger.mjs, NOT a replacement for either.
import {isDeepStrictEqual as same} from 'node:util';
import {national,metre} from '../../../site/city2d-grid.js';
import {mapFormat,requirePin,requireId,verifySpec,bayId} from '../../../site/city2d-map-contract.js';
import {openDistrict,readBlock} from '../../../site/city2d-rebuild-district.js';
import {streetId} from '../../../site/city2d-rebuild-streets.js';
import {streetX,streetY} from '../../../site/city2d-rebuild-block.js';
import {housingFloor} from '../../../site/city2d-rebuild-housing.js';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {floorClear} from '../../../site/city2d-rebuild-physics.js';
import {measureServiceRoomAccess} from '../../../site/city2d-rebuild-floor.js';
import {auditBlock,emptyStats} from './placement.mjs';
import {housingDesign} from './housing-design.mjs';
import {designService} from './services.mjs';
import {encode,sha,hash} from './artifact.mjs';

const check=(b,m)=>{if(!b)throw Error(m)};
const parse=(bytes,label)=>{
  check(Buffer.isBuffer(bytes)||bytes instanceof Uint8Array,label+' bytes required');
  const b=Buffer.from(bytes),x=JSON.parse(b.toString('utf8'));
  check(encode(x).equals(b),label+' not original canonical artifact bytes');
  return x;
};
const extent=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[2]>=0&&r[3]>=0;
const point=r=>Array.isArray(r)&&r.length===2&&r.every(Number.isFinite);
const bbox=xs=>{
  const q=xs.filter(extent);check(q.length,'missing geometry');
  const x=Math.min(...q.map(v=>v[0])),y=Math.min(...q.map(v=>v[1]));
  const w=Math.max(...q.map(v=>v[0]+v[2]))-x,h=Math.max(...q.map(v=>v[1]+v[3]))-y;
  check(w>0&&h>0,'degenerate extent');return [x,y,w,h];
};
const connects=(a,b)=>extent(a)&&extent(b)&&a[0]<=b[0]+b[2]&&b[0]<=a[0]+a[2]&&a[1]<=b[1]+b[3]&&b[1]<=a[1]+a[3];
const ptExtent=p=>point(p)?[p[0],p[1],0,0]:null;
const sideGeometry=l=>[l.parcel,l.rect,l.approach,ptExtent(l.point),ptExtent(l.threshold),ptExtent(l.sidewalk),ptExtent(l.corner),...(l.bays??[])];
const side=(lot,bounds,streets)=>({district:lot.district,plots:[lot.plotId],streets,bounds});
const streetRing=({i,j,nx,ny})=>{
  const ids=[];
  for(let u=i;u<i+nx;u++)ids.push(streetId(u,j,0),streetId(u,j+ny,0));
  for(let v=j;v<j+ny;v++)ids.push(streetId(i,v,1),streetId(i+nx,v,1));
  return [...new Set(ids)].sort();
};
const geometry=(r,b)=>({record:r,i:b.i,j:b.j,nx:b.nx,ny:b.ny,first:b.first,end:b.end,
  extension:b.extension,stations:b.stations??[],envelope:b.envelope,roads:b.roads,walks:b.walks,crossings:b.crossings,aprons:b.aprons,
  lots:b.lots.map(l=>({id:l.id,plotId:l.plotId,settlementId:l.settlementId,district:l.district,
    name:l.name,source:l.source,spec:l.spec,rect:l.rect,point:l.point,facing:l.facing,threshold:l.threshold,
    parcel:l.parcel,approach:l.approach,sidewalk:l.sidewalk,corner:l.corner,bays:l.bays}))});
export function measuredExistingBlockDigest(shard,place,record){
  return hash(geometry(record,readBlock(shard,place,record)));
}
function preserveSpec(a,b,cache){
  if(same(a,b))return;
  verifySpec(b);
  const pair=hash([a,b]);if(cache.has(pair))return;
  const design=b.kind==='housing'?housingDesign(b):designService(b.type,b);
  check(same(b,design),'candidate building spec is not original reconstructed design');
  check(a.kind===b.kind&&a.use===b.use&&a.type===b.type&&a.levels<=b.levels,'different use or retired floor requires separate owner review');
  if(a.kind==='housing'){
    check(a.householdSize===b.householdSize&&a.units===b.units&&a.levels===b.levels&&a.people<=b.people&&
      a.unitM2<=b.unitM2,'existing housing layout/capacity lost');
  }else{
    check(a.capacity.unit===b.capacity.unit&&a.capacity.amount<=b.capacity.amount&&
      (a.workstations??0)<=(b.workstations??0),'existing service capacity lost');
  }
  const floor=b.kind==='housing'?housingFloor:serviceFloor;
  const keys=p=>b.kind==='housing'?p.units.map(u=>[u.floor,u.slot,u.room]):p.rooms.map(r=>[r.id,r.kind]);
  for(let n=1;n<=b.levels;n++){
    const p=floor(b,n);
    if(n<=a.levels)check(same(keys(p),keys(floor(a,n))),'existing room/unit key lost');
    const doorPoints=b.kind==='housing'?p.units.map(u=>u.entry):p.rooms.flatMap(r=>[r.door,r.point]);
    check([n===1?p.entry:p.core,...doorPoints].every(v=>floorClear(b,p,v)),'candidate actual interior door or core obstructed');
    if(b.kind==='service')check(measureServiceRoomAccess(b,n).every(r=>r.reachable),'candidate actual service room route obstructed');
  }
  cache.add(pair);
}
function reserveBlock(r,occupied){
  for(let y=r[1];y<r[1]+r[3];y++)for(let x=r[0];x<r[0]+r[2];x++){
    const k=x+':'+y;check(!occupied.has(k),'candidate signed-block cell overlap '+k);occupied.add(k)
  }
}
function appendLotChanges(a,b,oldStreets,newStreets,changes,ids,extents,specPairs){
  check(a.id===b.id&&a.plotId===b.plotId&&a.settlementId===b.settlementId&&a.district===b.district&&
    same(a.source,b.source),'old identity or original source changed');
  check(a.bays.length<=b.bays.length,'permanent bay ordinal disappeared');
  preserveSpec(a.spec,b.spec,specPairs);
  if(same(a,b))return;
  const x=bbox(sideGeometry(a)),y=bbox(sideGeometry(b));
  ids.add(requireId(a.id));ids.add(requireId(a.plotId));
  extents.push(x,y);
  changes.push({kind:'building',id:a.id,layer:'buildings',before:side(a,x,oldStreets),after:side(b,y,newStreets)});
  if(!same(a.spec,b.spec)||!same(a.point,b.point)||a.facing!==b.facing||!same(a.approach,b.approach)){
    changes.push({kind:'door',id:a.id,layer:'interiors',before:side(a,bbox([a.approach,a.rect]),oldStreets),
      after:side(b,bbox([b.approach,b.rect]),newStreets)});
  }
  for(const [n,rect] of b.bays.entries()){
    const prev=a.bays[n];if(same(prev,rect))continue;
    const id=bayId(a.id,n+1);ids.add(id);
    changes.push({kind:'parking',id,layer:'buildings',before:prev?side(a,prev,oldStreets):null,
      after:side(b,rect,newStreets)});
  }
}
const protectedBlock=b=>b.stations?.length||b.lots.some(l=>l.source?.terminalMode||l.spec.capacity?.unit==='waiting-seats');
function scanRecord(v,ids,streets,extents,depth=0){
  if(depth>48)throw Error('unexpected route nesting');
  if(typeof v==='string')return ids.has(v)||streets.has(v);
  if(!v||typeof v!=='object')return false;
  if(Array.isArray(v))return v.some(x=>scanRecord(x,ids,streets,extents,depth+1));
  for(const [k,x] of Object.entries(v)){
    if(['rect','bounds','parcel','approach','sidewalk'].includes(k)&&extent(x)&&extents.some(e=>connects(e,x)))return true;
    if(['point','shaft','platform','start','end'].includes(k)&&point(x)&&extents.some(e=>connects(e,[...x,0,0])))return true;
    if(k==='edge'&&Array.isArray(x)&&x.length===3&&x.every(Number.isInteger)&&streets.has(streetId(...x)))return true;
    if(k==='corner'&&Array.isArray(x)&&x.length===4&&x.every(Number.isInteger)&&extents.some(e=>connects(e,[streetX(x[0]),streetY(x[1]),0,0])))return true;
    if(['path','track','returnTrack','via','access','channel','walk','points','polyline'].includes(k)&&Array.isArray(x)&&x.length&&x.every(point)){
      for(let i=1;i<x.length;i++){
        const a=x[i-1],b=x[i],r=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1])];
        if(extents.some(e=>connects(e,r)))return true;
      }
    }
    if(scanRecord(x,ids,streets,extents,depth+1))return true;
  }
  return false;
}
function routeRefs(shard,ids,streets,extents){
  const out=[];
  for(const section of ['footways','passages','shopping','metro']){
    const raw=shard[section];if(!raw)continue;
    const groups=Array.isArray(raw)?[['records',raw]]:Object.entries(raw);
    for(const [group,rows] of groups){
      if(!Array.isArray(rows)){
        if(scanRecord(rows,ids,streets,extents))out.push({section,group,index:null,digest:hash(rows)});
        continue;
      }
      for(const [index,record] of rows.entries()){
        const edgeGroup=(section==='footways'&&group==='roads')||(section==='metro'&&group==='links');
        const road=(edgeGroup&&Array.isArray(record)&&record.length===3&&record.every(Number.isInteger)&&
          (streets.has(streetId(...record))||extents.some(e=>{const [x,y,d]=record;if(![0,1].includes(d))return false;const a=[streetX(x),streetY(y)],b=[streetX(x+(d===0?1:0)),streetY(y+(d===1?1:0))];return connects(e,[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1])]);})));
        const incompleteYard=section==='metro'&&group==='yards'&&extents.length>0;
        if(road||incompleteYard||scanRecord(record,ids,streets,extents))out.push({section,group,index,digest:hash(record),...(incompleteYard?{reason:'native yard lattice requires original transit owner'}:{})});
      }
    }
  }
  return out;
}
// Intended input is a full old signed district and a proposed measured child
// district (unsigned), both exact artifact bytes. The independent original
// release owner must establish expectedParentPin; this function gives no
// authority even when all structural facts agree.
export function reviewExistingReblockDistrict({expectedParentPin,parentManifestBytes,previousBytes,candidateBytes,plans}={}){
  check(national===true&&metre===24,'current national source frame must be active for static review');
  const pin=requirePin(expectedParentPin),manifest=parse(parentManifestBytes,'parent manifest');
  check(sha(Buffer.from(parentManifestBytes))===pin.manifestDigest&&manifest.revision===pin.revision&&same(manifest.format,mapFormat),
    'wrong parent manifest');
  const old=parse(previousBytes,'parent district'),next=parse(candidateBytes,'candidate district');
  const obj=manifest.districts.find(d=>d.id===old.district);
  check(obj&&obj.bytes===Buffer.byteLength(previousBytes)&&obj.digest===sha(Buffer.from(previousBytes)),'parent district not signed by supplied pin');
  check(old.district===next.district&&old.city===next.city&&old.state===next.state&&same(old.format,next.format),'different district or coordinate scope');
  openDistrict(old);openDistrict(next);
  check(same({...old,specs:null,legacy:null,places:null},{...next,specs:null,legacy:null,places:null}),
    'unrelated top-level or route records changed; original network owner must create separate verified amendments');
  check(next.specs.length>=old.specs.length&&old.specs.every((s,i)=>same(s,next.specs[i])),
    'existing design catalogue indices changed');
  check(Array.isArray(plans),'explicit block proposals required');
  const expected=new Map();for(const p of plans){
    check(p&&typeof p.placeId==='string'&&Number.isInteger(p.blockIndex)&&p.blockIndex>=0&&
      /^[0-9a-f]{64}$/.test(p.beforeBlockDigest)&&/^[0-9a-f]{64}$/.test(p.afterBlockDigest)&&
      p.beforeBlockDigest!==p.afterBlockDigest,'invalid measured block proposal');
    const key=p.placeId+'\0'+p.blockIndex;check(!expected.has(key),'duplicate block proposal');expected.set(key,p);
  }
  // This adapter covers existing-block reflow, not whole campus additions,
  // parcel retirement, administration changes, or station relocation.
  check(old.places.length===next.places.length&&old.legacy.length===next.legacy.length,'addition/retirement requires separate allocation owner');
  check(old.legacy.every((r,i)=>r[0]===next.legacy[i][0]&&same(r.slice(2),next.legacy[i].slice(2))),
    'old door ledger reordered or source address changed');
  const occupied=new Set(),changedIds=new Set(),changedStreets=new Set(),extents=[],changed=[],changes=[],specPairs=new Set();
  let lots=0,bays=0,blocks=0;
  for(const [n,p] of old.places.entries()){
    const q=next.places[n];check(p.id===q.id&&p.highWater===q.highWater&&p.blocks.length===q.blocks.length&&
      same({...p,blocks:null},{...q,blocks:null}),'permanent place/serial allocation or original settlement metadata differs');
    for(const [i,r] of p.blocks.entries()){
      const s=q.blocks[i];reserveBlock(s,occupied);
      const a=readBlock(old,p,r),b=readBlock(next,q,s);
      check(a.first===b.first&&a.end===b.end&&a.lots.length===b.lots.length,'permanent block allocation differs');
      lots+=a.lots.length;blocks++;
      const before=geometry(r,a),after=geometry(s,b),key=p.id+'\0'+i;
      const proposal=expected.get(key);
      if(same(before,after)){check(!proposal,'proposal made no actual geometry change');bays+=a.lots.reduce((n,l)=>n+l.bays.length,0);continue;}
      check(proposal&&proposal.beforeBlockDigest===hash(before)&&proposal.afterBlockDigest===hash(after),'unbound changed block geometry '+p.id+' '+i);
      expected.delete(key);
      changedIds.add(requireId(p.id)); // settlement-level route and shopping links also depend on a reflow
      check(!protectedBlock(a)&&!protectedBlock(b)&&same(a.stations??[],b.stations??[]),'terminal/station frontage needs original transit owner');
      auditBlock(b,emptyStats());
      const as=streetRing(a),bs=streetRing(b);
      for(const s of [...as,...bs])changedStreets.add(s);
      extents.push(bbox([a.envelope,...a.lots.flatMap(sideGeometry)]),bbox([b.envelope,...b.lots.flatMap(sideGeometry)]));
      for(let k=0;k<a.lots.length;k++){
        const x=a.lots[k],y=b.lots[k];bays+=x.bays.length;
        appendLotChanges(x,y,as,bs,changes,changedIds,extents,specPairs);
      }
      changed.push({placeId:p.id,blockIndex:i,beforeBlockDigest:proposal.beforeBlockDigest,
        afterBlockDigest:proposal.afterBlockDigest,oldStreets:as,newStreets:bs});
    }
  }
  check(!expected.size,'unapplied measured block proposal');
  const beforeRefs=routeRefs(old,changedIds,changedStreets,extents),afterRefs=routeRefs(next,changedIds,changedStreets,extents);
  return {sourceOnly:true,authorizesWrite:false,mayActivate:false,scope:'existing-block-reflow-no-additions',
    parentPin:pin,district:old.district,previousDigest:obj.digest,candidateDigest:sha(Buffer.from(candidateBytes)),
    counts:{blocks,lots,retainedBayOrdinals:bays,changedBlocks:changed.length,changedPublicObjects:changes.length},
    changed,changes,designTableDigests:{before:hash(old.specs),after:hash(next.specs),legacyBefore:hash(old.legacy),legacyAfter:hash(next.legacy)},routeImpact:{beforeRefs,afterRefs,streetIds:[...changedStreets].sort(),
      selection:'exact public ID or conservative bounding-box intersection, not route clearance',
      originalRouteSectionDigests:Object.fromEntries(['footways','passages','shopping','metro'].map(k=>[k,hash(old[k]??null)])),
      candidateRouteSectionDigests:Object.fromEntries(['footways','passages','shopping','metro'].map(k=>[k,hash(next[k]??null)])),
      completeNationwideReferenceScan:false},
    unresolved:['actual official land and ownership clearance','cross-district complete route dependency replay',
      'original regional survey ledger requires its own approved child/reconciliation, not bypass',
      'original private position, housing, title, lease, parking, transit and save recovery owner proof',
      'unsigned new revision and actual website acceptance']};
}
