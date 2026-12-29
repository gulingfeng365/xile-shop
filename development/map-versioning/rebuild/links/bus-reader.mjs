// Authenticated server-side bus directory. Read one small manifest, the
// matching city's curb index or one selected dispatcher's full vehicle path.
// No process-wide promise is shared across worker requests.
import {expectRevision} from '../../../../site/city2d-map-contract.js';
import {isLinkPoint,metresBetween} from '../../../../site/city2d-rebuild-link-motion.js';
import {busTablePin as sealed} from './bus-pin.mjs';
import {validBusClock,busFleet,clockTag} from '../../../../site/city2d-rebuild-link-bus.js';

export const busFormat='world63-bus-table-v1';
export const busRoot='links/bus-map/';
export const busManifest=busRoot+'manifest.json';
const silver='silver-bus:01';
const check=ok=>{if(!ok)throw Error('unavailable bus reference')};
const count=x=>Number.isSafeInteger(x)&&x>0;
const bounded=n=>count(n)&&n<=1_000_000;
const decoder=new TextDecoder('utf-8',{fatal:true});
const active=new WeakMap();
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
  b=>b.toString(16).padStart(2,'0')).join('');

export function busSiteId(group,name){
  return (group===silver?'silver-right:':'regional:'+group+':')+name;
}
function keyOf(id){
  if(typeof id!=='string'||id.length>240||!id.length)return;
  const left=id.indexOf(':'),right=id.lastIndexOf(':');
  if(right<0||right===id.length-1)return;
  if(left===right&&id.startsWith('silver-right:'))return silver;
  if(left<right&&id.startsWith('regional:'))return id.slice(left+1,right);
}
function near([west,north,east,south],[x,y],radius){
  return Math.hypot(Math.max(0,west-x,x-east),Math.max(0,north-y,y-south))<=radius*24;
}

async function verified(read,ref){
  check(ref&&bounded(ref.bytes)&&typeof ref.key==='string'&&
    /^links\/bus-map\/(?:manifest|c-\d{2}|r-\d{4})\.json$/.test(ref.key)&&/^[a-f0-9]{64}$/.test(ref.digest));
  const supplied=await read(ref.key);
  check((supplied instanceof ArrayBuffer||supplied instanceof Uint8Array)&&supplied.byteLength===ref.bytes);
  const bytes=new Uint8Array(supplied);
  check(await digest(bytes)===ref.digest);
  return JSON.parse(decoder.decode(bytes));
}
async function inflate(data,size){
  check(count(size)&&size<=6_000_000&&data?.codec==='gzip'&&typeof data.data==='string');
  const packed=Uint8Array.from(atob(data.data),c=>c.charCodeAt(0));
  const reader=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const bytes=new Uint8Array(size);
  let n=0;
  try{
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      check(n+value.length<=size);
      bytes.set(value,n);n+=value.length;
    }
  }finally{await reader.cancel()}
  check(n===size);
  return JSON.parse(decoder.decode(bytes));
}

export function busDirectory({read,view,pin,busTablePin=sealed}){
  if(typeof read!=='function'||!busTablePin)return null;
  const cache=active.get(view);
  const state=cache&&cache.anchor===busTablePin?cache:{anchor:busTablePin};
  active.set(view,state);
  async function manifest(){
    expectRevision(view.pin,pin);
    expectRevision(busTablePin?.pin,pin);
    check(busTablePin.key===busManifest);
    if(state.manifest)return state.manifest;
    const row=await verified(read,busTablePin);
    expectRevision(row.pin,pin);
    check(row.format===busFormat&&Array.isArray(row.cities)&&row.cities.length<=63&&Array.isArray(row.routes)&&
      row.routes.length===row.stats.groups&&row.routes.length<=9999);
    const routes=new Map(row.routes.map(r=>[r.group,r]));
    check(routes.size===row.routes.length);
    state.manifest={routes,cities:row.cities};
    return state.manifest;
  }
  async function group(siteId){
    const key=keyOf(siteId);
    if(!key)return null;
    const ref=(await manifest()).routes.get(key);
    if(!ref)return null;
    if(state.bus?.digest!==ref.digest){
      const data=await inflate(await verified(read,ref),ref.raw);
      check(data.key===key&&data.city===ref.city&&validBusClock(data)&&clockTag(data)===ref.timetableTag&&
        !!data.shortTurn===!!ref.shortTurn&&!!data.shortTurn===!!data.dispatchTag&&
        data.stations?.length===ref.stops&&
        data.calls?.length===ref.calls&&data.stations.every(s=>s.siteId===busSiteId(key,s.name)));
      state.bus={digest:ref.digest,data};
    }
    const g=state.bus.data;
    return g.stations.some(s=>s.siteId===siteId)?g:null;
  }
  async function nearby(point,radius){
    check(isLinkPoint(point)&&Number.isFinite(radius)&&radius>=0&&radius<=800);
    const m=await manifest(),found=[];
    for(const ref of m.cities){
      if(!near(ref.bounds,point,radius))continue;
      if(state.curb?.digest!==ref.digest){
        const data=await verified(read,ref);
        check(data.city===ref.city&&Array.isArray(data.stops)&&data.stops.length===ref.stops);
        state.curb={digest:ref.digest,data};
      }
      for(const [siteId,name,x,y,service,routeName,fleet,headwayMs] of state.curb.data.stops){
        if(metresBetween(point,[x,y])>radius)continue;
        const key=keyOf(siteId);
        check(m.routes.get(key)?.city===ref.city&&siteId===busSiteId(key,name));
        check(typeof service==='string'&&service&&typeof routeName==='string'&&routeName&&
          typeof fleet==='string'&&busFleet(fleet)&&count(headwayMs));
        const trial=key===silver&&service===silver;
        found.push({kind:'bus',siteId,name,city:ref.city,point:[x,y],service,routeName,
          fleet,headwayMs,source:trial?'silver':'regional',originalTrial:trial});
      }
    }
    return found;
  }
  return {nearby,group};
}
