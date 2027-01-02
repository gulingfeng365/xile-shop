// Mount verified geometry on the existing national world.at interface. A
// frame always sees a complete neighbourhood, even across district seams.
import {across,deep,streetRow,streetTop,streetInset,blockKey,metre,pixelsPerKm} from './city2d-grid.js';
import {nearestSeat} from './city2d-nation.js';
import {districtScenePolygons} from './city2d-district-infill-polygons.js';
import {lane,contains,overlaps,streetX,streetY} from './city2d-rebuild-block.js';
import {streetGround} from './city2d-rebuild-ground.js?v=mixed-walkway-seam-approach-v1';
import {drawRebuildExterior} from './city2d-rebuild-exterior.js?v=mixed-walkway-seam-approach-v1';
import {housingSlots} from './city2d-rebuild-housing.js';
import {bayId,sameRevision} from './city2d-map-contract.js';
import {nativeProjection,hallId,hallName} from './city2d-rebuild-native.js';
import {combineRebuildDistricts} from './city2d-reviewed-map-reader-core.js';

const extents=districtScenePolygons.map(([id,,type,coords])=>{
  const parts=type==='Polygon'?[coords]:coords;
  const boxes=parts.map(([shell])=>{
    let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
    for(const [x,y] of shell){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}
    return [l*pixelsPerKm,t*pixelsPerKm,(r-l)*pixelsPerKm,(b-t)*pixelsPerKm];
  });
  return {id,boxes};
});
const column=x=>Math.floor(x/840);
const tileKey=(x,y)=>blockKey(column(x),streetRow(y));
const within=([x,y,w,h],[u,v])=>x<=u&&u<x+w&&y<=v&&v<y+h;
const expanded=([x,y,w,h],d)=>[x-d,y-d,w+2*d,h+2*d];

export function districtWindow(x,y) {
  if(!Number.isFinite(x)||!Number.isFinite(y))throw Error('invalid map focus');
  // Overscan also covers the base of a tall building beyond the viewport.
  // Intersect whole polygons' bounding boxes, never sample just the centre.
  const rect=expanded([column(x)*840,streetTop(streetRow(y)),840,720],840*9);
  return extents.filter(p=>p.boxes.some(b=>overlaps(b,rect))).map(p=>p.id).sort();
}
export {combineRebuildDistricts};
function nativeLot(b,x,y,city) {
  const [u,v,w,h]=b.rect,{spec:s}=b,source=b.source??{};
  // Older visual styles use a numeric variation seed. Never use it as the
  // address or storage key. Only plotId identifies the actual building.
  let seed=0;
  for(const c of b.id)seed=(Math.imul(seed,31)+c.charCodeAt(0))>>>0;
  const home=s.kind==='housing',units=[];
  if(home)for(let l=1;l<=s.levels;l++)units.push(...housingSlots(s,l));
  return {...source,id:source.lotId??seed,plotId:hallId(b.id),
    name:hallId(b.id)===b.id?b.name:hallName(b),city:source.city??city,
    u:u-x+w/2,v:v-y+h,w,h,depth:h,footprint:h,levels:s.levels,facing:b.facing,
    variant:source.variant??seed%4,zone:'urban',use:s.use,
    ...(home?{units:s.units,residentialFloors:s.levels,measuredUnits:units}:{}),
    measured:b};
}

function streets(ground,i,j,bounds){
  const segments=[],road=[],crossings=[];
  for(let row=j-1;row<=j+1;row++)for(let col=i-1;col<=i+1;col++)for(const axis of [0,1]){
    if(col<0||row<0||col+1-axis>=across||row+axis>=deep)continue;
    const x=streetX(col),y=streetY(row);
    const box=[x-lane,y-lane,(axis?0:840)+lane*2,(axis?streetY(row+1)-y:0)+lane*2];
    if(!overlaps(bounds,box,204))continue;
    const segment=ground.segment(col,row,axis);
    if(!segment)continue;
    segments.push(segment);
    if(segment.restrictions.includes('closed'))continue;
    road.push({box,axis,segment});
    if(!segment.restrictions.some(r=>r==='no-walk'||r==='no-crossing'))crossings.push(...segment.crossings);
  }
  const on=(x,y)=>road.some(r=>contains(r.box,x,y));
  // The two probe points per axis are fixed for the lifetime of this tile.
  // Classify geometry once; live segment restrictions are still read for
  // each query. Never reuse the result across a replacement tile/pin.
  const cx=streetX(i),cy=streetY(j);
  const arms=[[],[],[],[]];
  for(const {box,axis,segment} of road)for(const side of [0,1]){
    const offset=side?144:-144;
    if(contains(box,cx+offset*(1-axis),cy+offset*axis))arms[axis*2+side].push(segment);
  }
  function through(axis,direction){
    if(axis!==0&&axis!==1)return false;
    const blocked=direction>0?'reverse-only':'forward-only';
    for(let side=0;side<2;side++){
      let open=false;
      for(const segment of arms[axis*2+side]){
        const r=segment.restrictions;
        if(!r.includes('no-drive')&&!r.includes(blocked)){open=true;break}
      }
      if(!open)return false;
    }
    return true;
  }
  return {segments,through,crossings,
    place:(x,y)=>crossings.some(r=>contains(r,x,y))?'zebra':on(x,y)?'road':null,
    onRoad:(x,y)=>road.some(r=>contains(r.box,x,y)&&!r.segment.restrictions.includes('no-drive'))};
}

// Cached measured tiles retain only an owner reference. Every pavement,
// turn and lazy seam query reads that reference; a previous neighbourhood's
// ground closure cannot survive a successful rebind.
const measuredFrames=new WeakMap();
const equalTileData=(a,b)=>{
  if(Object.is(a,b))return true;
  if(a===null||b===null||typeof a!=='object'||typeof b!=='object')return false;
  const p=Object.getPrototypeOf(a);
  if(p!==Object.getPrototypeOf(b)||(!Array.isArray(a)&&p!==Object.prototype&&p!==null))return false;
  if(Array.isArray(a)&&a.length!==b.length)return false;
  const keys=Object.keys(a);
  return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&equalTileData(a[k],b[k]));
};
function frameTransitions(frame){
  return frame.transitions??=frame.ground.walkwayTransitions?.(frame.i,frame.j)??[];
}
function measuredFrame({ground,i,j,bounds,blocks,streetsAt,bridgeSolids,bridgeWet,bridgeRails,bays,gates,parking,transitions}){
  const [x,y]=bounds;
  return {ground,i,j,bounds,blocks,streetsAt,bridgeSolids,bridgeWet,bridgeRails,bays,gates,parking,transitions,
    footways:[...streetsAt.segments.flatMap(s=>s.sidewalks),...blocks.flatMap(b=>b.walks??[])],
    waterRects:(bridgeWet??[]).map(([l,t,w,h])=>[l-x,t-y,w,h])};
}
function measuredRebuild(ref){
  const wet=(frame,u,v)=>frame.bridgeWet?.some(r=>contains(r,u,v))??false;
  function onTransition(frame,u,v){
    // The longest approach is 144 units and wholly inside this tile.
    const [left,top,w,h]=frame.bounds,xx=u-left,yy=v-top;
    if(xx<0||yy<0||xx>w||yy>h||
       Math.min(xx,w-xx)>144&&Math.min(yy,h-yy)>144)return false;
    const p=[u,v];
    for(const {axis,half,points} of frameTransitions(frame)){
      const along=p[axis],cross=1-axis;
      for(let k=1;k<points.length;k++){
        const a=points[k-1],b=points[k],lo=Math.min(a[axis],b[axis]),hi=Math.max(a[axis],b[axis]);
        if(along<lo||along>hi)continue;
        const f=(along-a[axis])/(b[axis]-a[axis]);
        if(Math.abs(p[cross]-a[cross]-(b[cross]-a[cross])*f)<=half)return true;
      }
    }
    return false;
  }
  return {
    get segments(){return ref.current.streetsAt.segments},
    through:(axis,direction)=>ref.current.streetsAt.through(axis,direction),
    get crossings(){return ref.current.streetsAt.crossings},
    get bounds(){return ref.current.bounds},
    get blocks(){return ref.current.blocks},
    get bays(){return ref.current.bays},
    get gates(){return ref.current.gates},
    get walkwayTransitions(){return frameTransitions(ref.current)},
    onFootway(u,v){
      const frame=ref.current;
      return !wet(frame,u,v)&&(frame.footways.some(r=>contains(r,u,v))||onTransition(frame,u,v));
    },
    get waterRects(){return ref.current.waterRects},
    place(u,v){
      const frame=ref.current;
      return wet(frame,u,v)?null:frame.streetsAt.place(u,v);
    },
    onRoad(u,v){
      const frame=ref.current;
      return !wet(frame,u,v)&&(frame.streetsAt.onRoad(u,v)||frame.parking.some(r=>contains(r,u,v)));
    },
    paint(c,flat){
      const frame=ref.current,[x,y]=frame.bounds;
      c.save();
      try {
        c.translate(-x,-y);
        drawRebuildExterior(c,{bounds:frame.bounds,blocks:frame.blocks,segments:frame.streetsAt.segments,
          walkwayTransitions:frameTransitions(frame),flat});
      } finally {c.restore()}
    }
  };
}
function nextMeasuredFrame(tile,ground,area,expectedPin=null){
  const ref=measuredFrames.get(tile),old=ref?.current;
  // The older revision subscriber may retain an unaffected tile. It still
  // bears its original pin and is never silently promoted by this cache.
  if(!old||expectedPin&&(!ref.pin||!sameRevision(ref.pin,expectedPin)))return null;
  try {
    const {i,j}=old;
    const {bounds,changed,bridgeSolids=[],bridgeWet=null,bridgeRails=[]}=ground.lookup(i,j);
    if(!changed||!equalTileData(old.bounds,bounds)||
       !equalTileData(old.bridgeSolids,bridgeSolids)||!equalTileData(old.bridgeWet,bridgeWet)||
       !equalTileData(old.bridgeRails,bridgeRails))return null;
    // Only the original immutable loaded block objects can reuse the
    // already materialized native lots, bays, stops and building solids.
    // An evicted/reconstructed block or changed ordering is a safe miss.
    const blocks=area.around(expanded(bounds,204));
    if(blocks.length!==old.blocks.length||blocks.some((b,k)=>b!==old.blocks[k]))return null;
    const gates=new Map();
    for(const block of blocks)for(const entry of block.stations??[]){
      if(!within(bounds,entry.point))continue;
      const gate=area.metro.gates.get(entry.id),before=old.gates.get(entry.id);
      if(!gate||!before||Object.keys(gate).length!==Object.keys(before).length||
         Object.keys(gate).some(k=>!Object.hasOwn(before,k)||gate[k]!==before[k]))return null;
      gates.set(entry.id,gate);
    }
    if(gates.size!==old.gates.size)return null;
    const streetsAt=streets(ground,i,j,bounds);
    // Includes all original turns, arrows, closures, signed sidewalks and
    // bridge metadata, not just the ID or the number of roads.
    if(!equalTileData(old.streetsAt.segments,streetsAt.segments))return null;
    const transitions=ground.walkwayTransitions?.(i,j)??[];
    if(!equalTileData(frameTransitions(old),transitions))return null;
    return {ref,next:measuredFrame({ground,i,j,bounds,blocks,streetsAt,bridgeSolids,bridgeWet,bridgeRails,
      bays:old.bays,gates,parking:old.parking,transitions})};
  }catch{return null}
}

// A street door lives in exactly one tile. A wall, wide building or bay
// intersecting a seam supplies collision information on BOTH sides.
export function measuredTile(ground,area,i,j) {
  const {bounds,changed,bridgeSolids=[],bridgeWet=null,bridgeRails=[]}=ground.lookup(i,j);
  if(!changed)return null;
  const [x,y]=bounds,key=blockKey(i,j),streetsAt=streets(ground,i,j,bounds);
  const blocks=area.around(expanded(bounds,204));
  const stops=Object.create(null),lots=[],boxes=[],bays=[],parking=[],gates=new Map();
  const city=nearestSeat(x+420,streetY(j));
  function solid(rect,kind){
    if(overlaps(bounds,rect,8))boxes.push([rect[0]-x,rect[1]-y,rect[2],rect[3],kind]);
  }
  // The signed local channel and its actual bridge rails are distinct
  // geometry. Keep both solid to walking; a registered wet-car admission
  // may enter only the channel, never the bridge's physical protection.
  if(bridgeWet){
    for(const rect of bridgeWet)solid(rect,'bridge-water');
    for(const rect of bridgeRails)solid(rect,'bridge-bank');
  }else for(const rect of bridgeSolids)solid(rect,'bridge-bank');
  for(const block of blocks){
    for(const b of block.lots){
      solid(b.rect,'building');
      for(const [index,rect] of b.bays.entries()){
        const [a,d,w,h]=rect,point=[a+w/2,d+h/2];
        if(overlaps(bounds,rect))parking.push(rect);
        if(!within(bounds,point))continue;
        const vertical=h>w,dir=b.facing==='N'||b.facing==='E'?1:-1;
        bays.push({id:bayId(b.id,index+1),x:point[0]-x,y:point[1]-y,length:Math.max(w,h),
          width:Math.min(w,h),dir,axis:+vertical,angle:(vertical?Math.PI/2:0)+(dir===1?0:Math.PI),rect});
      }
      if(!within(bounds,b.point))continue;
      const lot=nativeLot(b,x,y,city);
      lots.push(lot);
      stops[lot.plotId]=[...b.point,lot.name,b.spec.kind==='housing'?'进入住宅':'进入'+lot.name,[...b.rect]];
    }
    for(const e of block.stations??[]){
      solid(e.rect,'lift');
      if(!within(bounds,e.point))continue;
      const gate=area.metro.gates.get(e.id);
      if(!gate)throw Error('missing station connection');
      gates.set(e.id,gate);stops[e.id]=[...e.point,e.name,gate.passage?'过人行地道':'进地铁站',[...e.rect]];
    }
  }
  const ref={pin:null,current:measuredFrame({ground,i,j,bounds,blocks,streetsAt,bridgeSolids,bridgeWet,bridgeRails,bays,gates,parking})};
  const tile={x,y,dy:streetInset(j),key,lots,boxes,stops,trees:[],streetLights:[],towers:[],
    urbanCity:city,area:blocks[0]?.lots[0]?.district??'接驳路',zone:'urban',rural:false,rebuild:measuredRebuild(ref)};
  measuredFrames.set(tile,ref);return tile;
}

export function createRebuildWorld(map,{maxTiles=144}={}) {
  // Native pavement projection is fixed to the exact resident reader.
  // The stable venues map only consults the currently resident directory
  // for its original retired-ID filter; it does not cache projected tiles.
  let sceneView=map.view(),directory=sceneView.manifest.directory.digest;
  const projectionFor=view=>nativeProjection({isLegacy:id=>view.isLegacy(id)});
  let projection=projectionFor(sceneView);
  const venueProjection=nativeProjection({isLegacy:id=>sceneView.isLegacy(id)});
  let nativeSource,native,world,register,ground,area,active=[],localKey='',focus=null,requested=null;
  let generation=0,rev=map.pin(),lastError=null;
  const tiles=new Map(),doors=new Map(),gates=new Map();
  let newest=null,crosstownScopeArea=null,crosstownScopeToken=null;
  let retainedRenderTiles=Object.freeze([]),registrationRepair=[];
  function remove(tile) {
    if(newest===tile)newest=null;
    register(tile,false);
    for(const l of tile.lots){
      if(world.venues.get(l.plotId)===l)world.venues.delete(l.plotId);
      doors.delete(l.plotId);
    }
    for(const id of tile.rebuild.gates.keys())gates.delete(id);
    tiles.delete(tile.key);
  }
  function reset(reuse=false,nextActive=active){
    const nextArea=combineRebuildDistricts(nextActive),nextGround=streetGround(nextArea,native);
    const plans=new Map(),kept=[];
    // Bound eager proof starts to eight most-recent measured tiles and
    // a six-ms admission budget. A single proof is synchronous and may
    // run longer; do not start another after the deadline. All other tiles
    // follow the original lazy eviction/rebuild path. No cross-pin reuse.
    const nativeEpoch=native?.busGroundRevision?.();
    if(reuse){
      const deadline=performance.now()+6;
      for(const tile of [...tiles.values()].slice(-8).reverse()){
        if(performance.now()>=deadline)break;
        const plan=nextMeasuredFrame(tile,nextGround,nextArea,rev);
        if(plan)plans.set(tile,plan);
      }
      if(nativeEpoch!==native?.busGroundRevision?.())plans.clear();
    }
    for(const tile of tiles.values()){
      const plan=plans.get(tile);
      if(!plan){remove(tile);continue}
      // Repoint every retained method/getter in one synchronous commit.
      // Existing references to tile.rebuild continue to read the new owner.
      plan.ref.current=plan.next;
      for(const [id,gate] of plan.next.gates)gates.set(id,gate);
      kept.push(tile);
    }
    active=nextActive;area=nextArea;ground=nextGround;
    retainedRenderTiles=Object.freeze(kept);
  }
  function repairRegistrations(){
    if(!registrationRepair.length)return true;
    const remaining=[];
    // Register is the original synchronous host cache/street-label owner.
    // Re-adding an old measured tile is idempotent; never restore an
    // object which has already left the current original registry.
    for(const tile of registrationRepair){
      if(tiles.get(tile.key)!==tile)continue;
      try{register(tile,true)}catch{remaining.push(tile)}
    }
    registrationRepair=remaining;
    return !remaining.length;
  }
  function mountRevision(view,pin,loaded){
    if(!repairRegistrations())throw Error('resident scene registration repair pending');
    if(!world||!nativeSource||typeof register!=='function'||!(world.venues instanceof Map))
      return false;
    // Prepare the entire replacement in a new exact reader-bound native
    // projection. It cannot populate or invalidate the old scene's cache.
    const nextDirectory=view.manifest.directory.digest,nextProjection=projectionFor(view);
    const nextNative=nextProjection.streets(nativeSource),nextArea=combineRebuildDistricts(loaded);
    const nextGround=streetGround(nextArea,nextNative),oldTiles=[...tiles.values()];
    const emptyRender=Object.freeze([]),attempted=[];
    // External registration is the only owner callback. Do not touch
    // any original internal tile/door/gate/venue map until all calls pass.
    try{
      for(const tile of oldTiles){attempted.push(tile);register(tile,false)}
      if(view!==map.view()||!sameRevision(view.pin,pin)||!sameRevision(pin,map.pin()))
        throw Error('resident scene owner changed during mount');
    }catch(err){
      registrationRepair=attempted;repairRegistrations();localKey='';
      throw err;
    }
    // No host callback remains after this point. Remove only the exact
    // old owned measured entries, preserving unrelated original venues.
    for(const tile of oldTiles)for(const lot of tile.lots)
      if(Map.prototype.get.call(world.venues,lot.plotId)===lot)
        Map.prototype.delete.call(world.venues,lot.plotId);
    tiles.clear();doors.clear();gates.clear();newest=null;retainedRenderTiles=emptyRender;
    sceneView=view;directory=nextDirectory;projection=nextProjection;native=nextNative;
    active=loaded;area=nextArea;ground=nextGround;rev=pin;
    return true;
  }
  function commitSceneWindow(view,pin,loaded,reuse=false){
    if(view!==map.view()||!sameRevision(view.pin,pin)||!sameRevision(pin,map.pin()))return false;
    if(sceneView===view&&sameRevision(rev,pin)){
      if(!repairRegistrations())throw Error('resident scene registration repair pending');
      reset(reuse,loaded);return true;
    }
    return mountRevision(view,pin,loaded);
  }
  function install(next,add) {
    if(!repairRegistrations())throw Error('resident scene registration repair pending');
    if(world)for(const tile of tiles.values())remove(tile);
    nativeSource=next;native=projection.streets(next);
    world=Object.assign(Object.create(next),{venues:venueProjection.venues(next.venues)});
    register=add;
    reset();
    world.at=at;
    // This synchronous scope describes only the currently loaded signed
    // district references, never native fallback or a remote map request.
    // The old transit adapter can ask whether its exact swept rectangle is
    // fully covered without generating or registering distant tiles.
    world.crosstownGroundScope=()=>{
      const pin=map.pin(),ownerArea=area;
      const resident=!!(ownerArea&&localKey&&!registrationRepair.length&&sceneView===map.view()&&sameRevision(rev,pin));
      if(crosstownScopeArea!==ownerArea){crosstownScopeArea=ownerArea;crosstownScopeToken=Object.freeze({})}
      return {pin,area:resident?crosstownScopeToken:null,covers(left,top,right,bottom){
        if(!resident||ownerArea!==area||sceneView!==map.view()||registrationRepair.length||!sameRevision(pin,map.pin())||
          ![left,top,right,bottom].every(Number.isFinite)||left>=right||top>=bottom||
          left<0||top<world.top||right>world.w||bottom>world.h)return false;
        const box=[left-1,top-1,right-left+2,bottom-top+2];let found=false;
        for(const district of extents){
          if(!district.boxes.some(bounds=>overlaps(bounds,box)))continue;
          found=true;if(!ownerArea.districts.has(district.id))return false;
        }
        return found;
      }};
    };
    return world;
  }
  function at(x,y) {
    if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<world.top||x>=world.w||y>=world.h)return;
    const key=tileKey(x,y);
    // Consecutive collision/pavement queries in the same measured tile
    // already point at the MRU slot. Preserve the exact LRU ordering
    // without deleting/reinserting that slot for each sample.
    let tile=tiles.get(key);
    if(tile){
      if(tile!==newest){tiles.delete(key);tiles.set(key,tile);newest=tile}
      return tile;
    }
    const i=column(x),j=streetRow(y);
    const info=ground.lookup(i,j);
    if(!info.changed)return info.tile?.airfieldShaft?info.tile:ground.nativeRoadTile(native.at(x,y),i,j);
    tile=measuredTile(ground,area,i,j);
    measuredFrames.get(tile).pin=rev;
    if(tiles.size>=maxTiles)remove(tiles.values().next().value);
    for(const lot of tile.lots){
      world.venues.set(lot.plotId,lot);
      doors.set(lot.plotId,lot.measured);
    }
    for(const [id,gate] of tile.rebuild.gates)gates.set(id,gate);
    tiles.set(key,tile);newest=tile;
    register(tile,true);
    return tile;
  }
  function desired(x,y){
    const key=tileKey(x,y);
    if(focus?.key===key)return focus;
    const ids=districtWindow(x,y);
    return focus={key,ids,name:ids.join('|')};
  }
  // A full neighbourhood includes nine overscan tiles. A distant
  // not-yet-loaded district must not freeze already proved local ground.
  // This is movement admission only, never the full-window ready/route/
  // door/transaction owner. Include complete touched cells plus every
  // immediate neighbour plus its own native taper dependencies.
  let motionCoverageArea=null,motionCoveragePin=null;
  const motionCoverage=new Map();
  function residentMotionSegment(a,b=a){
    if(!world||!area||!localKey||!Array.isArray(a)||a.length!==2||
      !Array.isArray(b)||b.length!==2||![...a,...b].every(Number.isFinite))return false;
    const pin=map.pin();
    if(registrationRepair.length||sceneView!==map.view()||!sameRevision(rev,pin))return false;
    // The original streetGround enables its bank/water-axis checks when
    // the loaded source contains real roads or transfers. Do not admit
    // fallback movement if an arriving neighbour could first enable it.
    if(!area.footways?.roads?.length&&!area.footways?.transfers?.length)return false;
    const i0=Math.min(column(a[0]),column(b[0])),i1=Math.max(column(a[0]),column(b[0]));
    const j0=Math.min(streetRow(a[1]),streetRow(b[1])),j1=Math.max(streetRow(a[1]),streetRow(b[1]));
    if(i0<2||j0<2||i1>=across-2||j1>=deep-2||i1-i0>1||j1-j0>1)return false;
    if(motionCoverageArea!==area||motionCoveragePin!==pin){
      motionCoverageArea=area;motionCoveragePin=pin;motionCoverage.clear();
    }
    const key=[i0,j0,i1,j1].join('/');
    if(motionCoverage.has(key))return motionCoverage.get(key);
    const scope=world.crosstownGroundScope();
    const covered=!!scope.area&&sameRevision(scope.pin,pin)&&scope.covers(
      (i0-2)*840,streetTop(j0-2),(i1+3)*840,
      streetTop(j1+2)+560+streetInset(j1+2));
    if(motionCoverage.size>=128)motionCoverage.delete(motionCoverage.keys().next().value);
    motionCoverage.set(key,covered);
    return covered;
  }
  function ready(x,y) {
    return !registrationRepair.length&&sceneView===map.view()&&sameRevision(rev,map.pin())&&localKey===desired(x,y).name&&!!area;
  }
  async function ensure(x,y) {
    if(ready(x,y)){
      // Returning to the already resident signed window is a real scene
      // choice. A delayed request for another window must not overwrite
      // it, although its verified immutable district payload may cache.
      if(requested&&(requested.name!==localKey||!sameRevision(requested.pin,map.pin()))){
        generation++;requested=null
      }
      return true
    }
    const target=desired(x,y);
    if(requested?.name===target.name&&sameRevision(requested.pin,map.pin()))return requested.job;
    const ticket=++generation,pin=map.pin();
    // The current scene owns its verified immutable districts even when
    // an unrelated address/route query evicts them from the reader's LRU.
    // Reuse only within exactly the same pin; across revisions every
    // district must be obtained through the verified replacement reader.
    const reader=map.view();
    const retained=!registrationRepair.length&&sceneView===reader&&sameRevision(rev,pin)?new Map(active.map(d=>[d.district,d])):null;
    const job=Promise.all(target.ids.map(id=>{
      const held=retained?.get(id);
      if(!held)return map.district(id,pin);
      // Count an exact existing retained-object hit as current use. Older
      // readers may omit this optional touch; never refetch or reinsert.
      if(reader?.pin&&sameRevision(reader.pin,pin))reader.touch?.(id,held);
      return held;
    })).then(loaded=>{
      if(generation!==ticket||!sameRevision(pin,map.pin()))return false;
      // Keep old scene and registration until all new signed district
      // payloads are verified. Same-pin retained objects are rechecked.
      if(!commitSceneWindow(reader,pin,loaded,!!retained))return false;
      localKey=target.name;lastError=null;
      return true;
    }).catch(err=>{
      if(generation!==ticket||!sameRevision(pin,map.pin()))return false;
      lastError=err;throw err
    }).finally(()=>{if(generation===ticket)requested=null});
    requested={name:target.name,job,pin,ownerToken:Object.freeze({})};
    return job;
  }
  map.subscribe('scene',event=>{
    const view=map.view(),current=map.pin();
    if(!sameRevision(event.current,current)||!sameRevision(view.pin,current))return;
    generation++;requested=null;retainedRenderTiles=Object.freeze([]);
    // A missed release or a previous incomplete mount makes the old
    // references unproved for this immediate parent. Keep the reached
    // local scene and let the original ensure acquire the exact current
    // window instead of promoting old geometry to the new signed pin.
    if(!world||!area||registrationRepair.length||!sameRevision(rev,event.previous)||!sameRevision(sceneView.pin,event.previous)){
      localKey='';return;
    }
    const affected=new Set(event.districts.map(d=>d.district));
    const loaded=active.map(r=>{
      const before=sceneView.ref(r.district),after=view.ref(r.district);
      if(!before||!after||before.id!==r.district||after.id!==r.district)return null;
      if(before.digest===after.digest)return r;
      if(!affected.has(r.district))return null;
      const next=view.cached(r.district);
      return next?.district===r.district?next:null;
    });
    // Dirty entries can be absent from the current reader's bounded LRU.
    // No newly fetched or historical scene is claimed as ready until the
    // exact current owner completes ensure(). No position is touched.
    if(loaded.some(r=>!r)){localKey='';return}
    // A revision change is not a same-pin window. Even if the changed
    // district is elsewhere, a measured tile's captured ground closure
    // must never survive as a current-revision cache object.
    if(!commitSceneWindow(view,current,loaded,false))localKey='';
  });
  return Object.freeze({
    install,at,ready,residentMotionSegment,ensure,pin:()=>rev,busy:()=>!!requested,error:()=>lastError,
    // A caller may retire only its exact ordinary scene-load ownership.
    // The immutable already authorized download can still populate cache.
    windowOwnerToken:()=>requested?.ownerToken??null,
    supersedeWindow:token=>{
      if(!token||requested?.ownerToken!==token)return false;
      generation++;requested=null;return true;
    },
    districtIds:()=>active.map(a=>a.district),ground:()=>ground,area:()=>area,
    // Return only proof-retained objects that still own their cache key.
    // The renderer compares its bitmap.sourceTile by exact identity.
    retainedRenderTiles:()=>Object.freeze(retainedRenderTiles.filter(t=>tiles.get(t.key)===t)),
    project:tile=>projection.project(tile),retired:(id,lot)=>projection.retired(id,lot),
    door:id=>doors.get(id)??null,gate:id=>gates.get(id)??area?.metro.gates.get(id)??null,
    nearby:([x,y],radius=600)=>{
      const rows=[];
      for(const block of area.around([x-radius,y-radius,2*radius,2*radius])){
        for(const row of [...block.lots,...(block.stations??[])]){
          const distance=Math.hypot(x-row.point[0],y-row.point[1]);
          if(distance<=radius)rows.push({row,distance});
        }
      }
      return rows.sort((a,b)=>a.distance-b.distance);
    },
    walk:(a,b,options)=>ground.walk(a,b,options),drive:(a,b,options)=>ground.drive(a,b,options)
  });
}
