// Surveyed last-mile connections on the original lattice. An inventory can
// be rebuilt from the sealed pre-link map with settlement-replay.mjs. Validate
// the land, current door geometry and actual routes again at each use.
import {readFileSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {blockKey,streetTop,pixelsPerKm,metre} from '../../../site/city2d-grid.js';
import {streetX,streetY,streetRect,verge} from '../../../site/city2d-rebuild-block.js';
import {readBlock,openDistrict} from '../../../site/city2d-rebuild-district.js';
import {createStreetNetwork,streetId} from '../../../site/city2d-rebuild-streets.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {mapFormat,routeMetres} from '../../../site/city2d-map-contract.js';
import {hash} from './artifact.mjs';
import {siteConstraints,surface,touches} from './land.mjs';

export const settlementParent=Object.freeze({...mapFormat,
  revision:'xl-map-02-01d8bea03c29def0a16893cb',
  manifestDigest:'b73f9d63ed56aed95120d67af80feac98b07ecffae19fcb1182c412a82027cb9'});
const maxWalk=800;
const world=f=>JSON.parse(readFileSync(new URL('../../../design/world/'+f,import.meta.url)));
const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
const order=(a,b)=>a<b?-1:a>b?1:0;
const pythagoras=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const metres=n=>Math.round(n*100/metre)/100;
const stationEdges=shard=>new Set((shard.metro?.links??[]).map(e=>streetId(...e)));
let riverSurvey,catalogue;

function riverSite(){
  if(riverSurvey)return riverSurvey;
  const hydrology=world('hydrology.json'),lines=[];
  for(const {path,name} of hydrology.rivers)for(let k=1;k<path.length;k++)
    lines.push({water:name,channel:[path[k-1],path[k]].map(p=>p.slice(0,2).map(n=>n*pixelsPerKm))});
  // Keep the same airport, railway, lake, terminal and landmark exclusion
  // checks. A bridge alone can use the river corridor.
  const permitted=siteConstraints({...hydrology,rivers:[]},world('transport-network.json'));
  return riverSurvey={lines,permitted};
}

function plots({boundary},constraints){
  const district=surface(boundary),cache=new Map();
  function inspect(i,j,axis){
    const edge=[i,j,axis],key=streetId(...edge);
    if(cache.has(key))return cache.get(key);
    cache.set(key,null);
    const [x,y,w,h]=streetRect(i,j,1-axis,axis);
    const rect=[x-verge,y-verge,w+2*verge,h+2*verge];
    if(!district.contains([x-420,y-440,w+840,h+880]))return null;
    const clear=site=>site.clear(i,j,1-axis,axis,rect,true);
    let bridge;
    if(!clear(constraints)){
      const {lines,permitted}=riverSite();
      if(!clear(permitted))return null;
      const pad=verge+10*metre;
      const nearby=lines.filter(({channel:[a,b]})=>touches(a,b,x-pad,y-pad,x+w+pad,y+h+pad));
      if(!nearby.length||new Set(nearby.map(q=>q.water)).size>1)return null;
      const source=nearby.find(({channel:[a,b]})=>touches(a,b,x,y,x+w,y+h))??nearby[0];
      bridge={edge,water:source.water,channel:source.channel};
    }
    const result={edge,key,bridge};
    cache.set(key,result);
    return result;
  }
  return inspect;
}

function opportunities(pieces){
  const out=[];
  for(let g=0;g<pieces.length;g++)for(let h=g+1;h<pieces.length;h++){
    const pairs=[];
    let best=Infinity;
    for(const a of pieces[g])for(const b of pieces[h]){
      const [x,y,w,t]=a.envelope,[u,v,f,c]=b.envelope;
      if(Math.max(0,u-x-w,x-u-f)+Math.max(0,v-y-t,y-v-c)>best)continue;
      let distance=Infinity,first,last;
      for(const p of a.lots)for(const q of b.lots){
        const d=Math.abs(p.point[0]-q.point[0])+Math.abs(p.point[1]-q.point[1]);
        if(d<distance){first=p;last=q;distance=d}
      }
      if(distance>=best)continue;
      pairs.push({first,last,distance});
      pairs.sort((p,q)=>p.distance-q.distance);
      if(pairs.length>6)pairs.pop();
      if(pairs.length===6)best=pairs.at(-1).distance;
    }
    out.push({g,h,pairs});
  }
  return out.sort((a,b)=>a.pairs[0].distance-b.pairs[0].distance);
}

function selection(roads,pairs=[],transfers=[]){
  const entries=[...roads.values()].sort((a,b)=>order(a.key,b.key));
  return {roads:entries.map(e=>e.edge),bridges:entries.filter(e=>e.bridge).map(e=>e.bridge),pairs,transfers};
}

function passage(view,selected,a,b) {
  const ground=streetGround({...view,footways:selected});
  const route=ground.walk(a.point,b.point,{limit:6000});
  if(!route||route.distanceM>maxWalk||!route.points.every((p,k)=>!k||ground.clear(p,route.points[k-1])))return null;
  return route;
}

function passableOriginal(view,retained){
  const allowed=new Map();
  return (i,j)=>{
    const key=blockKey(i,j);
    if(allowed.has(key))return allowed.get(key);
    if(view.around([i*840,streetTop(j),840,streetTop(j+1)-streetTop(j)]).length){
      allowed.set(key,true);return true;
    }
    const tile=retained.at(streetX(i),streetY(j));
    const ok=!!tile&&!tile.terminal&&!tile.lake&&!tile.roadWorks&&!tile.network?.tunnel&&!tile.avenue&&
      !tile.lots?.some(l=>!l.retired&&(l.site||l.firm!=null||l.terminal||l.branch!=null||
        l.schoolIndex!=null||l.officeCode||l.sector!=null));
    allowed.set(key,ok);
    return ok;
  };
}

export function prepareSettlementLinks(shard,rows,implicit,input,constraints,retained){
  const view=openDistrict(shard,{cacheLimit:768}),inspect=plots(input,constraints);
  const positions=passableOriginal(view,retained),station=stationEdges(shard);
  const available=new Map(),roads=new Map(),blocked=new Set(),pairs=[],transfers=[];
  for(const edge of implicit){
    const link=inspect(...edge);
    assert(link?.bridge,'unpermitted short bridge '+edge);
    roads.set(link.key,link);
  }
  function external(i,j,axis){
    const key=streetId(i,j,axis);
    if(station.has(key)||roads.has(key))return true;
    const link=inspect(i,j,axis);
    if(!link||blocked.has(blockKey(i,j))||blocked.has(blockKey(i+1-axis,j+axis)))return false;
    available.set(key,link);
    return true;
  }
  const planner=createStreetNetwork({...view,external,cacheSize:8192});
  function tryPair(place,first,last){
    if(pythagoras(first.point,last.point)>maxWalk*metre)return false;
    for(let attempt=0;attempt<10;attempt++){
      const route=planner.walk(first.point,last.point,{limit:6000});
      if(!route||route.distanceM>maxWalk)return false;
      const trial=new Map(roads);
      let obstructed=false;
      for(const key of route.streets)if(available.has(key)){
        const link=available.get(key),[i,j,axis]=link.edge;
        for(const [x,y] of [[i,j],[i+1-axis,j+axis]])if(!positions(x,y)){
          blocked.add(blockKey(x,y));obstructed=true;
        }
        trial.set(key,link);
      }
      if(obstructed){planner.invalidate();continue}
      if(!passage(view,selection(trial),first,last))return false;
      for(const [key,road] of trial)roads.set(key,road);
      pairs.push({settlement:place.id,from:first.id,to:last.id});
      return true;
    }
    return false;
  }
  for(const row of rows){
    const p=shard.places.find(p=>p.id===row.id);
    const occupied=new Set(row.pieces.flat());
    assert(p&&occupied.size===p.blocks.length&&p.blocks.every((_,k)=>occupied.has(k)),'incomplete settlement survey');
    const pieces=row.pieces.map(indices=>indices.map(k=>readBlock(shard,p,p.blocks[k])));
    const parent=pieces.map((_,k)=>k);
    function root(k){return parent[k]===k?k:parent[k]=root(parent[k])}
    const candidates=opportunities(pieces);
    for(const {g,h,pairs:options} of candidates){
      if(root(g)===root(h))continue;
      if(options.some(({first,last})=>tryPair(p,first,last)))parent[root(h)]=root(g);
    }
    for(const {g,h,pairs:[{first,last}]} of candidates){
      if(root(g)===root(h))continue;
      const distanceM=metres(pythagoras(first.point,last.point));
      transfers.push({settlement:p.id,from:first.id,to:last.id,start:first.point,end:last.point,
        distanceM,reason:distanceM>maxWalk?'distance':'no-safe-street'});
      parent[root(h)]=root(g);
    }
  }
  return alignSettlementTransfers(shard,selection(roads,pairs,transfers));
}


function allocation(shard,q){
  const access=shard.metro?.access?.find(a=>a.settlement===q.settlement&&a.mode==='metro');
  const line=access&&shard.metro.lines.find(l=>l.id===access.line);
  return {access,line};
}

function approach(view,ground,door,station) {
  const visits=[];
  for(const entry of [station,...(station.exits??[])]){
    if(pythagoras(door.point,entry.point)>maxWalk*metre||
      !view.at(...entry.point)?.stations?.some(g=>g.id===entry.id))continue;
    const a=ground.walk(door.point,entry.point,{limit:10000}),b=ground.walk(entry.point,door.point,{limit:10000});
    if(!a||!b||![a,b].every(r=>r.points.every((p,i)=>!i||ground.clear(p,r.points[i-1]))))continue;
    const liftAndHallM=routeMetres(entry.access)+entry.depthM;
    const approachM=Math.max(a.distanceM,b.distanceM)+liftAndHallM;
    if(approachM<=maxWalk)visits.push({door:door.id,entry:entry.id,station:station.id,
      streetM:a.distanceM,returnM:b.distanceM,liftAndHallM,approachM,path:a,back:b});
  }
  return visits.sort((a,b)=>a.approachM-b.approachM)[0];
}

function gallery(line,q) {
  return line?.stations.find(s=>{
    const gates=[s,...(s.exits??[])];
    return gates.some(g=>g.plotId===q.from)&&gates.some(g=>g.plotId===q.to);
  });
}

// A closest geometric pair may lie on the opposite side of the retained
// railway from the published entrance. Keep that local crossing separately.
// Start the regional trip at its verified public door instead.
export function alignSettlementTransfers(shard,footways){
  if(!shard.metro||!footways.transfers.length)return footways;
  const view=openDistrict(shard),ground=streetGround({...view,footways});
  for(const q of footways.transfers){
    const {access,line}=allocation(shard,q);
    if(!line)continue;
    if(gallery(line,q)){q.reason='existing-gallery';continue}
    if(q.reason!=='distance')continue;
    if(!approach(view,ground,view.locate(q.from),line.stations[0])){
      const entrance=view.locate(access.destination);
      assert(entrance?.settlementId===q.settlement,'incorrect extension origin');
      q.from=entrance.id;q.start=entrance.point;
      q.distanceM=metres(pythagoras(q.start,q.end));
    }
  }
  return footways;
}

export function settlementRailAccess(shard,{retained}={}){
  const transfers=shard.footways?.transfers.filter(q=>q.reason!=='no-safe-street')??[];
  if(!transfers.length)return [];
  const view=openDistrict(shard),ground=streetGround(view,retained);
  return transfers.map(q=>{
    const {line}=allocation(shard,q),same=gallery(line,q);
    assert(line?.id.startsWith('xlm-')&&!!same===(q.reason==='existing-gallery'),'unverified feeder assignment');
    const ends=[q.from,q.to].map((id,k)=>approach(view,ground,view.locate(id),same??line.stations[k]));
    assert(ends.every(Boolean),'no measured path to feeder '+q.settlement);
    if(same)assert(ends[0].entry!==ends[1].entry,'gallery exits collapsed');
    return {district:shard.district,settlement:q.settlement,line:line.id,
      railM:same?0:routeMetres(line.track),returnRailM:same?0:routeMetres(line.returnTrack),ends};
  });
}

export function topologyDigest(shard) {
  // Existing room/lot edits can change a building inside its reserved plot.
  // No station, title or settlement can silently move a street perimeter.
  return hash(shard.places.map(p=>[p.id,p.blocks.map(r=>r.slice(0,4))]));
}

function survey() {
  if(catalogue)return catalogue;
  const {revision,districts,digest}=JSON.parse(readFileSync(new URL('./settlement-roads.json',import.meta.url)));
  assert(revision===settlementParent.revision&&hash({revision,districts})===digest,'invalid settlement street inventory');
  return catalogue=new Map(districts.map(q=>[q.district,q]));
}

export function certifySettlementLinks(shard,input,constraints) {
  const list=shard.footways;
  if(!list)return {};
  const {roads,bridges,pairs,transfers}=list;
  assert([roads,bridges,pairs,transfers].every(Array.isArray),'invalid local connections');
  const view=openDistrict(shard,{cacheLimit:256}),inspect=plots(input,constraints);
  const used=new Map(),station=stationEdges(shard);
  let total=0;
  for(const edge of roads){
    assert(Array.isArray(edge)&&edge.length===3,'invalid connection edge');
    const link=inspect(...edge);
    assert(link&&!station.has(link.key)&&!used.has(link.key),'unlicensed or duplicate street '+edge);
    used.set(link.key,link);
    const [,,w,h]=streetRect(edge[0],edge[1],1-edge[2],edge[2]);total+=w+h;
  }
  assert(isDeepStrictEqual(list,selection(used,pairs,transfers)),'bridge or street drift');
  const ground=streetGround({...view,footways:list});
  for(const edge of roads){
    const segment=ground.segment(...edge);
    assert(segment?.connector&&segment.lanes.length===2&&segment.sidewalks.length===2,
      'street would cut through a block');
    for(const lane of segment.lanes)assert(ground.clear(...lane.points,metre),'blocked connector carriageway');
  }
  for(const q of [...pairs,...transfers]){
    const a=view.locate(q.from),b=view.locate(q.to);
    assert(a&&b&&a!==b&&a.settlementId===q.settlement&&b.settlementId===q.settlement,'incorrect settlement endpoint');
    if(q.reason){
      assert(isDeepStrictEqual(a.point,q.start)&&isDeepStrictEqual(b.point,q.end)&&
        metres(pythagoras(a.point,b.point))===q.distanceM,'stale transfer location');
    }else assert(passage(view,list,a,b),'invalid settlement walk '+q.from);
  }
  settlementRailAccess(shard);
  return {settlementRoads:roads.length,settlementBridges:bridges.length,settlementRoadM:metres(total),
    settlementTransfers:transfers.length,settlementPairs:pairs.length};
}

export function auditSettlementLinks(shard,input,constraints) {
  if(!shard.footways)return {};
  const row=survey().get(shard.district);
  assert(row&&topologyDigest(shard)===row.topology&&isDeepStrictEqual(row.footways,shard.footways),
    'unauthorized change to surveyed local streets');
  return certifySettlementLinks(shard,input,constraints);
}

export function planSettlementLinks({shard,summary},input,constraints){
  const row=survey().get(shard.district);
  if(!row)return;
  assert(!shard.footways&&topologyDigest(shard)===row.topology,'settlement street source changed');
  shard.footways=structuredClone(row.footways);
  Object.assign(summary.streets,auditSettlementLinks(shard,input,constraints));
}
