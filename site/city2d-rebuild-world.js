// Mount verified geometry on the existing national world.at interface. A
// frame always sees a complete neighbourhood, even across district seams.
import {across,deep,streetRow,streetTop,streetInset,blockKey,metre,pixelsPerKm} from './city2d-grid.js';
import {nearestSeat} from './city2d-nation.js';
import {districtScenePolygons} from './city2d-district-infill-polygons.js';
import {lane,contains,overlaps,streetX,streetY} from './city2d-rebuild-block.js';
import {streetGround} from './city2d-rebuild-ground.js?v=mixed-walkway-seam-approach-v1-historic-exit-v1';
import {drawRebuildExterior} from './city2d-rebuild-exterior.js?v=mixed-walkway-seam-approach-v1';
import {housingSlots} from './city2d-rebuild-housing.js';
import {bayId,sameRevision} from './city2d-map-contract.js';
import {nativeProjection,hallId,hallName,historicFacadesEnabled,historicNativePreflightAuthority} from './city2d-rebuild-native.js?v=historic-physical-v1';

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
export function combineRebuildDistricts(districts) {
  const gates=new Map(),links=[],lines=[],access=[],terminals=[];
  const footways={roads:[],bridges:[],transfers:[]};
  const passages=[],regional=[],shops=new Map(),yards=[];
  for(const view of districts){
    yards.push(...(view.metro?.yards??[]));
    if(view.footways)for(const k of Object.keys(footways))footways[k].push(...view.footways[k]);
    for(const line of view.metro?.lines??[]){
      lines.push(line);
      for(const station of line.stations)for(const entry of [station,...(station.exits??[])])
        gates.set(entry.id,{stationId:station.id,lineId:line.id,exitId:entry.id,line,station,entry});
    }
    for(const passage of view.passages??[]){
      passages.push(passage);
      for(const entry of passage.ends)gates.set(entry.id,{lineId:passage.id,stationId:entry.id,
        exitId:entry.id,passage,station:entry,entry});
    }
    for(const [id,index] of view.shopping?.doors??[]){
      const [lineId,entryId,exitId,destination]=view.shopping.routes[index];
      shops.set(id,{lineId,entryId,exitId,destination});
    }
    for(const [id,destination] of view.shopping?.walks??[]){
      if(shops.has(id))throw Error('conflicting shop direction');
      shops.set(id,{lineId:null,destination});
    }
    regional.push(...(view.metro?.regional??[]));
    links.push(...(view.metro?.links??[]));
    access.push(...(view.metro?.access??[]));
    terminals.push(...(view.metro?.terminals??[]));
  }
  return Object.freeze({
    districts:new Set(districts.map(view=>view.district)),
    at(x,y){
      for(const district of districts){const b=district.at(x,y);if(b)return b}
      return null;
    },
    around:box=>districts.flatMap(d=>d.around(box)),
    metro:{gates,links,lines,access,terminals,regional,yards},footways,passages,shops
  });
}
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
  const wetAt=(u,v)=>bridgeWet?.some(r=>contains(r,u,v))??false;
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
  // The measured sidewalks sit beyond a real parking apron. Their
  // centres can be outside the old procedural road's 123-unit threshold.
  const footways=[...streetsAt.segments.flatMap(s=>s.sidewalks),...blocks.flatMap(b=>b.walks??[])];
  let transitions;
  const getTransitions=()=>transitions??=ground.walkwayTransitions?.(i,j)??[];
  const onTransition=(u,v)=>{
    // The longest approach is 144 units and wholly inside this tile.
    // Don't calculate any seam geometry for the normal interior query.
    const [left,top,w,h]=bounds,xx=u-left,yy=v-top;
    if(xx<0||yy<0||xx>w||yy>h||
       Math.min(xx,w-xx)>144&&Math.min(yy,h-yy)>144)return false;
    const p=[u,v];
    for(const {axis,half,points} of getTransitions()){
      const along=p[axis],cross=1-axis;
      for(let k=1;k<points.length;k++){
        const a=points[k-1],b=points[k],lo=Math.min(a[axis],b[axis]),hi=Math.max(a[axis],b[axis]);
        if(along<lo||along>hi)continue;
        const f=(along-a[axis])/(b[axis]-a[axis]);
        if(Math.abs(p[cross]-a[cross]-(b[cross]-a[cross])*f)<=half)return true;
      }
    }
    return false;
  };
  const rebuild={...streetsAt,bounds,blocks,bays,gates,
    get walkwayTransitions(){return getTransitions()},
    onFootway:(u,v)=>!wetAt(u,v)&&(footways.some(r=>contains(r,u,v))||onTransition(u,v)),
    waterRects:(bridgeWet??[]).map(([l,t,w,h])=>[l-x,t-y,w,h]),
    place:(u,v)=>wetAt(u,v)?null:streetsAt.place(u,v),
    onRoad:(u,v)=>!wetAt(u,v)&&(streetsAt.onRoad(u,v)||parking.some(r=>contains(r,u,v))),
    paint(c,flat){
      c.save();
      try {
        c.translate(-x,-y);
        drawRebuildExterior(c,{bounds,blocks,segments:streetsAt.segments,walkwayTransitions:getTransitions(),flat});
      } finally {c.restore()}
    }};
  return {x,y,dy:streetInset(j),key,lots,boxes,stops,trees:[],streetLights:[],towers:[],
    urbanCity:city,area:blocks[0]?.lots[0]?.district??'接驳路',zone:'urban',rural:false,rebuild};
}

// Export only the same module's isolated test capability. The normal game
// call uses no option; child-map/rights activation is deliberately absent.
export const historicNativeWorldPreflightAuthority=historicNativePreflightAuthority;
export function createRebuildWorld(map,{maxTiles=144,historicNativePreflight=null}={}) {
  const projection=nativeProjection({isLegacy:id=>map.view().isLegacy(id),pin:()=>map.pin()},
    {historicNativePreflight});
  const preflight=historicNativePreflight===historicNativePreflightAuthority;
  let directory=map.view().manifest.directory.digest;
  let native,world,register,ground,area,active=[],localKey='',focus=null,requested=null;
  let generation=0,rev=map.pin(),lastError=null;
  const tiles=new Map(),doors=new Map(),gates=new Map();
  let newest=null,crosstownScopeArea=null,crosstownScopeToken=null;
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
  function reset(){
    for(const tile of tiles.values())remove(tile);
    area=combineRebuildDistricts(active);ground=streetGround(area,native);
  }
  function install(next,add) {
    if(world)for(const tile of tiles.values())remove(tile);
    native=projection.streets(next);
    world=Object.assign(Object.create(next),{venues:projection.venues(next.venues)});
    register=add;
    reset();
    world.at=at;
    world.historicExit=(a,b)=>ready(...a)&&ready(...b)&&ground.historicExit(a,b);
    // This synchronous scope describes only the currently loaded signed
    // district references, never native fallback or a remote map request.
    // The old transit adapter can ask whether its exact swept rectangle is
    // fully covered without generating or registering distant tiles.
    world.crosstownGroundScope=()=>{
      const pin=map.pin(),ownerArea=area;
      const resident=!!(ownerArea&&localKey&&sameRevision(rev,pin));
      if(crosstownScopeArea!==ownerArea){crosstownScopeArea=ownerArea;crosstownScopeToken=Object.freeze({})}
      return {pin,area:resident?crosstownScopeToken:null,covers(left,top,right,bottom){
        if(!resident||ownerArea!==area||!sameRevision(pin,map.pin())||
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
  function ready(x,y) {
    return sameRevision(rev,map.pin())&&localKey===desired(x,y).name&&!!area;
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
    const retained=sameRevision(rev,pin)?new Map(active.map(d=>[d.district,d])):null;
    const reader=map.view();
    const job=Promise.all(target.ids.map(id=>{
      const held=retained?.get(id);
      if(!held)return map.district(id,pin);
      // Count an exact existing retained-object hit as current use. Older
      // readers may omit this optional touch; never refetch or reinsert.
      if(reader?.pin&&sameRevision(reader.pin,pin))reader.touch?.(id,held);
      return held;
    })).then(loaded=>{
      if(generation!==ticket||!sameRevision(pin,map.pin()))return false;
      active=loaded;rev=pin;localKey=target.name;
      reset();lastError=null;
      return true;
    }).catch(err=>{
      if(generation!==ticket||!sameRevision(pin,map.pin()))return false;
      lastError=err;throw err
    }).finally(()=>{if(generation===ticket)requested=null});
    requested={name:target.name,job,pin};
    return job;
  }
  map.subscribe('scene',event=>{
    generation++;requested=null;
    const view=map.view();
    if(directory!==view.manifest.directory.digest||preflight&&historicFacadesEnabled(rev)!==historicFacadesEnabled(event.current)){
      directory=view.manifest.directory.digest;projection.invalidate();
      ground?.invalidate(); // collision + road caches may contain old facade projection
    }
    const affected=new Set(event.districts.map(d=>d.district));
    if(!active.some(r=>affected.has(r.district))){
      rev=event.current;
      return;
    }
    // Only replace the resident district references which actually changed.
    // A missing payload holds the frame until ensure() can reacquire it.
    const loaded=active.map(r=>affected.has(r.district)?view.cached(r.district):r);
    if(loaded.some(r=>!r)){localKey='';return}
    rev=event.current;active=loaded;
    area=combineRebuildDistricts(active);ground=streetGround(area,native);
    for(const tile of tiles.values()){
      const near=p=>overlaps(p.bounds,tile.rebuild.bounds,metre*9);
      if(event.districts.some(d=>near(d)&&d.parts.some(near)))remove(tile);
    }
  });
  return Object.freeze({
    install,at,ready,ensure,pin:()=>rev,busy:()=>!!requested,error:()=>lastError,
    districtIds:()=>active.map(a=>a.district),ground:()=>ground,area:()=>area,
    project:projection.project,retired:projection.retired,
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
