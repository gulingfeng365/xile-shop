// Static walking seam evidence over existing public map blocks. This is not a
// replacement route engine, a real-time door/seat owner, or arrival authority.
import {districtAccessInventory} from './xl-map-02-b-access.mjs';
import {width,originY} from '../../site/city2d-region.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {pixelsPerKm,metre} from '../../site/city2d-grid.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace,pedestrianWalkingPenalty} from '../../site/city2d-streets.js';
import {findFootPath} from '../../site/city2d-journey-guide.js';

const directions=[['east',1,0],['west',-1,0],['south',0,1],['north',0,-1]];
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const same=(a,b)=>point(a)&&point(b)&&a[0]===b[0]&&a[1]===b[1];
const district=p=>districtAtKm(p.map(v=>v/pixelsPerKm));
const tileAt=(world,i,j)=>world.at(i*width+300,originY(j)+200);
const reject=(reason)=>({status:'unverified',reason,path:null,formalArrival:false,operatingTransit:null});
function ground(world,keys,x,y,allowRoad=false){
  const t=world.at(x,y);
  return t&&keys.has(t.key)&&!blocker('street',x,y,world,true)&&(allowRoad||pedestrianRoadPlace(t,x,y)!=='road');
}
function samples(a,b,visit){
  const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])));
  for(let i=0;i<=n;i++){
    const p=a.map((v,k)=>v+(b[k]-v)*i/n);
    if(!visit(p))return false;
  }
  return true;
}
function door(world,tile,id){
  const stop=tile?.stops&&typeof id==='string'&&Object.hasOwn(tile.stops,id)?tile.stops[id]:null;
  const p=Array.isArray(stop)?stop.slice(0,2):null;
  if(!point(p)||!tile.lots?.some(l=>l.plotId===id&&l.use)||world.at(...p)?.key!==tile.key)return null;
  return {id,point:p,tileKey:tile.key,districtId:district(p)};
}
function doors(world,tile){
  return (tile?.lots??[]).filter(l=>l.use).map(l=>door(world,tile,l.plotId)).filter(Boolean).filter(d=>d.districtId&&ground(world,new Set([tile.key]),...d.point));
}
/** Exact endpoints and two adjacent block addresses supplied by the current
 * map owner, with a deterministic node cap. No global/public cache mutation. */
export function proveWalkingSeam(world,{from,to,maxNodes=1600,allowRoadFallback=true,cell=12}){
  return proveStaticConnection(world,{from,to,maxNodes,allowRoadFallback,withinBlock:false,cell});
}
export function proveWithinBlock(world,{from,to,maxNodes=1600,cell=12}){
  return proveStaticConnection(world,{from,to,maxNodes,allowRoadFallback:false,withinBlock:true,cell});
}
function proveStaticConnection(world,{from,to,maxNodes,allowRoadFallback,withinBlock,cell}){
  if(![4,6,8,12].includes(cell))throw new RangeError('invalid bounded foot grid');
  if(typeof allowRoadFallback!=='boolean')throw new TypeError('invalid road fallback policy');
  if(!Number.isSafeInteger(maxNodes)||maxNodes<1||maxNodes>5000)throw new RangeError('invalid seam budget');
  if(!from||!to||!point(from.point)||!point(to.point)||from.id===to.id||withinBlock!==(from.tileKey===to.tileKey))return reject(withinBlock?'same-existing-block-required':'distinct-existing-blocks-required');
  const a=world.at(...from.point),b=world.at(...to.point);
  const ad=door(world,a,from.id),bd=door(world,b,to.id);
  if(!ad||!bd||!same(ad.point,from.point)||!same(bd.point,to.point)||ad.tileKey!==from.tileKey||bd.tileKey!==to.tileKey||
     !ad.districtId||!bd.districtId||ad.districtId!==from.districtId||bd.districtId!==to.districtId)return reject('stale-or-foreign-door');
  // Real neighboring tile bounds from the map; no claim about diagonally
  // touching blocks or jumping to a remote identical ID.
  if(!withinBlock&&!(Math.abs(a.x-b.x)===width&&a.y===b.y||a.x===b.x&&[560,720,880].includes(Math.abs(a.y-b.y))))return reject('non-adjacent-blocks');
  const keys=new Set([a.key,b.key]),allowedDistricts=new Set([ad.districtId,bd.districtId]);
  if(!ground(world,keys,...from.point)||!ground(world,keys,...to.point))return reject('endpoint-not-walkable-off-road');
  function attempt(allowRoad){
    const cache=new Map();
    const passable=(x,y)=>{
      const key=x+','+y;
      if(!cache.has(key))cache.set(key,!!ground(world,keys,x,y,allowRoad));
      return cache.get(key);
    };
    const edgePassable=(x,y,u,v)=>samples([x,y],[u,v],p=>passable(...p));
    const path=findFootPath(from.point,to.point,{width:world.w,cell,passable,edgePassable,maxNodes,costAt:(x,y)=>Math.max(0,pedestrianWalkingPenalty(world.at(x,y),x,y)||0)});
    if(!path?.length)return reject('bounded-planner-unverified');
    // Original planner returns snapped waypoints; append exact original
    // destination only after independently sweeping that last segment.
    const steps=[from.point,...path,to.point].filter((p,i,all)=>i===0||!same(p,all[i-1])),tileTrace=[],districtTrace=[];
    let length=0,unmarkedRoadSamples=0;
    for(let i=1;i<steps.length;i++){
      const first=steps[i-1],last=steps[i];
      if(!samples(first,last,p=>{
        const t=world.at(...p),d=district(p);
        if(!ground(world,keys,...p,allowRoad)||!allowedDistricts.has(d))return false;
        if(tileTrace.at(-1)!==t.key)tileTrace.push(t.key);
        if(districtTrace.at(-1)!==d)districtTrace.push(d);
        if(pedestrianRoadPlace(t,...p)==='road')unmarkedRoadSamples++;
        return true;
      }))return reject('swept-boundary-unverified');
      length+=Math.hypot(last[0]-first[0],last[1]-first[1]);
    }
    if(tileTrace[0]!==a.key||tileTrace.at(-1)!==b.key||!tileTrace.includes(b.key))return reject('seam-not-crossed');
    if(withinBlock&&tileTrace.length!==1)return reject('unexpected-cross-block-edge');
    return {status:unmarkedRoadSamples?'static-geometry-seam-road-approval-required':withinBlock?'static-local-door-edge':'static-walking-seam',from:ad,to:bd,path:steps,tileTrace,districtTrace,distanceMetres:length/metre,
      unmarkedRoadSamples,formalArrival:false,operatingTransit:null};
  }
  const strict=attempt(false);
  return ['static-local-door-edge','static-walking-seam'].includes(strict.status)||!allowRoadFallback?strict:attempt(true);
}
export function scanWalkingSeams(world,{maxNodes=1600,maxDirections=4}={}){
  if(!Number.isSafeInteger(maxDirections)||maxDirections<1||maxDirections>4)throw new RangeError('invalid direction budget');
  // Bounded samples, one nearest existing off-road door pair per direction.
  // A district with no pair remains explicitly unverified, not skipped.
  return districtAccessInventory(world).map(row=>{
    const edges=[];
    if(!row.sample)return {...row,edges};
    const {i,j}=row.sample,a=tileAt(world,i,j),source=doors(world,a);
    for(const [direction,dx,dy] of directions.slice(0,maxDirections)){
      const b=tileAt(world,i+dx,j+dy),target=doors(world,b);
      const pairs=source.flatMap(from=>target.map(to=>({from,to,d:Math.hypot(from.point[0]-to.point[0],from.point[1]-to.point[1])})));
      pairs.sort((x,y)=>x.d-y.d||x.from.id.localeCompare(y.from.id)||x.to.id.localeCompare(y.to.id));
      if(!pairs.length){edges.push({direction,targetTile:b?.key??null,...reject('no-existing-off-road-door-pair')});continue}
      const {from,to}=pairs[0];
      edges.push({direction,targetTile:b.key,from,to,...proveWalkingSeam(world,{from,to,maxNodes})});
    }
    return {districtId:row.districtId,cityId:row.cityId,stateId:row.stateId,sample:row.sample,edges};
  });
}
