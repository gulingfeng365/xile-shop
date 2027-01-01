// Safety review for the airport deck, its two public transfer lifts and
// their streets. No candidate parcel or original room is edited here.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {blockKey,metre as m,pixelsPerKm,streetRow,streetTop} from '../../../../site/city2d-grid.js';
import {railAxes} from '../../../../site/city2d-hubs.js';
import {routes} from '../../../../site/city2d-nation-data.js';
import {onRoad,pedestrianRoadPlace} from '../../../../site/city2d-streets.js';
import {blocker} from '../../../../site/city2d-geometry.js';
import {originalTerminalGate} from '../../../../site/city2d-rebuild-transit-station.js';
import {clip} from '../../../../site/city2d-rebuild-physics.js';
import {contains,overlaps} from '../../../../site/city2d-rebuild-block.js';
import {railYardGeometry} from '../../../../site/city2d-rebuild-yard.js';
import {airGap} from '../../../../site/city2d-rebuild-air-geometry.js';
import {airportLiftRect,airfieldPoint,liftRadius,runway} from '../../../../site/city2d-rebuild-air-airfield.js';
import {clearNativeJunction} from '../station-roads-land.mjs';
import {originalRegionalOpening} from '../transit-sources.mjs';
import {inside} from '../rail-yard-site.mjs';

const world=name=>JSON.parse(readFileSync(new URL('../../../../design/world/'+name,import.meta.url)));
const km=([x,y])=>[x*pixelsPerKm,y*pixelsPerKm];
const metres=p=>[p.x,p.y];
const swept=(rect,path,margin)=>path.some((b,i)=>i>0&&clip(rect,path[i-1],b,margin));

// siteConstraints normally excludes the air reserve itself. Here the
// reserve is the only eligible location, so check its other rights of way
// expressly, including the full original city and interlined bus envelopes.
export function protectedLand(){
  const water=world('hydrology.json'),links=world('transport-network.json');
  const lines=[],lakes=water.lakes.map(([,x,y,w,h])=>[x,y,w,h].map(n=>n*pixelsPerKm));
  for(const {path} of water.rivers)lines.push([path.map(km),10*m]);
  for(const [tier,,path] of routes)lines.push([path.map(km),(10.5+3*tier)*m]);
  for(const {mode,path} of links.routes)if(mode.endsWith('铁路'))lines.push([path.map(km),10*m]);
  const rail=railAxes.map(axis=>{
    const out=[metres(axis.at(0))];
    for(let d=10*m;d<axis.length+10*m;d+=10*m)out.push(metres(axis.at(Math.min(d,axis.length))));
    return out;
  });
  const bus=originalRegionalOpening().flatMap(g=>(g.runs??[g]).map(({bounds:b})=>
    [b.west,b.north,b.east-b.west,b.south-b.north]));
  function land([x,y,w,h]){
    const rect=[x,y,w,h];
    return !lakes.some(([cx,cy,rx,ry])=>{
      const dx=Math.max(0,x-cx,cx-x-w),dy=Math.max(0,y-cy,cy-y-h);
      return (dx/rx)**2+(dy/ry)**2<=1;
    })&&!lines.some(([path,r])=>swept(rect,path,r))&&
      !bus.some(b=>overlaps(rect,b,8*m))&&!rail.some(path=>swept(rect,path,10*m));
  }
  return {land,busRegions:bus.length};
}

// A lift is a continuous volume from street to platform. Check existing
// deep works at every level, including yards away from passenger stations.
export function underground(shard){
  const {lines,yards}=shard.metro,byId=new Map(lines.map(l=>[l.id,l]));
  const works=yards.map(y=>railYardGeometry(y,byId));
  const polygons=works.flatMap(q=>q.polygons);
  const tracks=lines.flatMap(l=>l.returnTrack?[l.track,l.returnTrack]:[l.track]);
  const stations=lines.flatMap(l=>l.stations.flatMap(s=>[s,...s.exits??[]]));
  const paths=(shard.passages??[]).map(p=>p.path);
  const tested=new Set();
  for(const s of stations){
    // Metered underground access only. An existing surface walk on the
    // public terminal floor is tested separately against its actual room.
    if(s.shaft&&s.platform)paths.push([s.shaft,s.platform]);
    for(const t of s.transfers??[])paths.push([s.shaft,t.shaft]);
    for(const e of s.exits??[])paths.push([s.shaft,e.shaft]);
  }
  function clear(p){
    const rect=airportLiftRect(p);
    if(tracks.some(path=>swept(rect,path,2.2*m)))return false;
    if(paths.some(path=>swept(rect,path,1.6*m)))return false;
    if(stations.some(s=>s.shaft&&airGap(s.shaft,p)<4))return false;
    if(polygons.some(poly=>inside(poly,p)||swept(rect,[...poly,poly[0]],.8*m)))return false;
    return true;
  }
  // Direct village and service paths must also be left intact. Each
  // street walk, including any retained-street detour, is bounded by the
  // accepted 800 m. Either endpoint farther than that cannot be reached.
  function walkClear(view,ground,point){
    const walks=shard.metro.regional.filter(q=>!q.line).map(r=>[r.sourceDoor,r.targetDoor]);
    const rect=airportLiftRect(point);
    for(const [a,b] of [...walks,...shard.shopping?.walks??[]]){
      const from=view.locate(a)?.point,to=view.locate(b)?.point;
      assert.ok(from&&to,'regional walk has no door');
      if(airGap(point,from)+airGap(point,to)>804)continue;
      for(const [start,end] of [[from,to],[to,from]]){
        const path=ground.walk(start,end);
        if(!path||swept(rect,path.points,8))return false;
        tested.add(a+'|'+b);
      }
    }
    return true;
  }
  return {clear,walkClear,reviewed:()=>tested.size};
}

export function terminalLift(station,underground){
  const gate=originalTerminalGate(station,'航空');
  assert.deepEqual(gate.access.at(-1),[station.point[0],station.point[1]-279]);
  for(const u of [74,-84,-90,-74,64,-64])for(const v of [237,238,239,236,106,116,92]){
    const p=[station.point[0]+u,station.point[1]-v];
    if(!contains(station.rect,...p,liftRadius+2)||!underground.clear(p))continue;
    const local=[420+u,499-v];
    let ok=true;
    for(let x=420;x!==local[0];x+=Math.sign(u))
      if(blocker(station.room,x,local[1],null,true))ok=false;
    // Existing gates and the full new 2.42 m square must stay unobstructed.
    for(let x=-liftRadius;x<=liftRadius&&ok;x++)for(let y=-liftRadius;y<=liftRadius;y++)
      if(blocker(station.room,local[0]+x,local[1]+y,null,true))ok=false;
    if(ok)return p;
  }
  return null;
}

// A few forest rows retain the narrow two-lane native template. Its
// unobstructed roadway remains underneath the deck and cannot receive a lift.
function untouchedForest(t){
  if(!t?.key||t.rebuild||t.terminal||t.lake||t.water||t.harbor||t.portBasin||t.roadWorks||
    t.network||t.avenue||t.closed||t.depot||t.center||t.place||t.busCourt||t.roadTier!=null||
    t.fourLane||t.lots?.length!==4||Object.keys(t.stops??{}).length!==1)return false;
  const stop=t.stops['stop'+t.key];
  return stop?.[2]==='公路休息点'&&stop[3]==='呼叫接驳'&&t.lots.every(l=>
    l.terrain==='forest'&&Number.isSafeInteger(l.id)&&l.plotId==='road-'+l.id&&
    !(l.site||l.firm!=null||l.terminal||l.branch!=null||l.schoolIndex!=null||l.officeCode||
      l.sector!=null||l.closed||l.rebuilt||l.use||l.name||l.owner!=null||l.lease!=null||l.title!=null));
}
export function deckLand(area,rect){
  const {view,ground,district,land}=area;
  if(!district.contains(rect)||view.around(rect).length||!land(rect))return null;
  const [x,y,w,h]=rect,tiles=[];
  for(let j=streetRow(y);j<=streetRow(y+h);j++)
    for(let i=Math.floor(x/840);i<=Math.floor((x+w)/840);i++){
      const info=ground.lookup(i,j);
      // The southern edge may cantilever over a partial tile adjacent
      // to, but strictly outside, an existing measured street block.
      // Such a tile receives neither piers nor a lift.
      if(info.changed){
        const [u,v,a,b]=info.bounds;
        const depth=Math.min(y+h,v+b)-Math.max(y,v);
        if(depth>10*m||!info.blocks.length||info.blocks.some(q=>overlaps(q.envelope,rect,6*m)))return null;
        continue;
      }
      const t=info.tile;
      if(!clearNativeJunction(t)&&!untouchedForest(t))return null;
      if(!t.boxes.length||!t.lots.every(l=>['farmland','forest'].includes(l.terrain)))return null;
      tiles.push(t);
    }
  return tiles;
}

function clearShaft(tile,p){
  const [x,y]=p,u=x-tile.x,v=y-tile.y;
  const bounds=[tile.x,tile.y,840,560+tile.dy],rect=airportLiftRect(p);
  if(!contains(bounds,x,y,liftRadius+8)||Math.abs(u-420)<=176+liftRadius+8||
      Math.abs(v-280-tile.dy)<=176+liftRadius+8)return false;
  const local=[u-liftRadius,v-liftRadius,liftRadius*2,liftRadius*2];
  if(tile.boxes.some(b=>overlaps(local,b,2))||
      tile.streetLights?.some(l=>overlaps(local,l.base,9))||
      Object.values(tile.stops).some(t=>overlaps(rect,t[4],24)))return false;
  return [-1,0,1].every(s=>[-1,0,1].every(q=>{
    const a=x+s*(liftRadius+8),b=y+q*(liftRadius+8);
    return !onRoad(tile,a,b)&&!pedestrianRoadPlace(tile,a,b);
  }));
}

export function fieldLift(area,frame,count){
  const {ground,underground:under,view}=area;
  // Alternate the sides of the central corridor to suit the original
  // lattice. The public hall turns around the lift and clears every gate.
  const gateX=Array.from({length:count},(_,k)=>(k-(count-1)/2)*runway.pitchM-54/m);
  const heights=[55,56,54,57,57.5,57.75,53,52,51,50,49.75,49.5];
  for(let v=49.5*m;v<=57.75*m;v++)heights.push(v/m);
  for(const y of heights)for(let x=0;x<=45;x+=.5)for(const d of [1,-1]){
    if(gateX.some(g=>Math.abs(g-d*x)<4))continue;
    const p=airfieldPoint(frame,x*d,y),i=Math.floor(p[0]/840),j=streetRow(p[1]);
    const {tile,changed}=ground.lookup(i,j);
    if(!tile?.fourLane||changed||!clearShaft(tile,p)||!under.clear(p)||!under.walkClear(view,ground,p))continue;
    assert.equal(tile.key,blockKey(i,j));assert.equal(tile.y,streetTop(j));
    return {p,i,j,key:tile.key};
  }
  return null;
}

// Columns occupy only existing solid tree bases. A column is wholly
// contained inside the old 22 × 16 unit footprint, away from
// both road axes, original stops, entrances and the new transfer lift.
export function supportPlan(tiles,deck,dock){
  const piers=[];
  for(const tile of tiles){
    const [cx,cy]=[tile.x+420,tile.y+280+tile.dy];
    const apt=[];
    for(const [x,y,w,h] of tile.boxes){
      if(w!==22||h!==16)continue;
      const p=[tile.x+x+w/2,tile.y+y+h/2];
      if(!contains(deck,...p,8)||clip(airportLiftRect(dock),p,p,13))continue;
      if(Object.values(tile.stops).some(t=>clip(t[4],p,p,12)))continue;
      if(Math.abs(p[0]-cx)<185||Math.abs(p[1]-cy)<185||
        onRoad(tile,...p)||pedestrianRoadPlace(tile,...p))continue;
      apt.push(p);
    }
    for(let k=0;k<4;k++){
      const u=tile.x+(k%2?690:150),v=tile.y+(k>=2?630:136);
      const dist=([x,y])=>(x-u)**2+(y-v)**2;
      const point=apt.filter(p=>piers.every(q=>airGap(p,q)>6)).sort((a,b)=>dist(a)-dist(b))[0];
      if(point)piers.push(point);
    }
  }
  const [x,y,w,h]=deck;
  // Sample an upper bound by adding the half diagonal of a 5 m cell to
  // the nearest support. This includes the unsupported outside corners.
  let max=0;
  for(let u=0;u<w;u+=5*m)for(let v=0;v<h;v+=5*m){
    const p=[x+u+Math.min(w-u,5*m)/2,y+v+Math.min(h-v,5*m)/2];
    let d=Infinity;
    for(const q of piers)if(Math.abs(q[0]-p[0])<d*m)d=Math.min(d,airGap(p,q));
    max=Math.max(max,d);
  }
  return {count:piers.length,radiusM:Math.ceil(max+Math.SQRT2*2.5)};
}
