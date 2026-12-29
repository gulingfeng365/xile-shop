import {metre as m} from '../../../site/city2d-grid.js';
import {sideLift} from '../../../site/city2d-rebuild-district.js';
import {walkBoth} from './regional.mjs';

const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])/m;
const key=b=>b.i+','+b.j;
const order=(a,b)=>a.cost-b.cost||(a.lot.id<b.lot.id?-1:a.lot.id>b.lot.id?1:0);

// Stand on the unnumbered side curb, preserve every parking bay and avoid
// another traveller's door. Prefer the closest available frontage with a
// measured path in both directions. Never infer a path from a radius.
export function* choices(view,ground,used,door,id,name,cap=775){
  const seen=new Set(),sites=new Set(),[x,y]=door.point;
  let nearby;
  function connected(p){
    if(!nearby){
      // A failed direct search can indicate an entire disconnected block.
      // Traverse each reachable corner once within the walk radius before
      // paying for another independent shortest-path query.
      const todo=ground.anchors(door.point).map(a=>a.node);
      nearby=new Set(todo.map(a=>a.key));
      while(todo.length){
        const current=todo.pop();
        for(const {node} of ground.neighbours(current)){
          if(nearby.has(node.key)||distance(node.p,door.point)>cap+180)continue;
          nearby.add(node.key);todo.push(node);
        }
      }
    }
    return ground.anchors(p).some(a=>nearby.has(a.node.key));
  }
  for(const radius of [35,100,260,550,750]){
    const r=m*Math.min(radius,cap),list=[];
    for(const b of view.around([x-r,y-r,2*r,2*r])){
      const k=key(b);
      if(seen.has(k))continue;
      seen.add(k);
      for(const lot of b.lots){
        if(lot.settlementId!==door.settlementId)continue;
        const lift=sideLift(b,lot,id,name),cost=distance(lift.point,door.point);
        const slot=lift.shaft.join(',');
        if(cost>cap||used.has(slot)||sites.has(slot))continue;
        sites.add(slot);
        list.push({lot,lift,k:slot,cost});
      }
    }
    for(const site of list.sort(order)){
      if(nearby&&!connected(site.lift.point))continue;
      const walk=walkBoth(ground,site.lift.point,door.point,cap);
      if(walk==null&&!nearby)connected(site.lift.point);
      if(walk!=null)yield {...site,walk};
    }
    if(radius>=cap)break;
  }
}
