// CITY_NATIONAL=1 node development/map-versioning/rebuild/settlement-audit.mjs <bundle> [report.json] [audit-prefix]
// With a prefix, also verify retained roads, boundary cuts and the 800 m
// threshold. DISTRICT can limit a diagnostic run to a single shard.
// Survey doors, not radial buffers or block centroids. No occupancy, inferred
// registrations, cadastral writes or changes to the walking graph.
import {appendFileSync,readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {readArtifact} from './artifact.mjs';
import {blockKey,metre,pixelsPerKm,national,streetRow} from '../../../site/city2d-grid.js';
import {streetX,streetY,walkLine} from '../../../site/city2d-rebuild-block.js';
import {createStreetNetwork,shortestPath} from '../../../site/city2d-rebuild-streets.js';
import {terrainClear} from '../../../site/city2d-rebuild-physics.js';
import {nativeProjection} from '../../../site/city2d-rebuild-native.js';
import {isRetailStore} from '../../../site/city2d-rebuild-services.js';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {region,simulate} from '../../../site/city2d-region.js';
import {expand} from '../../../site/city2d-roam.js';

const radiusM=800,limit=radiusM*metre;
const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const axisLength=(a,b)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]);
const metres=n=>Math.round(n*100/metre)/100;
const source=f=>JSON.parse(readFileSync(new URL('../../../design/world/'+f,import.meta.url)));
const column=x=>Math.floor((x-420)/840);
const row=y=>{const j=Math.floor(y/720);return streetY(j)>y?j-1:j};
const citySites=new Set(['airport','terminal','bus-terminal']);

// A small index of occupied grid cells lets each collision query see adjacent
// walls and shafts, including both sides of a street and merged superblocks.
export function districtIndex(shard,water=null) {
  const cells=new Map(),junctions=new Set(),places=[];
  for(const p of shard.places){
    const place={id:p.id,kind:p.kind,blocks:[],doors:[],lifts:[]};
    for(const record of p.blocks){
      const {i,j,nx,ny,lots,stations,extension}=readBlock(shard,p,record);
      const block={i,j,nx,ny,index:place.blocks.length,lots:[],stations};
      for(const q of lots){
        const {id,point,rect,approach,sidewalk,spec}=q;
        const d={id,point,rect,approach,sidewalk,extension,block,
          home:spec.kind==='housing',units:spec.units??0,retail:isRetailStore(spec),
          retailZone:spec.use==='retail',station:citySites.has(spec.type)};
        block.lots.push(d);place.doors.push(d);
      }
      for(const q of stations??[])place.lifts.push({id:q.id,point:q.point,sidewalk:q.point,block});
      for(let y=j;y<=j+ny;y++)for(let x=i;x<=i+nx;x++){
        const k=blockKey(x,y);
        junctions.add(k);
        if(y<j+ny&&x<i+nx){
          if(cells.has(k))throw Error('overlapping settlement blocks');
          cells.set(k,block);
        }
      }
      place.blocks.push(block);
    }
    places.push(place);
  }
  const built=new Set((shard.footways?.roads??[]).map(([i,j,axis])=>blockKey(i,j)*2+axis));
  for(const [i,j,axis] of [...(shard.metro?.links??[]),...(shard.footways?.roads??[])]){
    junctions.add(blockKey(i,j));junctions.add(blockKey(i+1-axis,j+axis));
  }
  const at=(x,y)=>cells.get(blockKey(column(x),row(y)));
  function around([x,y,w,h]){
    const out=[],right=column(x+w),bottom=row(y+h),left=column(x);
    for(let j=row(y);j<=bottom;j++)for(let i=left;i<=right;i++){
      const block=cells.get(blockKey(i,j));
      if(block&&!out.includes(block))out.push(block);
    }
    return out;
  }
  // Both endpoints are remade tiles. streetGround.roadEnd grants these same
  // short links with a retained world attached. Exclude all undrawn terrain.
  function external(i,j,axis){
    if(built.has(blockKey(i,j)*2+axis))return true;
    if(!junctions.has(blockKey(i,j))||!junctions.has(blockKey(i+1-axis,j+axis)))return false;
    // Adjacent rebuilt junctions can straddle an unoccupied river channel.
    // A pair of changed tiles alone is not evidence of a bridge deck.
    if(water)for(const offset of [-walkLine,0,walkLine]){
      const at=(x,y)=>[streetX(x)+axis*offset,streetY(y)+(1-axis)*offset];
      if(water(at(i,j),at(i+1-axis,j+axis)))return false;
    }
    return true;
  }
  return {places,view:{at,around,metro:shard.metro,footways:shard.footways},external,junctions};
}

function surveyedStreets(view,external,junctions){
  const projected=view.footways&&streetGround(view);
  return createStreetNetwork({...view,external,cacheSize:4*junctions.size+64,
    ...(projected?{groundClear:(a,b,r)=>projected.clear(a,b,r)}:{})});
}

function queue() {
  const q=[];
  function add(node,dist){
    let i=q.length;
    while(i){
      const p=(i-1)>>1;
      if(q[p].dist<=dist)break;
      q[i]=q[p];i=p;
    }
    q[i]={node,dist};
  }
  function next(){
    const root=q[0],last=q.pop();
    if(q.length){
      let i=0;
      while(i*2+1<q.length){
        let child=i*2+1;
        if(child+1<q.length&&q[child+1].dist<q[child].dist)child++;
        if(q[child].dist>=last.dist)break;
        q[i]=q[child];i=child;
      }
      q[i]=last;
    }
    return root;
  }
  return {add,next};
}

function pathways(network) {
  const nodes=new Map();
  function vertex(n){
    if(nodes.has(n.key))return nodes.get(n.key);
    const q={n,edges:null,component:0,version:0,cost:Infinity,goal:null};
    nodes.set(n.key,q);
    return q;
  }
  function links(q){
    if(!q.edges){
      q.edges=[];
      for(const {node,path} of network.neighbours(q.n)){
        let d=0;
        for(let i=1;i<path.length;i++)d+=length(path[i-1],path[i]);
        q.edges.push([vertex(node),d]);
      }
    }
    return q.edges;
  }
  function connect(d){
    const options=network.anchors(d.point),q=d.sidewalk,access=length(d.point,q);
    if(!options.length)throw Error('no footway for '+d.id);
    const unique=new Map();
    function attach(node){
      const v=vertex(node);
      unique.set(node.key,[v,access+axisLength(q,node.p)]);
    }
    for(const {node,contact} of options){
      attach(node);
      // The street graph clips near a former junction. Its route builder
      // removes that collinear reversal. Split the actual through edge at
      // the same door contact so the distance cannot include a double-back.
      if(contact&&length(contact,q)>0&&length(contact,node.p)===0){
        for(const [other] of links(vertex(node))){
          const a=other.n.p;
          if((a[0]===q[0]||a[1]===q[1])&&
              axisLength(q,a)+axisLength(q,contact)===axisLength(a,contact))attach(other.n);
        }
      }
    }
    d.ends=[...unique.values()].sort((a,b)=>a[1]-b[1]).slice(0,2);
    d.interval=d.ends.map(([v])=>v.n.key).sort((a,b)=>a-b).join('/');
    d.access=access;
  }
  let component=0,version=0;
  function label(d){
    const start=d.ends[0][0];
    if(!start.component){
      const work=[start];
      start.component=++component;
      for(let i=0;i<work.length;i++)for(const [v] of links(work[i]))if(!v.component){
        v.component=component;work.push(v);
      }
    }
    if(d.ends.some(([v])=>v.component!==start.component))throw Error('split footway at '+d.id);
    d.component=start.component;
  }
  function shortest(sources,doors){
    const run=++version,q=queue(),direct=new Map();
    function set(node,cost,goal){
      if(node.version===run&&node.cost<=cost)return;
      node.cost=cost;node.goal=goal;node.version=run;q.add(node,cost);
    }
    for(const s of sources){
      if(!direct.has(s.interval))direct.set(s.interval,[]);
      direct.get(s.interval).push(s);
      for(const [v,d] of s.ends)set(v,d,s);
    }
    for(let it=q.next();it;it=q.next()){
      const {node,dist}=it;
      if(node.cost!==dist)continue;
      for(const [other,d] of links(node))set(other,dist+d,node.goal);
    }
    return doors.map(door=>{
      let distance=Infinity,to=null;
      for(const [v,d] of door.ends)if(v.version===run&&v.cost+d<distance){
        distance=v.cost+d;to=v.goal;
      }
      for(const goal of direct.get(door.interval)??[]){
        const d=goal===door?0:door.access+goal.access+length(door.sidewalk,goal.sidewalk);
        if(d<distance){distance=d;to=goal}
      }
      return {door,distance,to};
    });
  }
  return {connect,label,shortest,nodes};
}


// Only the original world can supply a missing road or crossing between two
// disconnected surveyed precincts. Probe shortest paths between the closest
// opposing blocks. A positive result is a route certificate. Failure under
// the game's search limit is an unresolved connection, not a proof that no
// longer path exists outside the district.
function compactBridge(graph,parts){
  if(!parts||parts.length<3)return false;
  const a=graph.nodes.get(parts[0].node.key),b=graph.nodes.get(parts.at(-1).node.key);
  if(!a||!b)return false;
  let cost=0;
  for(const p of parts.slice(1,-1))
    for(let i=1;i<p.path.length;i++)cost+=length(p.path[i-1],p.path[i]);
  if(!cost)return false;
  a.edges.push([b,cost]);b.edges.push([a,cost]);
  return true;
}
function pairCandidates(blocks){
  const groups=Map.groupBy(blocks,b=>b.lots[0].component),out=[];
  const ids=[...groups.keys()];
  for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
    const left=groups.get(ids[i]),right=groups.get(ids[j]);
    let best=Infinity,first,last;
    for(const a of left)for(const b of right){
      const dx=Math.max(0,a.i-b.i-b.nx,b.i-a.i-a.nx)*840;
      if(dx>best)continue;
      const dy=Math.max(0,streetY(a.j)-streetY(b.j+b.ny),streetY(b.j)-streetY(a.j+a.ny));
      if(dx+dy>best)continue;
      for(const p of a.lots)for(const q of b.lots){
        const value=axisLength(p.point,q.point);
        if(value<best){best=value;first=p;last=q}
      }
    }
    out.push({a:first,b:last,cost:best});
  }
  return out.sort((a,b)=>a.cost-b.cost);
}
function cross(a,b,c){
  return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
}
export function hydrography() {
  const land=source('hydrology.json');
  const pt=p=>[p[0]*pixelsPerKm,p[1]*pixelsPerKm],rivers=[];
  for(const r of land.rivers)for(let n=1;n<r.path.length;n++){
    const u=pt(r.path[n-1]),v=pt(r.path[n]);
    rivers.push({name:r.name,u,v,left:Math.min(u[0],v[0]),right:Math.max(u[0],v[0]),
      top:Math.min(u[1],v[1]),bottom:Math.max(u[1],v[1])});
  }
  const lakes=land.lakes.map(([name,x,y,w,h])=>({name,ellipse:[x,y,w,h].map(n=>n*pixelsPerKm)}));
  return (a,b)=>{
    const l=Math.min(a[0],b[0]),r=Math.max(a[0],b[0]),t=Math.min(a[1],b[1]),d=Math.max(a[1],b[1]);
    for(const {left,right,top,bottom,u,v,name} of rivers){
      if(l>right||r<left||t>bottom||d<top)continue;
      if(cross(a,b,u)*cross(a,b,v)<=0&&cross(u,v,a)*cross(u,v,b)<=0)return name;
    }
    for(const lake of lakes){
      const [x,y,w,h]=lake.ellipse;
      if(l>x+w||r<x-w||t>y+h||d<y-h)continue;
      if(!terrainClear({water:[lake]},a,b,{radius:8}))return lake.name;
    }
    return null;
  };
}
function connectPrecincts(graph,blocks,ground,water) {
  const parent=new Map(),checked=[],failures=[];
  function group(id) {
    if(parent.has(id))return group(parent.get(id));
    return id;
  }
  const pieces=new Set(blocks.map(b=>b.lots[0].component));
  let remaining=pieces.size;
  const attempts=new Map();
  for(const {a,b,cost} of pairCandidates(blocks)){
    if(remaining<=1)break;
    const x=group(a.component),y=group(b.component);
    if(x===y)continue;
    const candidate={from:a.id,to:b.id,start:a.point,end:b.point};
    const waterway=water(a.point,b.point);
    if(waterway)candidate.water=waterway;
    const tries=Math.min(attempts.get(x)??0,attempts.get(y)??0);
    // Avoid thousands of retries against the same large cut. Preserve the
    // best exact endpoints for a proper transfer/bridge plan instead.
    if(tries>=3||length(a.point,b.point)>4000*metre){
      if(tries<3)failures.push({...candidate,reason:'regional-distance'});
      attempts.set(x,3);attempts.set(y,3);
      continue;
    }
    let waterBlocked=false;
    function *safe(n){
      for(const part of ground.neighbours(n)){
        const ok=part.path.every((v,i)=>{
          if(!i)return true;
          const u=part.path[i-1],name=water(u,v);
          if(name){
            if(!bridgeDeck(ground,u,v)){waterBlocked=true;return false}
          }
          return ground.clear(v,u,8);
        });
        if(ok)yield part;
      }
    }
    const starts=ground.anchors(a.point),goals=ground.anchors(b.point).map(r=>({...r,path:r.path.slice().reverse()}));
    const parts=shortestPath(starts,goals,safe,b.point,6000);
    if(compactBridge(graph,parts)){
      const points=parts.flatMap(p=>p.path);
      let d=0;
      for(let k=1;k<points.length;k++)d+=length(points[k-1],points[k]);
      checked.push({...candidate,distanceM:metres(d)});
      parent.set(y,x);
      attempts.delete(x);attempts.delete(y);
      remaining--;
    }else{
      failures.push({...candidate,reason:waterBlocked?'unverified-water-crossing':'no-verified-route'});
      attempts.set(x,(attempts.get(x)??0)+1);attempts.set(y,(attempts.get(y)??0)+1);
    }
  }
  const piecesAt=Map.groupBy(blocks,b=>group(b.lots[0].component));
  return {measured:pieces.size,components:remaining,checked,failures,
    pieces:[...piecesAt.values()].map(rows=>{
      const lots=rows.flatMap(b=>b.lots);
      return {door:lots[0].id,point:lots[0].point,blocks:rows.length,...(remaining>1?{indices:rows.map(b=>b.index)}:{}),
        homes:lots.filter(d=>d.home).length,
        services:lots.filter(d=>!d.home).length};
    })};
}


function summarize(rows){
  let unreachable=0,excess=0,units=0,unknownUnits=0,max=-1,sum=0,worst=null;
  for(const {door,distance,to} of rows){
    if(!to){unreachable++;unknownUnits+=door.units;continue}
    if(distance>limit){excess++;units+=door.units}
    sum+=distance;
    if(distance>max){max=distance;worst=[door.id,to.id]}
  }
  return {doors:rows.length,unreachable,unknownUnits,over800:excess,unitsOver800:units,
    maxM:max<0?null:metres(max),meanM:max<0?null:metres(sum/(rows.length-unreachable)),worst};
}

export function districtSurvey(shard,centres,{only=()=>true,retained=null,water=()=>null,detail}={}) {
  const {view,places,external,junctions}=districtIndex(shard,water);
  const network=surveyedStreets(view,external,junctions);
  const graph=pathways(network),results=[];
  const ground=retained&&streetGround(view,retained);
  for(const p of places)if(only(p)){
    const {doors,blocks,lifts}=p;
    const position=centres.get(p.id);
    for(const d of [...doors,...lifts]){graph.connect(d);graph.label(d)}
    const components=new Set(doors.map(d=>d.component));
    const homes=doors.filter(d=>d.home),venues=doors.filter(d=>!d.home),shops=venues.filter(d=>d.retail);
    const stations=lifts.concat(venues.filter(d=>d.station));
    const centre=doors.filter(d=>!d.extension).reduce((a,b)=>length(a.point,position)<=length(b.point,position)?a:b);
    const joins=ground&&components.size>1?connectPrecincts(graph,blocks,ground,water):null;
    const toCentre=graph.shortest([centre],doors);
    const service=venues.length?graph.shortest(venues,homes):null;
    const retail=shops.length?graph.shortest(shops,homes):null;
    const station=stations.length?graph.shortest(stations,doors):null;
    if(detail)detail({district:shard.district,p,centre,service,retail,station,toCentre,joins});
    results.push({district:shard.district,id:p.id,kind:p.kind,blocks:blocks.length,
      doors:doors.length,housing:homes.length,services:venues.length,shops:shops.length,stations:stations.length,
      components:joins?.components??components.size,...(joins?{joins}:{}),centre:centre.id,centreAll:summarize(toCentre),
      centreHousing:summarize(toCentre.filter(r=>r.door.home)),centreServices:summarize(toCentre.filter(r=>!r.door.home)),
      service:service&&summarize(service),retail:retail&&summarize(retail),station:station&&summarize(station)});
  }
  return results;
}
function centres(){
  return new Map(source('settlements.json').map(s=>[s.id,s.center.map(n=>n*pixelsPerKm)]));
}
export function auditSettlements(root,{select=()=>true,only=()=>true,progress,native=false,detail}={}){
  if(!national||metre!==24)throw Error('CITY_NATIONAL=1 required');
  const a=readArtifact(root),anchors=centres(),results=[];
  const water=hydrography();
  const retained=native?retainedWorld(a):null;
  for(const {id} of a.manifest.districts)if(select(id)){
    const rows=districtSurvey(a.district(id),anchors,{only,retained,water,detail});
    results.push(...rows);progress?.(id,rows);
  }
  return {revision:a.pin.revision,settlements:results};
}


// Only a positive path proves a connection. Record its original endpoints,
// including the exact real frontage used, for an independent bounded search.
// The sparse inter-component witnesses above provide upper bounds only.
export function thresholdCandidates({district,p,service,retail}) {
  const select=rows=>rows?.filter(q=>q.distance>limit).map(({door,to,distance})=>
    [door.id,...door.point,door.units,to?.id??null,Number.isFinite(distance)?metres(distance):null]);
  const s=select(service),r=select(retail);
  return s?.length||r?.length?{district,id:p.id,service:s,retail:r}:null;
}

// The distance to the nearest disputed house bounds the remaining walking
// distance from below. Store minima over *whole* grid squares. This pruning
// cannot hide a qualifying path on either side of the boundary.
function destinationBounds(doors,cap) {
  // This grid only gives a lower bound. For a town-wide reverse search,
  // coarsen the cells instead of expanding 729 cells at every front door.
  // Actual lengths, obstacles, crossings and cutoffs stay at full precision.
  const extent=doors.length>512?1:doors.length>64?3:12,step=cap/extent,bound=new Map();
  const key=(i,j)=>i+1000000*j;
  for(const {point:[x,y]} of doors){
    const u=Math.floor(x/step),v=Math.floor(y/step);
    for(let i=u-extent-1;i<=u+extent+1;i++)for(let j=v-extent-1;j<=v+extent+1;j++){
      const dx=Math.max(0,x-(i+1)*step,i*step-x),dy=Math.max(0,y-(j+1)*step,j*step-y);
      const d=Math.sqrt(dx*dx+dy*dy),k=key(i,j);
      if(d<=cap&&d<(bound.get(k)??Infinity))bound.set(k,d);
    }
  }
  return ([x,y])=>bound.get(key(Math.floor(x/step),Math.floor(y/step)))??Infinity;
}

function verifiedAccess(ground,door,water) {
  const options=ground.anchors(door.point),ends=new Map();
  const q=door.sidewalk??door.point;
  if(!options.length)throw Error('no real door access for '+door.id);
  if(length(door.point,q)>0&&!accessClear(ground,water,door.point,q))
    return {options:[],ends};
  function attach(node){
    const p=node.p;
    if(p[0]!==q[0]&&p[1]!==q[1]||!accessClear(ground,water,q,p))return;
    ends.set(node.key,{node,dist:length(door.point,q)+length(q,p)});
  }
  for(const {node,contact} of options){
    attach(node);
    if(contact&&length(contact,q)>0&&!length(contact,node.p))for(const {node:other} of ground.neighbours(node)){
      const p=other.p;
      if(axisLength(q,p)+axisLength(q,contact)===axisLength(p,contact))attach(other);
    }
  }
  // A bank can cut both corners but still allow a direct walk to a
  // neighbour on the same side. Check that segment independently below.
  return {options,ends};
}

function accessClear(ground,water,a,b){
  return ground.clear(a,b,8)&&ground.clear(b,a,8)&&(!water(a,b)||bridgeDeck(ground,a,b));
}

function bridgeDeck(ground,a,b){
  const i=Math.floor((a[0]+b[0])/1680),j=streetRow((a[1]+b[1])/2);
  if(ground.bridgeDeck?.(i,j,a,b))return true;
  const tile=ground.lookup(i,j).tile;
  return tile?.avenue?.bridge||tile?.network?.bridge;
}

// Reverse multi-source Dijkstra, seeded from every same-settlement venue
// within the straight-line lower bound. Test the actual path in the return
// direction too. There is no route-count or node-count cut-off here.
// Only flag a confirmed excess if a longer, walkable route also exists.
// A disconnected or unverified component remains an independent category.
// Keep full precision for legs used as weights on subsequent transfers.
export function verifyWalkLimit(ground,origins,goals,{water=()=>null,radius=radiusM,exact=false}={}) {
  if(!Number.isFinite(radius)||radius<=0||!goals.length)throw Error('invalid walk survey');
  for(const goal of goals)if(!Number.isFinite(goal.accessM??0)||(goal.accessM??0)<0)
    throw Error('invalid station access distance');
  const cap=radius*metre,eligible=new Set(),active=[],targets=new Map();
  const status=origins.map(door=>{
    const [x,y]=door.point;
    let nearest=Infinity,straight;
    for(const goal of goals){
      const dx=goal.point[0]-x,dy=goal.point[1]-y,dd=dx*dx+dy*dy;
      if(dd<nearest){nearest=dd;straight=goal}
      if(dd<=cap*cap&&Math.sqrt(dd)+(goal.accessM??0)*metre<=cap)eligible.add(goal);
    }
    const entry={door,straight,radial:Math.sqrt(nearest),best:Infinity,goal:null};
    if(nearest<=cap*cap)active.push(entry);
    return entry;
  });
  if(active.length){
    const minRemaining=destinationBounds(active.map(e=>e.door),cap);
    const direct=new Map(),known=new Map(),todo=queue();
    function improve(e,goal,d){
      if(d<=cap&&d<e.best){e.best=d;e.goal=goal}
    }
    function relax(node,dist,goal){
      if(dist>cap||dist>=(known.get(node.key)?.dist??Infinity)||dist+minRemaining(node.p)>cap+1e-7)return;
      known.set(node.key,{dist,goal});
      todo.add(node,dist);
    }
    for(const e of active){
      const {options,ends}=verifiedAccess(ground,e.door,water);
      for(const {id,sign} of options)if(id){
        const k=id+'/'+sign;
        if(!direct.has(k))direct.set(k,new Set());
        direct.get(k).add(e);
      }
      for(const [key,{dist}] of ends){
        if(!targets.has(key))targets.set(key,[]);
        targets.get(key).push({e,dist});
      }
    }
    for(const goal of eligible){
      const {options,ends}=verifiedAccess(ground,goal,water);
      const transfer=(goal.accessM??0)*metre;
      for(const {node,dist} of ends.values())relax(node,dist+transfer,goal);
      for(const {id,sign} of options)if(id)for(const e of direct.get(id+'/'+sign)??[]){
        const a=e.door.sidewalk??e.door.point,b=goal.sidewalk??goal.point;
        if((a[0]===b[0]||a[1]===b[1])&&accessClear(ground,water,a,b))
          improve(e,goal,length(e.door.point,a)+length(a,b)+length(b,goal.point)+transfer);
      }
    }
    for(let it=todo.next();it;it=todo.next()){
      const {node,dist}=it,rec=known.get(node.key);
      if(rec.dist!==dist)continue;
      for(const t of targets.get(node.key)??[])improve(t.e,rec.goal,dist+t.dist);
      for(const {node:next,path} of ground.neighbours(node)){
        const bound=Math.min(cap-minRemaining(next.p)+1e-7,known.get(next.key)?.dist??Infinity);
        if(dist+length(node.p,next.p)>bound)continue;
        let d=dist;
        for(let i=1;i<path.length;i++){
          const a=path[i-1],b=path[i];
          d+=length(a,b);
          if(d>bound||!ground.clear(b,a,8)||water(a,b)&&!bridgeDeck(ground,a,b)){d=Infinity;break}
        }
        if(d<=bound)relax(next,d,rec.goal);
      }
    }
  }
  const recovered=[],over=[],unresolved=[];
  for(const {door,goal,best,straight,radial} of status){
    const row=[door.id,...door.point,door.units];
    if(goal)recovered.push([...row,goal.id,exact?best/metre:metres(best)]);
    else {
      const facts=[...row,door.witness??null,door.upperM??null,straight.id,metres(radial),radial>cap?'radius':'street'];
      if(door.witness)over.push(facts);
      else unresolved.push(facts);
    }
  }
  return {recovered,over,unresolved};
}

export function retainedWorld(a) {
  const old=new Set(a.directory().flatMap(d=>d.doors));
  return nativeProjection({isLegacy:id=>old.has(id)}).streets(expand(region(simulate(0)),0,()=>{}));
}

// The roaming engine caches a small camera window. A breadth-first walk
// revisits an entire ring of old tiles. Hold a bounded batch of immutable,
// already projected tiles at the same census instant to avoid regenerating
// a tile for each sidewalk, with no change to road or collision decisions.
export function surveyTiles(retained) {
  let current=new Map(),previous=new Map();
  return {at(x,y){
    const key=blockKey(Math.floor(x/840),streetRow(y));
    if(current.has(key))return current.get(key);
    if(previous.has(key))return previous.get(key);
    if(current.size>=4096){previous=current;current=new Map()}
    const tile=retained.at(x,y);
    current.set(key,tile);
    return tile;
  }};
}

export function verifySettlementThresholds(root,candidates,{progress}={}){
  if(!national||metre!==24)throw Error('CITY_NATIONAL=1 required');
  const artifact=readArtifact(root),retained=retainedWorld(artifact),water=hydrography();
  for(const [district,rows] of Map.groupBy(candidates,q=>q.district)){
    const {view,places}=districtIndex(artifact.district(district)),ground=streetGround(view,surveyTiles(retained));
    for(const row of rows){
      const p=places.find(v=>v.id===row.id);
      if(!p)throw Error('missing settlement '+row.id);
      const doors=new Map(p.doors.map(d=>[d.id,d]));
      function verify(cases,retail) {
        if(!cases?.length)return null;
        const goals=p.doors.filter(d=>!d.home&&(!retail||d.retail));
        const origins=cases.map(([id,x,y,units,witness,upperM])=>{
          const d=doors.get(id),to=doors.get(witness);
          if(!d?.home||d.units!==units||d.point[0]!==x||d.point[1]!==y||
             witness&&(!to||to.home||retail&&!to.retail||!Number.isFinite(upperM)||upperM<radiusM))
            throw Error('changed district or invalid route '+id);
          return {...d,witness,upperM};
        });
        return verifyWalkLimit(ground,origins,goals,{water});
      }
      const service=verify(row.service,false);
      const same=service&&p.doors.every(d=>d.home||d.retail)&&
        JSON.stringify(row.service)===JSON.stringify(row.retail);
      const result={district,id:p.id,service,retail:same?service:verify(row.retail,true)};
      progress?.(result);
    }
  }
}


// Search from every boundary corner of every unmatched measured component.
// Simultaneous waves of 400 m meet on any verified gap up to 800 m. A wave
// that exhausts *all* of its roads without meeting an external frontier is
// additionally certified closed. Do not label a search-radius cut as closed.
function inspectFrontier(graph,ground,junctions,p,joins,water,reach) {
  const component=new Map(),n=joins.pieces.length;
  const pieces=joins.pieces.map(({door,indices},g)=>{
    for(const index of indices){
      const d=p.blocks[index].lots[0];
      graph.connect(d);graph.label(d);
      if(component.has(d.component)&&component.get(d.component)!==g)throw Error('split physical perimeter');
      component.set(d.component,g);
    }
    return {door,frontier:0,open:0,water:new Set()};
  });
  const known=new Map(),todo=queue(),outside=new Map(),links=new Map();
  function offer(entry) {
    const {node,dist}=entry;
    known.set(node.key,entry);todo.add(node,dist);
  }
  for(const {n:node,component:id} of graph.nodes.values()){
    const group=component.get(id);
    if(group===undefined)continue;
    const {i,j,x,y}=node;
    if(junctions.has(blockKey(i+x,j))&&junctions.has(blockKey(i,j+y)))continue;
    pieces[group].frontier++;
    offer({node,group,dist:0});
  }
  function remember(first,path,last,distance){
    const x=first.group,y=last.group,k=Math.min(x,y)*n+Math.max(x,y);
    if(distance>=(links.get(k)?.distance??Infinity))return;
    function chain(q){
      const parts=[];
      while(q.parent){parts.push(q.path);q=q.parent}
      return parts.reverse();
    }
    const points=[];
    for(const edge of [...chain(first),path,...chain(last).reverse().map(q=>q.slice().reverse())])
      for(const pt of edge)if(!points.length||length(points.at(-1),pt))points.push(pt);
    links.set(k,{from:x,to:y,points,distance});
  }
  for(let it=todo.next();it;it=todo.next()){
    const {node,dist}=it,rec=known.get(node.key);
    if(rec.dist!==dist)continue;
    for(const {node:next,path} of ground.neighbours(node)){
      const group=component.get(graph.nodes.get(next.key)?.component);
      if(rec.group===group)continue;
      let d=dist;
      for(let i=1;i<path.length;i++){
        const a=path[i-1],b=path[i],name=water(a,b);
        if(name&&!bridgeDeck(ground,a,b)){pieces[rec.group].water.add(name);d=Infinity;break}
        if(!ground.clear(b,a,8)){d=Infinity;break}
        d+=length(a,b);
      }
      if(!Number.isFinite(d))continue;
      const other=group===undefined?known.get(next.key):{node:next,group,dist:0};
      if(other&&other.group!==rec.group)remember(rec,path,other,d+other.dist);
      if(d>=(other?.dist??Infinity))continue;
      if(d>reach){
        if(!outside.has(next.key))outside.set(next.key,new Set());
        outside.get(next.key).add(rec.group);
      }else offer({node:next,group:rec.group,dist:d,parent:rec,path});
    }
  }
  for(const [key,groups] of outside)if(!known.has(key))for(const g of groups)pieces[g].open++;
  const parent=pieces.map((_,i)=>i);
  function root(i){return parent[i]===i?i:parent[i]=root(parent[i])}
  const verified=[];
  for(const edge of [...links.values()].sort((a,b)=>a.distance-b.distance)){
    const x=root(edge.from),y=root(edge.to);
    if(x===y)continue;
    parent[y]=x;
    verified.push({from:edge.from,to:edge.to,points:edge.points,distanceM:metres(edge.distance)});
  }
  const groups=pieces.map((_,i)=>root(i));
  const open=new Set(pieces.flatMap((q,i)=>q.open?[groups[i]]:[]));
  return {id:p.id,components:new Set(groups).size,
    pieces:pieces.map((q,i)=>({...q,water:[...q.water],group:groups[i],exhausted:!open.has(groups[i])})),verified};
}

export function districtFrontiers(shard,rows,{retained,water=()=>null,reachM=400}={}){
  const {view,places,junctions,external}=districtIndex(shard,water);
  const ground=streetGround(view,retained&&surveyTiles(retained));
  const graph=pathways(surveyedStreets(view,external,junctions));
  return rows.map(row=>{
    const p=places.find(p=>p.id===row.id);
    if(!p||p.blocks.length!==row.blocks||row.joins?.pieces.length!==row.components)
      throw Error('district changed since first walk survey');
    const record=inspectFrontier(graph,ground,junctions,p,row.joins,water,reachM*metre);
    return {district:shard.district,...record};
  });
}

export function verifySettlementCuts(root,rows,{progress,reachM=400}={}){
  if(!national||metre!==24||!Number.isFinite(reachM)||reachM<=0)throw Error('invalid national walk radius');
  const a=readArtifact(root),retained=retainedWorld(a),water=hydrography();
  for(const [district,local] of Map.groupBy(rows.filter(r=>r.components>1),r=>r.district))
    for(const record of districtFrontiers(a.district(district),local,{retained,water,reachM}))
      progress?.(record);
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [root,output,prefix]=process.argv.slice(2),start=Date.now(),cases=[];
  const result=auditSettlements(root,{
    native:!!prefix||process.env.NATIVE==='1',
    select:id=>!process.env.DISTRICT||id===process.env.DISTRICT,
    detail:prefix?detail=>{
      const row=thresholdCandidates(detail);
      if(row)cases.push(row);
    }:null,
    progress:(id,rows)=>console.error(id,rows.length,rows.filter(r=>r.components>1).length,Math.round((Date.now()-start)/1000)+'s')
  });
  if(output)writeFileSync(output,JSON.stringify(result));
  if(prefix){
    const stream=key=>{
      const file=prefix+'-'+key+'.jsonl';
      writeFileSync(file,'');
      return row=>appendFileSync(file,JSON.stringify(row)+'\n');
    };
    cases.forEach(stream('candidates'));
    verifySettlementCuts(root,result.settlements,{progress:stream('cuts')});
    verifySettlementThresholds(root,cases,{progress:stream('800')});
  }
  console.log(result.revision,result.settlements.length);
}
