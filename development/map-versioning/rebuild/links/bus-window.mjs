// A conservative moving bounding box, in metres relative to a real stop,
// for each six-second interval. The original dispatcher's exact motion
// and the map's current district are applied after this coarse filter.
import {expectRevision} from '../../../../site/city2d-map-contract.js';
import {metre} from '../../../../site/city2d-grid.js';
import {isLinkPoint,motionTime} from '../../../../site/city2d-rebuild-link-motion.js';

export const busWindowFormat='world63-bus-street-v1';
export const busWindowRoot='links/bus-window/';
export const busBinMs=6000;
const check=v=>{if(!v)throw Error('unavailable bus window')};
const decoder=new TextDecoder('utf-8',{fatal:true});
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
const near=(x,y,r,b,i=0)=>Math.hypot(Math.max(0,b[i]-x,x-b[i+2]),Math.max(0,b[i+1]-y,y-b[i+3]))<=r;
const live=new WeakMap();

export function withinBusWindow(group,point,radius,ms,horizon){
  const [x,y]=point,k=group.period,bins=group.bins,n=bins.length/4;
  check(Number.isFinite(k)&&k>=busBinMs&&n===Math.ceil(k/busBinMs));
  const phase=ms-Math.floor(ms/k)*k;
  const lo=Math.max(0,Math.floor(phase/busBinMs));
  const localX=(x-group.x)/metre,localY=(y-group.y)/metre;
  // Include both sides of exact bin boundaries and the wrap. Since the
  // caller can request several cycles, bound the work to one full scan.
  const hit=j=>near(localX,localY,radius,bins,4*j);
  for(let j=lo;j<n&&j*busBinMs<=phase+horizon+.00001;j++)if(hit(j))return true;
  for(let j=0;j<n&&k+j*busBinMs<=phase+horizon+.00001;j++)if(hit(j))return true;
  return false;
}
export function busWindow({pin,view,read,busTablePin:table,busWindowPin:anchor}={}){
  if(!table||!anchor)return null;
  expectRevision(view.pin,pin);expectRevision(table.pin,pin);expectRevision(anchor.pin,pin);
  check(table.digest===anchor.tableDigest&&anchor.key===busWindowRoot+'manifest.json');
  const cached=live.get(view),state=cached?.digest===anchor.digest?cached:{digest:anchor.digest};
  live.set(view,state);
  async function load(ref,name){
    check(ref.key===busWindowRoot+name&&Number.isSafeInteger(ref.bytes)&&ref.bytes>0&&ref.bytes<=1_000_000);
    const b=await read(ref.key);
    check((b instanceof ArrayBuffer||b instanceof Uint8Array)&&b.byteLength===ref.bytes);
    check(hex(await crypto.subtle.digest('SHA-256',b))===ref.digest);
    return JSON.parse(decoder.decode(b));
  }
  async function nearby(point,rangeM,ms,district,horizon=30000){
    check(isLinkPoint(point)&&Number.isFinite(rangeM)&&rangeM>=0&&rangeM<=240&&motionTime(ms)&&
      motionTime(horizon)&&horizon<=30000&&district&&view.districtAt(...point)===district);
    if(!state.index){
      const m=await load(anchor,'manifest.json');
      expectRevision(m.pin,pin);
      check(m.tableDigest===table.digest&&m.format===busWindowFormat&&m.binMs===busBinMs&&
        Array.isArray(m.cities)&&m.cities.length<=63&&m.cities.every(c=>Number.isSafeInteger(c.city)&&c.city>=0&&c.city<63));
      state.index=m.cities;
    }
    const [x,y]=point,found=[];
    for(const c of state.index){
      if(!near(x,y,rangeM*metre,c.bounds))continue;
      if(state.city?.digest!==c.digest){
        const item=await load(c,'c-'+String(c.city).padStart(2,'0')+'.json');
        check(item.city===c.city&&item.groups.length===c.groups&&item.tableDigest===table.digest);
        state.city={digest:c.digest,groups:item.groups};
      }
      for(const g of state.city.groups){
        if(!withinBusWindow(g,point,rangeM,ms,horizon))continue;
        const {siteId,key,vehicleId,tag}=g;
        found.push({siteId,key,vehicleId,tag,vehicleIndex:0});
      }
    }
    return found;
  }
  return {nearby};
}
