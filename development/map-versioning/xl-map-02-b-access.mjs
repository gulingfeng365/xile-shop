// XL-MAP-02 B: offline, bounded local door/road compatibility evidence.
// Never use this as arrival, title, bus operation or transaction authority.
import {territories} from '../../site/city2d-territories.js';
import {capitals} from '../../site/city2d-cities.js';
import {districtInfillSites} from '../../site/city2d-district-infill-manifest.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {national,pixelsPerKm,metre} from '../../site/city2d-grid.js';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
const directions=[[1,0],[0,1],[-1,0],[0,-1]];
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
export const createAccessMap=()=> {
  if(!national) throw new Error('CITY_NATIONAL=1 required');
  return expand(region(simulate(0)),0,()=>{});
};
// A verified path ends on the first collision-free road boundary. It does
// NOT grant permission to cross the carriageway, enter the building or board.
export function localDoorAccess(world,tile,id,{limit=160,nodeBudget=1200}={}){
  if(!Number.isSafeInteger(limit)||limit<4||limit>320||!Number.isSafeInteger(nodeBudget)||nodeBudget<1||nodeBudget>10000)throw new RangeError('invalid access budget');
  const stop=tile?.stops?.[id],origin=stop?.slice(0,2);
  const fail=reason=>({id,status:'unverified',reason,origin:point(origin)?origin:null,path:null});
  if(!point(origin))return fail('missing-door');
  function probe(x,y){
    if(world.at(x,y)?.key!==tile.key||blocker('street',x,y,world,true))return 'blocked';
    return pedestrianRoadPlace(tile,x,y)??'clear';
  }
  if(probe(...origin)!=='clear')return fail('door-not-clear-off-road');
  const result=path=>({id,status:'local-road-edge',origin,path,distanceMetres:path.reduce((n,p,k)=>n+Math.hypot(p[0]-(k?path[k-1][0]:origin[0]),p[1]-(k?path[k-1][1]:origin[1])),0)/metre});
  for(const [dx,dy] of directions)for(let n=1;n<=limit;n++){
    const p=[origin[0]+dx*n,origin[1]+dy*n],kind=probe(...p);
    if(kind==='blocked')break;
    if(kind!=='clear')return result([p]);
  }
  // Search bounded elbows, verifying each one-unit segment. Preserve the
  // actual path rather than shortcutting diagonally across an obstacle.
  const queue=[{p:origin,prev:-1}],seen=new Set(['0,0']);
  for(let h=0;h<queue.length&&h<nodeBudget;h++){
    const {p:[x,y]}=queue[h];
    for(const [dx,dy] of directions){
      const end=[x+4*dx,y+4*dy],key=end.map((v,i)=>v-origin[i]).join(',');
      if(seen.has(key))continue;
      for(let n=1;n<=4;n++){
        const p=[x+n*dx,y+n*dy];
        if(Math.abs(p[0]-origin[0])+Math.abs(p[1]-origin[1])>limit)break;
        const kind=probe(...p);
        if(kind==='blocked')break;
        if(kind!=='clear'){
          const path=[p];for(let idx=h;idx>0;idx=queue[idx].prev)path.push(queue[idx].p);
          return result(path.reverse());
        }
        if(n===4){seen.add(key);queue.push({p,prev:h})}
      }
    }
  }
  return fail('bounded-search-unverified');
}
export function districtAccessInventory(world){
  const rows=new Map(territories.filter(t=>t.tier==='district').map(t=>[t.id,{districtId:t.id,cityId:t.parentId,doors:[],sample:null}]));
  const cities=new Map(territories.filter(t=>t.tier==='city').map(t=>[t.id,t.parentId]));
  const samples=[...capitals,...districtInfillSites];
  for(const q of samples){
    const x=q.i*width+300,y=originY(q.j)+200,actual=districtAtKm([x/pixelsPerKm,y/pixelsPerKm]);
    const row=rows.get(actual);
    if(!row||q.district&&q.district!==actual||row.sample)throw new Error('ambiguous district sample: '+q.name);
    const tile=world.at(x,y);
    row.sample={i:q.i,j:q.j,key:tile.key};
    row.doors=(tile.lots??[]).filter(l=>l.use).map(l=>({...localDoorAccess(world,tile,l.plotId),use:l.use,facing:l.facing}));
  }
  return [...rows.values()].map(row=>({...row,stateId:cities.get(row.cityId),coverage:row.sample?'one-mapped-block':'unverified',verifiedDoors:row.doors.filter(d=>d.status==='local-road-edge').length}));
}
// Compare exact stable IDs in the supplied before/after mapped blocks.
// A changed origin requires the old point to be explicitly reviewed; do not
// automatically move existing saves. Unknown or lost proof blocks acceptance.
export function compareDoorAccess(before,after){
  const byId=new Map(after.map(d=>[d.id,d]));
  if(byId.size!==after.length||new Set(before.map(d=>d.id)).size!==before.length)throw new Error('duplicate door ID');
  return before.flatMap(old=>{
    const next=byId.get(old.id);
    if(!next)return [{id:old.id,reason:'removed-door'}];
    if(JSON.stringify(old.origin)!==JSON.stringify(next.origin))return [{id:old.id,reason:'changed-origin-review-required'}];
    if(old.status==='local-road-edge'&&next.status!=='local-road-edge')return [{id:old.id,reason:'lost-local-road-access'}];
    return [];
  });
}
