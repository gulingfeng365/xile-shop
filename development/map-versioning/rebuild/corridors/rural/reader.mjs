// Worker-side loader. Nothing is selected until the caller supplies a
// separate map-bound ruralTablePin. No schedule follows a mutable pointer.
import {ruralReplacements} from './replacement.mjs';
import {expectRevision} from '../../../../../site/city2d-map-contract.js';
import {ruralModel} from '../../../../../site/city2d-rebuild-rural-stop.js';
export {verifyRuralStop} from '../../../../../site/city2d-rebuild-rural-stop.js';

export const ruralFormat='world63-rural-table-v1';
export const ruralRoot='links/rural-map/';
export const ruralManifest=ruralRoot+'manifest.json';
export const ruralSiteId=(key,index)=>'rural:'+key+':'+index;
export const ruralGroupKey=id=>typeof id==='string'&&id.length<156?
  /^rural:(f[a-f0-9]{16}):(?:0|[1-9][0-9]{0,2})$/.exec(id)?.[1]:null;
const verify=ok=>{if(!ok)throw Error('invalid rural timetable')};
const int=(x,n=0)=>Number.isSafeInteger(x)&&x>=n;
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const close=(a,b)=>Math.abs(a-b)<1e-5;
const safe=k=>typeof k==='string'&&/^[a-zA-Z0-9._:/-]{1,100}$/.test(k);
const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),
  v=>v.toString(16).padStart(2,'0')).join('');
export async function dispatchTag(g){
  const {dispatchTag,...data}=g;
  return 'd'+(await digest(encoder.encode(JSON.stringify(data)))).slice(0,16);
}

export function validRuralGroup(g){
  if(!g||!ruralModel(g.fleet)||!int(g.city)||g.city>=63||!safe(g.district)||
    !Array.isArray(g.vehicles)||!g.vehicles.length||!g.vehicles.every(safe)||
    g.vehicles[0]!==g.vehicleId||new Set(g.vehicles).size!==g.vehicles.length||
    !Number.isFinite(g.period)||g.period/g.vehicles.length<=9100||
    !Array.isArray(g.stations)||g.stations.length<2||g.stations.length>64||
    !Array.isArray(g.calls)||g.calls.length<2||g.calls.length>128)return false;
  const names=new Set(),seen=new Set(),identities=new Set();
  for(const [i,s] of g.stations.entries()){
    if(!s||s.siteId!==ruralSiteId(g.key,i)||ruralGroupKey(s.siteId)!==g.key||
       !s.name||typeof s.name!=='string'||s.name.length>104||names.has(s.name)||
       !safe(s.service)||!safe(s.anchorId)||!Number.isFinite(s.heading)||
       ![s.anchor,s.approach,s.street,s.door,s.axisPoint,s.prev,s.next].every(point))return false;
    names.add(s.name);
  }
  const startTime=g.phaseMs??0;
  if(!int(startTime)||startTime>=g.period/g.vehicles.length)return false;
  let t=startTime;
  for(const [i,c] of g.calls.entries()){
    const a=g.stations[c?.from],b=g.stations[c?.to];
    if(!c||!a||!b||a===b||!int(c.from)||!int(c.to)||!safe(c.service)||identities.has(c.service)||
       typeof c.name!=='string'||!c.name||c.name.length>104||c.offset!==t||
       g.calls[(i+1)%g.calls.length]?.from!==c.to||!Number.isFinite(c.length)||c.length<=0||
       !Number.isFinite(c.travel)||c.travel<=0||!Array.isArray(c.rows)||c.rows.length<2)return false;
    identities.add(c.service);seen.add(c.from);
    const start=c.rows[0],end=c.rows.at(-1);
    const hit=(s,row)=>Array.isArray(row)&&[1,2].every(k=>close(s.axisPoint[k-1],row[k]))&&
      close(Math.cos(s.heading),Math.cos(row[3]))&&close(Math.sin(s.heading),Math.sin(row[3]));
    if(!hit(a,start)||!hit(b,end)||start[0]!==0||start[4]!==0||end[0]!==c.travel||end[4]!==c.length)return false;
    let prev;
    for(const p of c.rows){
      if(!Array.isArray(p)||p.length!==5||!p.every(Number.isFinite))return false;
      if(prev){
        const delta=Math.hypot(p[1]-prev[1],p[2]-prev[2]);
        if(!(p[0]>prev[0])||!(delta>0)||!close(p[4]-prev[4],delta)||
          delta/(p[0]-prev[0])>.36+1e-6||Math.cos(p[3]-prev[3])<.97)return false;
      }
      prev=p;
    }
    t+=9000+c.travel;
  }
  return seen.size===g.stations.length&&t-startTime===g.period&&
    g.stations.every((s,i)=>g.calls.find(c=>c.from===i).service===s.service);
}

async function readChecked(read,ref){
  verify(int(ref?.bytes,1)&&ref.bytes<=1_000_000&&
    /^links\/rural-map\/(manifest|c-[0-9]{2}|g-[a-f0-9]{16})\.json$/.test(ref.key)&&
    /^[a-f0-9]{64}$/.test(ref.digest));
  const raw=await read(ref.key);
  verify((raw instanceof ArrayBuffer||raw instanceof Uint8Array)&&raw.byteLength===ref.bytes);
  const bytes=new Uint8Array(raw);
  verify(await digest(bytes)===ref.digest);
  return JSON.parse(decoder.decode(bytes));
}
async function inflate(envelope,size){
  verify(envelope?.codec==='gzip'&&typeof envelope.data==='string'&&int(size,1)&&size<=4_000_000);
  const packed=Uint8Array.from(atob(envelope.data),c=>c.charCodeAt(0));
  const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const buffer=new Uint8Array(size);
  let n=0;
  try{
    for(;;){
      const {done,value}=await stream.read();
      if(done)break;
      verify(n+value.length<=size);
      buffer.set(value,n);n+=value.length;
    }
  }finally{await stream.cancel()}
  verify(n===size);
  return JSON.parse(decoder.decode(buffer));
}

function immutable(data){
  if(data&&typeof data==='object'){
    for(const key of Object.keys(data))immutable(data[key]);
    Object.freeze(data);
  }
  return data;
}
const cache=new WeakMap();
export function ruralDirectory({read,view,pin,ruralTablePin}={}){
  if(!ruralTablePin||typeof read!=='function')return null;
  expectRevision(view.pin,pin);expectRevision(ruralTablePin.pin,pin);
  verify(ruralTablePin.key===ruralManifest);
  const before=cache.get(view);
  const state=before?.digest===ruralTablePin.digest?before:{digest:ruralTablePin.digest};
  cache.set(view,state);
  async function index(){
    expectRevision(view.pin,pin);
    if(!state.index){
      const m=await readChecked(read,ruralTablePin);
      expectRevision(m.pin,pin);
      verify(m.format===ruralFormat&&Array.isArray(m.cities)&&m.cities.length<=63&&
        Array.isArray(m.routes)&&m.routes.length<=9999&&m.routes.length===m.stats.groups);
      const refs=new Map(m.routes.map(r=>[r.group,r]));
      verify(refs.size===m.routes.length);
      const candidates=new Map();
      for(const ref of refs.values())for(const id of ref.lines??[]){
        verify(safe(id)&&id.startsWith('xlr-')&&!candidates.has(id));
        candidates.set(id,ref.group);
      }
      state.index={refs,cities:m.cities,candidates};
    }
    return state.index;
  }
  async function group(siteId){
    const key=ruralGroupKey(siteId);
    if(!key)return null;
    const ref=(await index()).refs.get(key);
    if(!ref)return null;
    verify(ref.key===ruralRoot+'g-'+key.slice(1)+'.json');
    let loaded=state.route;
    if(loaded?.digest!==ref.digest){
      const g=await inflate(await readChecked(read,ref),ref.raw);
      verify(validRuralGroup(g)&&g.key===key&&g.city===ref.city&&
        g.dispatchTag===ref.tag&&g.dispatchTag===await dispatchTag(g));
      state.route=loaded={digest:ref.digest,group:immutable(g)};
    }
    const g=loaded.group;
    return g.stations.some(s=>s.siteId===siteId)?g:null;
  }
  async function nearby(p,rangeM){
    verify(point(p)&&Number.isFinite(rangeM)&&rangeM>=0&&rangeM<=800);
    const {refs,cities}=await index(),[x,y]=p,d=rangeM*24,rows=[];
    for(const ref of cities){
      const [l,t,r,b]=ref.bounds;
      if(x<l-d||x>r+d||y<t-d||y>b+d)continue;
      verify(ref.key===ruralRoot+'c-'+String(ref.city).padStart(2,'0')+'.json');
      let loaded=state.city;
      if(loaded?.digest!==ref.digest){
        const data=await readChecked(read,ref);
        verify(data.city===ref.city&&Array.isArray(data.stops)&&data.stops.length===ref.stops);
        state.city=loaded={digest:ref.digest,stops:immutable(data.stops)};
      }
      for(const [siteId,name,u,v,service,anchorId,anchor,routeName,fleet,headwayMs,approach] of loaded.stops){
        if(Math.hypot(x-u,y-v)>d)continue;
        verify(refs.get(ruralGroupKey(siteId))?.city===ref.city&&point([u,v])&&point(anchor)&&
          (approach===undefined||point(approach))&&ruralModel(fleet)&&int(headwayMs,9100)&&typeof routeName==='string'&&routeName);
        rows.push({kind:'bus',siteId,name,city:ref.city,point:[u,v],service,anchorId,anchor,routeName,fleet,headwayMs,approach});
      }
    }
    return rows;
  }
  async function lines(){return [...(await index()).candidates.keys()].sort()}
  async function has(lineId){return (await index()).candidates.has(lineId)}
  async function replacement(lineId){
    const key=(await index()).candidates.get(lineId);
    if(!key)return null;
    const g=await group(ruralSiteId(key,0));
    const result=ruralReplacements(g).find(q=>q.lineId===lineId);
    verify(result);
    return result;
  }
  return {nearby,group,lines,has,replacement};
}
