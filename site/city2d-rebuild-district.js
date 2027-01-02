import {metre,across,deep,streetRow} from './city2d-grid.js';
import {layoutBlock,streetRect,contains,overlaps,directions,lane,parkingDepth,parkingLength,walkLine,verge} from './city2d-rebuild-block.js';
import {mapFormat,buildingPrefix,requireId,verifySpec} from './city2d-map-contract.js';

const homes={detached:'独立住宅',lowrise:'低层住宅',midrise:'多层公寓',tower:'高层公寓'};
const integer=Number.isSafeInteger;

// A lift uses one entire physical bay, with its entrance on the sidewalk.
// Only the last ordinal may be reserved during the initial allocation. No
// existing bay changes its number and no public parking is double counted.
export function stationLift(lot,id,name){
  const [x,y,w,h]=lot.bays.at(-1),[dx,dy]=directions[lot.facing];
  const shaft=[x+w/2,y+h/2],offset=walkLine-lane-parkingDepth/2;
  const point=[shaft[0]-dx*offset,shaft[1]-dy*offset];
  return {id:requireId(id),name:requireId(name),district:lot.district,plotId:lot.id,
    point,shaft,rect:[x+6,y+6,w-12,h-12],facing:lot.facing};
}

// A block has two rows of frontages. Its perpendicular edges have a public
// curb strip of the same depth but no numbered bays. A lift can use this
// strip without moving or deleting the parking of any old or new address.
export function sideLift(block,lot,id,name){
  const [x,y,w,h]=block.envelope,[u,v]=lot.point;
  const face=block.vertical?(v-y<h/2?'N':'S'):(u-x<w/2?'W':'E');
  const origin=block.vertical?x:y,span=block.vertical?w:h;
  // Several plots on a long row project to the same corner. Number them
  // from that corner inwards so each can serve a separate lift. Keep the
  // numbering independent of the reservation order and of later edits.
  const along=b=>block.vertical?b.point[1]-y:b.point[0]-x;
  const near=face==='N'||face==='W';
  const rank=block.lots.filter(b=>b.facing===lot.facing&&
    (near?along(b)<along(lot):along(b)>along(lot))).length;
  const inset=verge+6+parkingLength/2+rank*9*metre;
  const mid=origin+((block.vertical?u-x:v-y)<span/2?inset:span-inset);
  const a=Math.max(origin+verge+6,Math.min(mid-parkingLength/2,origin+span-verge-parkingLength-6));
  const bay=block.vertical?[a,face==='N'?y+lane:y+h-lane-parkingDepth,parkingLength,parkingDepth]:
    [face==='W'?x+lane:x+w-lane-parkingDepth,a,parkingDepth,parkingLength];
  const lift=stationLift({id:lot.id,district:lot.district,bays:[bay],facing:face},id,name);
  const protectedAreas=[...block.roads,...block.walks,...block.aprons,...block.crossings,
    ...block.lots.flatMap(b=>[b.rect,b.approach,...b.bays])];
  if(protectedAreas.some(r=>overlaps(r,lift.rect)))throw Error('occupied station shoulder');
  return lift;
}

// A block has two facing rows. Its starting serial is persisted separately
// from the block's position. A negative code references one exact old door.
// Positive and zero codes reference the district's reusable measured designs.
export function readBlock(shard,place,record) {
  const [i,j,nx,ny,axis,rowA,rowB,first]=record;
  if(![i,j,nx,ny,first].every(integer)||i<0||j<0||nx<1||ny<1||nx>4||ny>4||
     ![0,1].includes(axis)||!Array.isArray(rowA)||!Array.isArray(rowB)||first<1)
    throw Error('invalid block record');
  let serial=first;
  const prefix=buildingPrefix(place.id);
  function read(code) {
    if(!integer(code))throw Error('invalid building reference');
    const previous=code<0?shard.legacy[-code-1]:null;
    const spec=shard.specs[code<0?previous?.[1]:code];
    if(!spec)throw Error('unknown building design');
    const number=previous?null:serial++;
    const id=previous?requireId(previous[0]):requireId(prefix+number.toString(36));
    const name=previous?.[2]||place.name+(homes[spec.type]||spec.label||spec.type)+' '+number+'号';
    return {id,district:shard.district,settlementId:place.id,spec,name,source:previous?.[3]??null};
  }
  const block=layoutBlock(streetRect(i,j,nx,ny),axis===1,rowA.map(read),rowB.map(read));
  if(record[9]){
    const list=Array.isArray(record[9][0])?record[9]:[record[9]];
    block.stations=[];
    for(const row of list){
      const [slot,id,name]=row,lot=block.lots[slot<0?-slot-1:slot];
      if(row.length!==3||!integer(slot)||!lot||slot>=0&&lot.bays.length<2)throw Error('invalid station frontage');
      const gate=slot<0?sideLift(block,lot,id,name):stationLift(lot,id,name);
      if(block.stations.some(s=>s.id===id||overlaps(s.rect,gate.rect,8)))throw Error('conflicting lifts');
      block.stations.push(gate);
      if(slot>=0)lot.bays.pop();
    }
  }
  return {...block,i,j,nx,ny,first,end:serial,extension:record[8]===1};
}

export function checkDistrictHeader(shard) {
  const f=shard?.format;
  if(!f||Object.keys(mapFormat).some(k=>f[k]!==mapFormat[k]) ||
     !Array.isArray(shard.legacy)||!Array.isArray(shard.specs)||!Array.isArray(shard.places))throw Error('invalid district header');
  requireId(shard.district); requireId(shard.city); requireId(shard.state);
  for(const s of shard.specs)verifySpec(s);
  return shard;
}

// Only headers and compact block references are indexed. A camera walking
// across a capital does not instantiate every apartment, room or parked car.
const cell=(i,j)=>Math.floor(i/8)+Math.floor(j/8)*Math.ceil(across/8);
// The original serial/door/bucket validation has one shared iterator.
// Only the browser may pause between chunks; no partial district view
// exists until every original validation has completed.
function* indexDistrict(shard,{cacheLimit=128,seal=value=>value}={}) {
  checkDistrictHeader(shard);
  if(!integer(cacheLimit)||cacheLimit<1)throw Error('invalid block cache size');
  const buckets=new Map(),legacy=new Map(),places=new Map(),cache=new Map();
  let indexed=0;
  for(const place of shard.places) {
    const prefix=buildingPrefix(place.id);
    if(places.has(prefix))throw Error('duplicate settlement');
    places.set(prefix,place);
    let serial=1;
    for(const r of place.blocks){
      const [i,j,w,h,,a,b,first]=r;
      if(![i,j,w,h,first].every(integer)||i<0||j<0||i+w>=across||j+h>=deep||w<1||w>4||h<1||h>4||
         first!==serial||![0,1].includes(r[4])||!Array.isArray(a)||!Array.isArray(b)||!(a.length+b.length))
        throw Error('corrupt serial ledger');
      const entry={place,r};
      for(const code of [...a,...b]){
        if(!integer(code)||code>=shard.specs.length)throw Error('unknown design code');
        if(code>=0){serial++;continue}
        const key=shard.legacy[-code-1]?.[0];
        if(!key||legacy.has(key))throw Error('duplicate or missing door');
        legacy.set(key,entry);
      }
      for(let v=j;v<=j+h;v+=8-v%8)for(let u=i;u<=i+w;u+=8-u%8){
        const key=cell(u,v);
        if(!buckets.has(key))buckets.set(key,[]);
        buckets.get(key).push(entry);
      }
      if(++indexed%32===0)yield;
    }
    if(serial-1!==place.highWater)throw Error('unaccounted building serial');
  }
  if(legacy.size!==shard.legacy.length)throw Error('unplaced legacy door');
  function open({place,r}){
    let block=cache.get(r);
    if(block)cache.delete(r);
    else block=seal(readBlock(shard,place,r));
    cache.set(r,block);
    if(cache.size>cacheLimit)cache.delete(cache.keys().next().value);
    return block;
  }
  function around([x,y,w,h]) {
    if(![x,y,w,h].every(Number.isFinite)||w<0||h<0||w>840*100||h>720*100)throw Error('invalid local query');
    // One raw block may occur in several spatial buckets. Deduplicate by
    // that exact signed record before opening it, not by decoded object
    // identity, which can change if the bounded LRU evicts it mid-query.
    const result=[],seen=new Set(),fromI=Math.floor(x/840),fromJ=streetRow(y);
    for(let j=fromJ;j<=streetRow(y+h);j+=8-j%8)for(let i=fromI;i<=Math.floor((x+w)/840);i+=8-i%8){
      for(const entry of buckets.get(cell(i,j))??[]){
        const r=entry.r;
        if(seen.has(r))continue;
        seen.add(r);
        if(!overlaps(streetRect(r[0],r[1],r[2],r[3]),[x,y,w,h],.0001))continue;
        result.push(open(entry));
      }
    }
    return result;
  }
  function locate(id) {
    const old=legacy.get(id);
    if(old)return open(old).lots.find(q=>q.id===id)??null;
    if(typeof id!=='string'||!id.startsWith('xlb-'))return null;
    const sep=id.lastIndexOf('-');
    if(sep<=4)return null;
    const place=places.get(id.slice(0,sep+1));
    const serial=parseInt(id.slice(sep+1),36);
    if(!place||!integer(serial)||serial<1||serial>place.highWater)return null;
    let lo=0,hi=place.blocks.length;
    while(lo<hi){
      const mid=(lo+hi)>>>1;
      if(place.blocks[mid][7]<=serial)lo=mid+1;
      else hi=mid;
    }
    const r=place.blocks[lo-1];
    return r?open({place,r}).lots.find(q=>q.id===id)??null:null;
  }
  function at(x,y) {
    return around([x,y,0,0]).find(b=>contains(b.envelope,x,y))??null;
  }
  return Object.freeze({district:shard.district,around,at,locate,metro:shard.metro??null,footways:shard.footways??null,
    passages:shard.passages??[],shopping:shard.shopping??null,
    // Stable settlement-local range for anonymous activity sampling. The
    // ordinal partition must not depend on camera order or cache evictions.
    blockSlot(block){
      const id=block?.lots?.[0]?.settlementId;
      const p=id&&places.get(buildingPrefix(id));
      if(!p)return null;
      const index=p.blocks.findIndex(r=>r[0]===block.i&&r[1]===block.j&&r[7]===block.first);
      return index<0?null:{placeId:id,index,count:p.blocks.length};
    },
    info:()=>({blocksCached:cache.size,buckets:buckets.size,legacy:legacy.size}),
    *blocks(){for(const place of shard.places)for(const r of place.blocks)yield open({place,r})}
  });
}

// Server/Worker and existing synchronous callers retain the original
// single complete result and precisely the same validation failures.
export function openDistrict(shard,options={}){
  const index=indexDistrict(shard,options);
  for(let step=index.next();;step=index.next())if(step.done)return step.value;
}

// The official browser's existing read scheduler supplies nextTurn.
// A chunk is synchronous (including original header/spec checks), so a
// single chunk or host GC can exceed 6 ms. Do not start another chunk
// after the admission deadline without giving the browser a turn.
export async function openDistrictAsync(shard,{nextTurn,...options}={}){
  if(typeof nextTurn!=='function')throw Error('invalid district index scheduler');
  const index=indexDistrict(shard,options);
  let until=performance.now()+6;
  for(let step=index.next();;step=index.next()){
    if(step.done)return step.value;
    if(performance.now()>=until){await nextTurn();until=performance.now()+6;}
  }
}
