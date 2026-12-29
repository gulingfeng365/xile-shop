// Decode the sealed service proof, including secondary routes that call at
// the same station. A route serving an extension transfer is never retired
// solely on the basis of a walk from its primary origin.
import {openDistrict,readBlock} from '../../../site/city2d-rebuild-district.js';
import {isRetailStore} from '../../../site/city2d-rebuild-services.js';
import {buildingPrefix} from '../../../site/city2d-map-contract.js';
import {metre} from '../../../site/city2d-grid.js';

const assert=(ok,message)=>{if(!ok)throw Error(message)};
const key=(p,q)=>Math.max(Math.abs(p[0]-q[0]),Math.abs(p[1]-q[1]));
const frame=([x,y])=>[x-y,x+y];
export function walkBounds(homes){
  const lo=[Infinity,Infinity],hi=[-Infinity,-Infinity];
  for(const h of homes)for(const [i,n] of frame(h.point).entries()){
    lo[i]=Math.min(lo[i],n);
    hi[i]=Math.max(hi[i],n);
  }
  // The graph is an orthogonal street grid. The maximum L1 distance to
  // a group is the max of four differences, even on the irregular row.
  return lot=>{
    const p=frame(lot.point);
    return Math.max(key(p,lo),key(p,hi))/metre;
  };
}

function shopsOf(shard){
  const out=[],store=shard.specs.map(isRetailStore);
  const match=code=>store[code<0?shard.legacy[-code-1][1]:code];
  for(const p of shard.places)for(const r of p.blocks){
    if(!r[5].some(match)&&!r[6].some(match))continue;
    for(const lot of readBlock(shard,p,r).lots)if(isRetailStore(lot.spec))out.push(lot);
  }
  return out;
}

// The service proof contains one walk/rail/transfer record per dwelling
// door. Passage records describe a route leg and are not additional homes.
// Reconcile against the actual parcel ledger, especially rural doors with
// slot -1 that have no explicit row in shopping.doors.
function catchments(shard,proof,byPlace){
  const groups=new Map(proof.map(q=>[q.place,q]));
  assert(proof.length===groups.size,'duplicate service catchment');
  for(const place of shard.places){
    const prefix=buildingPrefix(place.id),homes=new Set(),extension=new Set();
    for(const r of place.blocks){
      let serial=r[7];
      for(const row of [r[5],r[6]])for(const code of row){
        const old=code<0?shard.legacy[-1-code]:null;
        const id=old?old[0]:prefix+(serial++).toString(36);
        if(shard.specs[old?old[1]:code].kind!=='housing')continue;
        homes.add(id);
        if(r[8]===1)extension.add(id);
      }
    }
    if(!homes.size)continue;
    const q=groups.get(place.id),rural=byPlace.get(place.id);
    assert(q?.district===shard.district&&q.kind===(rural?'rural':'local')&&!q.pending.length,
      'missing or incomplete service catchment '+place.id);
    for(const [id] of q.walk)
      assert(!rural?.line&&homes.delete(id),'unexpected walking assignment '+id);
    for(const [id,slot] of q.rail)
      assert(Number.isSafeInteger(slot)&&(rural?slot===-1:slot>=0)&&homes.delete(id),'unexpected rail assignment '+id);
    for(const [id,shop,lines] of q.transfers){
      const feeder=shard.metro.access?.find(a=>a.settlement===place.id&&a.mode==='metro');
      assert(rural?.line&&feeder?.line&&lines.length===2&&lines[0]===feeder.line&&lines[1]===rural.line&&
        shop===rural.targetDoor&&extension.has(id)&&homes.delete(id),'unknown transfer '+id);
    }
    assert(!homes.size,'unreported homes '+place.id);
    groups.delete(place.id);
  }
  assert(!groups.size,'unknown service catchment');
}

// An extra lift may have its own ID and coordinates, yet meet its parent
// platform at exactly the same boarding stop. Count track stops only.
export function distinctPlatforms(line){
  if(line?.stations?.length!==2)return false;
  const [a,b]=line.stations;
  const valid=s=>s?.id&&Number.isSafeInteger(s.trackIndex)&&s.trackIndex>=0&&
    Array.isArray(s.platform)&&s.platform.length===2&&s.platform.every(Number.isFinite);
  return !!(valid(a)&&valid(b)&&a.id!==b.id&&a.trackIndex!==b.trackIndex&&
    key(a.platform,b.platform)>0&&!a.exits?.some(e=>e.id===b.id)&&!b.exits?.some(e=>e.id===a.id));
}

export function shortBranches(shard,proof){
  const {routes,doors}=shard.shopping;
  const view=openDistrict(shard),lines=new Map(shard.metro.lines.map(s=>[s.id,s]));
  const byPlace=new Map(),groups=new Map(),assigned=new Map(doors),exempt=new Set();
  for(const row of shard.metro.regional){
    if(row.kind==='rural')byPlace.set(row.settlement,row);
    if(!row.line||!['local','rural'].includes(row.kind))continue;
    const line=lines.get(row.line);
    assert(line?.id.startsWith('xlr-')&&distinctPlatforms(line)&&Number.isFinite(line.lengthM)&&line.lengthM>0,'invalid branch');
    if(line.lengthM>=1000)continue;
    assert(!groups.has(row.line),'duplicate short service');
    groups.set(row.line,{row,line,ids:[],venues:new Set([row.targetDoor])});
  }
  assert(assigned.size===doors.length,'duplicate shopping assignment');
  catchments(shard,proof,byPlace);
  for(const group of proof){
    for(const [,,ids] of group.transfers)for(const id of ids)exempt.add(id);
    for(const [home,slot] of group.rail){
      const service=slot<0?byPlace.get(group.place)?.line:routes[slot]?.[0];
      assert(service&&((slot===-1&&!assigned.has(home))||assigned.get(home)===slot),'incorrect service membership');
      if(slot>=0)assigned.delete(home);
      const target=groups.get(service);
      if(target){
        target.ids.push(home);
        if(slot>=0)target.venues.add(routes[slot][3]);
      }
    }
  }
  assert(!assigned.size,'missing assigned households');
  const shops=groups.size?shopsOf(shard):[];
  return [...groups.values()].map(({row,line,ids,venues})=>{
    const blocked=exempt.has(line.id);
    assert(new Set(ids).size===ids.length&&(blocked||ids.length),'missing service catchment '+line.id);
    const homes=ids.map(h=>view.locate(h)),shop=view.locate(row.targetDoor);
    assert(homes.every(h=>h?.spec.kind==='housing')&&isRetailStore(shop?.spec),'invalid address type');
    const limit=walkBounds(homes);
    const options=blocked?[]:shops.map(lot=>({lot,max:limit(lot),preferred:venues.has(lot.id)}))
      .filter(q=>q.lot.id!==shop.id&&q.max<=800)
      .sort((a,b)=>Number(b.preferred)-Number(a.preferred)||a.max-b.max||a.lot.id.localeCompare(b.lot.id))
      .map(q=>q.lot);
    return {view,line,homes,shop,shops:options,blocked,kind:row.kind,sourceDoor:row.sourceDoor,
      lowerM:blocked?null:limit(shop)};
  });
}
