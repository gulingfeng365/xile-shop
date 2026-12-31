// Original terminal buildings remain on the existing transport alignment.
// A second, measured city lounge gets a public walking link, and a physical
// shuttle when the entire walk, including both interiors, exceeds 800 m.
import {isDeepStrictEqual as same} from 'node:util';
import {region,simulate} from '../../../site/city2d-region.js';
import {expand} from '../../../site/city2d-roam.js';
import {blockKey,streetRow} from '../../../site/city2d-grid.js';
import {routeMetres} from '../../../site/city2d-map-contract.js';
import {blocker} from '../../../site/city2d-geometry.js';
import {findFootPath} from '../../../site/city2d-journey-guide.js';
import {fromFloor,contains} from '../../../site/city2d-rebuild-block.js';
import {floorClear,clip} from '../../../site/city2d-rebuild-physics.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {measuredTile} from '../../../site/city2d-rebuild-world.js';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {originalTerminal,originalTerminalGate,terminalHall} from '../../../site/city2d-rebuild-transit-station.js';

const limitM=800;
const terminalKey=t=>'xlt-'+t.id.slice(6);
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const sources=shard=>shard.legacy.filter(r=>r[3]?.terminalMode).map(r=>r[0]).sort();
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const swept=(path,clear)=>path.every((p,i)=>!i||clear(path[i-1],p)&&clear(p,path[i-1]));
let world;
function native(){
  return world??=expand(region(simulate(0)),0,()=>{});
}

// Keep every bend, including the two short snaps between the door and the
// routing grid. Collapsing a run is allowed only after a fresh swept test.
function compact(points,clear){
  const out=[];
  for(const p of points){
    const a=out.at(-2),b=out.at(-1);
    if(b&&gap(b,p)===0)continue;
    if(a&&(a[0]===b[0]&&a[0]===p[0]||a[1]===b[1]&&a[1]===p[1])&&clear(a,p)&&clear(p,a))out.pop();
    out.push(p);
  }
  return out;
}

// The original kerb does not follow the new 2 m pavement offset. Join a
// surveyed native door to real, connected corners in the surrounding cells.
// A corner can fall inside an old building, sign, lake or closed road arm.
function approach(ground,t,validate){
  const {point:p}=t,candidates=[];
  for(let i=t.i-1;i<=t.i+1;i++)for(let j=t.j-1;j<=t.j+1;j++)
    for(const x of [-1,1])for(const y of [-1,1]){
      const corner=[i,j,x,y],q=ground.footCorner(...corner);
      if(q&&gap(p,q)<=1100)candidates.push({corner,q,d:gap(p,q)});
    }
  candidates.sort((a,b)=>a.d-b.d);
  const {clear}=ground,anchors=[];
  for(const {corner,q} of candidates){
    let path=[[p,q],[p,[p[0],q[1]],q],[p,[q[0],p[1]],q]].find(v=>swept(v,clear)&&validate(v));
    if(!path){
      const steps=findFootPath(p,q,{width:native().w,cell:8,maxNodes:16000,
        passable:(x,y)=>clear([x,y]),edgePassable:(x,y,u,v)=>clear([x,y],[u,v])});
      if(!steps?.length)continue;
      path=compact([p,...steps,q],clear);
      if(!swept(path,clear)||!validate(path))continue;
    }
    anchors.push({corner,path});
    if(anchors.length===6)break;
  }
  check(anchors.length,'no protected pavement at '+t.name);
  return anchors;
}

// The graph already sweeps native terrain and original zebras. Independently
// check that no new forecourt connector crosses an unmarked measured lane or
// clips a parking stall, even on a mixed native/measured tile boundary.
function surveyedSurface(view,ground){
  const cache=new Map(),gates=new Map();
  for(const l of view.metro?.lines??[])for(const s of l.stations)
    for(const e of [s,...s.exits??[]])gates.set(e.id,e);
  const area={...view,metro:{...view.metro,gates}};
  function roads(x,y){
    const i=Math.floor(x/840),j=streetRow(y),key=blockKey(i,j);
    if(!cache.has(key))cache.set(key,measuredTile(ground,area,i,j)?.rebuild??null);
    return cache.get(key);
  }
  function segment(a,b){
    const box=[Math.min(a[0],b[0])-8,Math.min(a[1],b[1])-8,Math.abs(a[0]-b[0])+16,Math.abs(a[1]-b[1])+16];
    for(const block of view.around(box))if(block.lots.some(l=>l.bays.some(r=>clip(r,a,b,8))))return false;
    const n=Math.max(1,Math.ceil(gap(a,b)/4));
    for(let k=0;k<=n;k++){
      const x=a[0]+(b[0]-a[0])*k/n,y=a[1]+(b[1]-a[1])*k/n;
      if(roads(x,y)?.place(x,y)==='road')return false;
    }
    return true;
  }
  return points=>points.every((q,i)=>!i||segment(points[i-1],q));
}

function liftRect(a,b){
  return [Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1])];
}

// Both shafts are inside their own building. The west side of the original
// lobby leaves the ticket passage free. The second lift is the measured hall's
// existing elevator, accessible alongside its stair. No bay is reassigned.
function lifts(t,lot){
  const hall=terminalHall(lot);
  check(hall&&t.id===lot.id&&t.district===lot.district,'unmatched station and lounge');
  const id=terminalKey(t),[x,y]=t.point;
  const old={id:id+'-station',name:t.name,district:t.district,plotId:t.id,point:t.point,
    rect:[x-84,y-114,48,48],shaft:[x-60,y-90],facing:'S'};
  const [u,v,w,h]=old.rect;
  check(contains(t.rect,u,v)&&contains(t.rect,u+w,v+h),'old shaft leaves station');
  for(let i=0;i<=60;i++)check(!blocker(t.room,420-i,409,null,true),'blocked original lift');
  const floor=serviceFloor(lot.spec,1),lift=floor.fixtures.find(r=>r.kind==='lift');
  check(lift,'city hall lacks a lift');
  const [a,b,c,d]=lift.rect,centre=[a+c/2,b+d/2];
  const local=[floor.entry,floor.corridor,[centre[0],floor.corridor[1]],[centre[0],b+d+12]];
  check(swept(local,(p,q)=>floorClear(lot.spec,floor,p,q)),'blocked city lift access');
  // Only the final step through the opening is allowed inside the cabin.
  const opened={...floor,fixtures:floor.fixtures.filter(f=>f!==lift)};
  check(floorClear(lot.spec,opened,local.at(-1),centre),'blocked city lift door');
  const measured={id:id+'-hall',name:hall.name,district:t.district,plotId:t.id,point:lot.point,
    rect:liftRect(fromFloor(lot,[a,b]),fromFloor(lot,[a+c,b+d])),
    shaft:fromFloor(lot,centre),facing:lot.facing};
  const paths=[[old.point,[x,y-30],[x,y-90],old.shaft],
    [measured.point,lot.threshold,...local.map(q=>fromFloor(lot,q)),measured.shaft]];
  return {sites:[old,measured],paths};
}

export function terminalLifts(record,lot){return lifts(record,lot).sites}

export function terminalLine(record,lot,metroLine){
  const {sites,paths}=lifts(record,lot);
  const line=metroLine(terminalKey(record),record.name+'接驳线',record.district,sites);
  for(const [i,s] of line.stations.entries())s.access=[...paths[i],s.platform];
  return line;
}

function distances(view,ground,t,validate){
  const lot=view.locate(t.id),hall=terminalHall(lot),gate=originalTerminalGate(t,t.mode);
  check(hall&&gate&&hall.district===t.district&&(lot.source.city==null||lot.source.city===t.city),'unmatched terminal '+t.id);
  const indoorM=routeMetres(gate.access)+routeMetres(hall.access);
  const legs=[[t.point,hall.point],[hall.point,t.point]].map(([a,b])=>{
    const walk=ground.walk(a,b,{limit:24000});
    check(walk&&same(walk.points[0],a)&&same(walk.points.at(-1),b)&&validate(walk.points)&&
      swept(walk.points,ground.clear)&&walk.distanceM===routeMetres(walk.points),'unverified station walk '+t.name);
    return walk.distanceM;
  });
  const walkM=Math.max(...legs)+indoorM;
  return {indoorM,outdoorM:legs[0],returnM:legs[1],walkM,...(walkM>limitM?{line:terminalKey(t)}:{})};
}

function survey(shard){
  const view=openDistrict(shard),base=streetGround({...view,metro:{...view.metro,terminals:[]}},native());
  const validate=surveyedSurface(view,base);
  const terminals=sources(shard).map(id=>{
    const t=originalTerminal(native(),id);
    check(t&&t.district===shard.district&&!base.lookup(t.i,t.j).changed,'lost original gate '+id);
    return {...t,anchors:approach(base,t,validate)};
  });
  const ground=streetGround({...view,metro:{...view.metro,terminals}},native());
  return terminals.map(t=>({...t,...distances(view,ground,t,validate)}));
}

function totals(rows,lines){
  return {lines:lines.length,lifts:2*lines.length,doors:rows.length,metroDoors:lines.length,
    walkDoors:rows.length-lines.length,
    trackM:lines.reduce((s,l)=>s+routeMetres(l.track)+routeMetres(l.returnTrack),0)};
}

export function planTerminals({shard,summary},metroLine){
  if(!sources(shard).length)return;
  const m=shard.metro??={lines:[],links:[],access:[]};
  check(!m.terminals&&!m.lines.some(l=>l.id.startsWith('xlt-')),'duplicate terminal reservation');
  const rows=m.terminals=survey(shard),view=openDistrict(shard);
  const lines=rows.filter(t=>t.line).map(t=>terminalLine(t,view.locate(t.id),metroLine));
  m.lines.push(...lines);
  const t=totals(rows,lines),s=summary.streets;
  s.metroLines=(s.metroLines??0)+t.lines;
  s.stationLifts=(s.stationLifts??0)+t.lifts;
  s.railLengthM=(s.railLengthM??0)+t.trackM;
  s.feederLinks=m.links.length;
  s.metroDoors??=0;s.walkDoors??=0;
  s.terminalDoors=t.doors;s.terminalMetroDoors=t.metroDoors;s.terminalWalkDoors=t.walkDoors;
  return t;
}

export function auditTerminals(shard,metroLine){
  const m=shard.metro,lines=m?.lines.filter(l=>l.id.startsWith('xlt-'))??[];
  if(!sources(shard).length){
    check(!m?.terminals&&!lines.length,'terminal without source');
    return totals([],[]);
  }
  const rows=survey(shard),view=openDistrict(shard);
  check(same(rows,m?.terminals),'terminal access differs from original survey '+shard.district);
  const rebuilt=rows.filter(t=>t.line).map(t=>terminalLine(t,view.locate(t.id),metroLine));
  check(same(lines,rebuilt),'station, platform or shuttle alignment mismatch '+shard.district);
  return totals(rows,lines);
}
