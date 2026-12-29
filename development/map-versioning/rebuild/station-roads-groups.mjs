// Decode the sealed service proof, including secondary routes that call at
// the same station. A route serving an extension transfer is never retired
// solely on the basis of a walk from its primary origin.
import {openDistrict,readBlock} from '../../../site/city2d-rebuild-district.js';
import {isRetailStore} from '../../../site/city2d-rebuild-services.js';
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

export function shortBranches(shard,proof){
  const {routes,doors}=shard.shopping;
  const view=openDistrict(shard),lines=new Map(shard.metro.lines.map(s=>[s.id,s]));
  const byPlace=new Map(),groups=new Map(),assigned=new Map(doors),exempt=new Set();
  for(const row of shard.metro.regional){
    if(row.kind==='rural')byPlace.set(row.settlement,row);
    if(!row.line||!['local','rural'].includes(row.kind))continue;
    const line=lines.get(row.line);
    assert(line?.id.startsWith('xlr-')&&line.stations.length===2,'invalid branch');
    if(line.lengthM>=1000)continue;
    assert(!groups.has(row.line),'duplicate short service');
    groups.set(row.line,{row,line,ids:[],venues:new Set([row.targetDoor])});
  }
  for(const group of proof){
    assert(group.district===shard.district&&!group.pending.length,'incomplete prior shopping catchment');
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
