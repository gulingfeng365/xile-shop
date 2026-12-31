// Restricted, read-only broad phase for actual running vehicles. This is
// neither a station search nor a dispatcher. The route owner must use the
// verified group, matching vehicle and dispatch tag for the final pose.
import {expectRevision} from '../../../../../site/city2d-map-contract.js';
import {ruralManifest,ruralGroupKey} from './reader.mjs';

export const ruralWindowFormat='world63-rural-views-v1';
export const ruralWindowRoot='links/rural-window/';
export const ruralWindowManifest=ruralWindowRoot+'manifest.json';
export const ruralSliceMs=10000;
const dwell=9000;
const check=ok=>{if(!ok)throw Error('invalid rural vehicle window')};
const int=(v,min=0)=>Number.isSafeInteger(v)&&v>=min;
const safe=v=>typeof v==='string'&&/^[a-zA-Z0-9._:/-]{1,100}$/.test(v);
const digest=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
const districtId=v=>safe(v)&&/^YD-[A-Z0-9]+-[A-Z0-9]+-[A-Z0-9]+$/.test(v);
const box=q=>Array.isArray(q)&&q.length===4&&q.every(Number.isSafeInteger)&&q[2]>0&&q[3]>0;
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const decoder=new TextDecoder('utf-8',{fatal:true});
function touch([x,y],r,[a,b,w,h]){
  const u=Math.max(0,a-x,x-a-w),v=Math.max(0,b-y,y-b-h);
  return u*u+v*v<=r*r;
}
function validateRef(q){
  check(q&&digest(q.digest)&&int(q.bytes,1)&&q.bytes<=1_000_000&&
    /^links\/rural-window\/(manifest|d-[0-9]{4})\.json$/.test(q.key));
}
async function get(read,ref){
  validateRef(ref);
  const bytes=await read(ref.key);
  check((bytes instanceof Uint8Array||bytes instanceof ArrayBuffer)&&bytes.byteLength===ref.bytes);
  const buf=bytes instanceof Uint8Array?new Uint8Array(bytes):new Uint8Array(bytes.slice(0));
  const hash=await crypto.subtle.digest('SHA-256',buf);
  check(Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')===ref.digest);
  return JSON.parse(decoder.decode(buf));
}

export function windowStats(groups){
  check(Array.isArray(groups));
  const seen=new Set(),vehicles=new Set(),services=new Set();
  let boxes=0;
  for(const g of groups){
    check(g&&/^f[a-f0-9]{16}$/.test(g.key)&&!seen.has(g.key)&&/^d[a-f0-9]{16}$/.test(g.tag)&&
      int(g.period,9101)&&Array.isArray(g.vehicles)&&g.vehicles.length>0&&g.period/g.vehicles.length>9100&&
      Array.isArray(g.legs)&&g.legs.length>=2&&g.legs.length<=128&&box(g.bounds));
    seen.add(g.key);
    for(const id of g.vehicles){check(safe(id)&&!vehicles.has(id));vehicles.add(id)}
    const start=g.legs[0].offset;
    check(int(start)&&start<g.period/g.vehicles.length);
    let next=start;
    for(const l of g.legs){
      check(l.offset===next&&int(l.travel,1)&&safe(l.service)&&!services.has(l.service)&&
        ruralGroupKey(l.siteId)===g.key&&Array.isArray(l.boxes)&&
        l.boxes.length===1+Math.ceil(l.travel/ruralSliceMs));
      services.add(l.service);next+=dwell+l.travel;
      const [x,y,w,h]=g.bounds;
      for(const b of l.boxes){
        check(box(b)&&b[0]>=x&&b[1]>=y&&b[0]+b[2]<=x+w&&b[1]+b[3]<=y+h);
        boxes++;
      }
    }
    check(next-start===g.period);
  }
  return {groups:seen.size,vehicles:vehicles.size,calls:services.size,boxes};
}

// Keep only slices touching the requested time interval. Both boundaries
// are closed and expanded by machine rounding to avoid dropping a vehicle
// just before docking or while the previous cycle is still completing.
export function selectWindow(groups,p,rangeM,motionMs,horizonMs=30000){
  check(point(p)&&Number.isFinite(rangeM)&&rangeM>=0&&rangeM<=240&&int(motionMs)&&
    int(horizonMs)&&horizonMs<=30000&&int(motionMs+horizonMs));
  const rows=[],range=rangeM*24;
  const guard=Math.max(2,Math.ceil((motionMs+horizonMs)*Number.EPSILON*4));
  for(const g of groups){
    if(!touch(p,range,g.bounds))continue;
    check(int(g.period,9101)&&Array.isArray(g.vehicles)&&g.vehicles.length>0);
    const first=g.legs[0].offset,h=g.period/g.vehicles.length;
    check(int(first)&&first<h&&h>9100);
    for(const [vehicleIndex,vehicleId] of g.vehicles.entries()){
      const begin=motionMs%g.period-h*vehicleIndex-guard,end=begin+horizonMs+2*guard;
      const startCycle=Math.floor((begin-first)/g.period);
      const lastCycle=Math.floor((end-first)/g.period);
      let selected;
      for(let c=startCycle;c<=lastCycle;c++){
        for(const l of g.legs){
          const at=c*g.period+l.offset;
          if(at>end)break;
          if(at+dwell+l.travel<begin)continue;
          let hit=at+dwell>=begin&&touch(p,range,l.boxes[0]);
          if(!hit&&end>=at+dwell){
            const lo=Math.max(1,1+Math.floor((begin-at-dwell)/ruralSliceMs));
            const hi=Math.min(l.boxes.length-1,1+Math.floor((end-at-dwell)/ruralSliceMs));
            for(let n=lo;n<=hi&&!hit;n++)hit=touch(p,range,l.boxes[n]);
          }
          if(!hit)continue;
          selected??={siteId:l.siteId,key:g.key,vehicleIndex,vehicleId,service:l.service,tag:g.tag,services:[]};
          if(!selected.services.includes(l.service))selected.services.push(l.service);
        }
      }
      if(selected)rows.push(selected);
    }
  }
  return rows;
}

const cache=new WeakMap();
export function ruralWindow({read,view,pin,ruralTablePin,ruralWindowPin}={}){
  if(!ruralWindowPin)return null;
  check(typeof read==='function'&&typeof view?.districtAt==='function');
  validateRef(ruralWindowPin);
  check(ruralWindowPin.key===ruralWindowManifest&&ruralTablePin?.key===ruralManifest&&
    digest(ruralTablePin.digest)&&ruralTablePin.digest===ruralWindowPin.tableDigest);
  const expected={...pin};
  const anchor={key:ruralWindowManifest,bytes:ruralWindowPin.bytes,digest:ruralWindowPin.digest,
    tableDigest:ruralTablePin.digest};
  function pinned(){
    expectRevision(view.pin,expected);expectRevision(pin,expected);
    expectRevision(ruralTablePin.pin,expected);expectRevision(ruralWindowPin.pin,expected);
    check(ruralWindowPin.key===anchor.key&&ruralWindowPin.bytes===anchor.bytes&&
      ruralWindowPin.digest===anchor.digest&&ruralWindowPin.tableDigest===anchor.tableDigest&&
      ruralTablePin.key===ruralManifest&&ruralTablePin.digest===anchor.tableDigest);
  }
  pinned();
  const before=cache.get(view);
  const state=before?.digest===anchor.digest&&before.bytes===anchor.bytes&&before.table===anchor.tableDigest?before:
    {digest:anchor.digest,bytes:anchor.bytes,table:anchor.tableDigest,shards:new Map()};
  cache.set(view,state);
  async function directory(){
    const m=await get(read,anchor);
    expectRevision(m.pin,expected);
    check(m.format===ruralWindowFormat&&m.tableDigest===state.table&&m.sliceMs===ruralSliceMs&&
      Array.isArray(m.districts)&&m.districts.length>0&&m.districts.length<=296);
    const result=new Map(),stats={groups:0,vehicles:0,calls:0,boxes:0};
    for(const [i,q] of m.districts.entries()){
      validateRef(q);
      check(districtId(q.id)&&!result.has(q.id)&&q.key===ruralWindowRoot+'d-'+String(i).padStart(4,'0')+'.json');
      result.set(q.id,q);
      for(const k of Object.keys(stats)){check(int(q.stats?.[k],1));stats[k]+=q.stats[k]}
    }
    check(m.stats?.districts===result.size);
    for(const k of Object.keys(stats))check(m.stats[k]===stats[k]);
    return result;
  }
  async function page(ref){
    const page=await get(read,ref);
    check(page.district===ref.id&&page.format===ruralWindowFormat);
    const stats=windowStats(page.groups);
    for(const [key,value] of Object.entries(stats))check(value===ref.stats[key]);
    return page.groups;
  }
  async function nearby(point,rangeM,motionMs,district,horizonMs=30000){
    selectWindow([],point,rangeM,motionMs,horizonMs);
    pinned();
    check(districtId(district)&&district===view.districtAt(...point));
    const p=[...point];
    const index=await(state.index??=directory().catch(e=>{delete state.index;throw e}));
    pinned();
    const ref=index.get(district);
    if(!ref){check(view.districtAt(...p)===district);return []}
    let promise=state.shards.get(district);
    if(!promise){
      if(state.shards.size>=4)state.shards.delete(state.shards.keys().next().value);
      promise=page(ref).catch(e=>{if(state.shards.get(district)===promise)state.shards.delete(district);throw e});
      state.shards.set(district,promise);
    }
    const groups=await promise;
    pinned();check(view.districtAt(...p)===district);
    return selectWindow(groups,p,rangeM,motionMs,horizonMs);
  }
  return Object.freeze({nearby});
}
