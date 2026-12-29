// Potential *new* bus only. Preserve all current owner envelopes, the
// original dispatcher and signed lane/berth checks. Never publish a route,
// claim a vehicle is available or modify the public signs registry.
import assert from 'node:assert/strict';
import {streetRow,streetTop,streetInset,metre} from '../../../../site/city2d-grid.js';
import {seats} from '../../../../site/city2d-nation-data.js';
import {streetY,walkLine} from '../../../../site/city2d-rebuild-block.js';
import {clip} from '../../../../site/city2d-rebuild-physics.js';
import {dist} from '../station-scan.mjs';

// A future bus uses the actual rebuilt road tile, as displayed in the
// national game. Existing operators must still be checked in their own
// original projection. This wrapper never writes into the shared world.
export async function feederWorld(runtime,point){
  const id=runtime.view.districtAt(...point);
  assert(id);
  const area=await runtime.view.district(id,runtime.pin),ground=await runtime.groundAt(point);
  const gates=new Map(),tiles=new Map();
  for(const line of area.metro.lines)for(const station of line.stations)
    for(const entry of [station,...station.exits??[]])gates.set(entry.id,{line,station,entry});
  for(const passage of area.passages??[])for(const entry of passage.ends)gates.set(entry.id,{passage,entry});
  const local={around:area.around,metro:{gates}};
  const original=Object.assign(Object.create(runtime.original),{
    at(x,y){
      const i=column(x),j=streetRow(y),key=i+','+j;
      if(tiles.has(key))return tiles.get(key);
      if(!ground.lookup(i,j).changed)return runtime.original.at(x,y);
      if(tiles.size>=1024)tiles.delete(tiles.keys().next().value);
      const tile=runtime.measuredTile(ground,local,i,j);
      tiles.set(key,tile);
      return tile;
    }
  });
  return {...runtime,original};
}

const east=[1,0],west=[-1,0],north=[0,-1],south=[0,1];
const column=x=>Math.floor(x/840);
const compare=(a,b)=>a.distance-b.distance||a.stop.i-b.stop.i||a.stop.j-b.stop.j;
const offset=d=>d===-1?west:east;
export const limits=Object.freeze({radiusM:80,turnoutM:100,stopLimit:4,tries:6});
export function separated(a,b){
  return Math.max(0,b.west-a.east,a.west-b.east,b.north-a.south,a.north-b.south)>=limits.turnoutM*metre;
}

// Opposite curbs make a continuous, simple rectangular circuit. The
// closest side street beyond both berths is used to turn the vehicle.
// The turn model itself rejects any missing lane or insufficient tangent.
export function ring(a,b){
  if(a.j===b.j||a.heading!==-b.heading)return null;
  const low=Math.min(a.i,b.i)-1,high=Math.max(a.i,b.i)+1;
  const bounds={west:low*840,east:(high+1)*840,north:streetTop(Math.min(a.j,b.j)),
    south:streetTop(Math.max(a.j,b.j)+1)};
  const leg=(p,q)=>{
    const x=p.heading===1?high:low,v=p.j<q.j?south:north;
    return [[x,p.j,offset(p.heading),v],[x,q.j,v,offset(q.heading)]];
  };
  return {bounds,turns:[leg(a,b),leg(b,a)]};
}

// Only the verified curb is a walking target. Reject every proposed
// approach through a parking allocation, even an unoccupied one.
export async function curbs(runtime,row,gate,heading){
  const city=seats.findIndex(c=>c.id===row.city);assert(city>=0);
  const [x,y]=gate.point,ix=column(x),iy=streetRow(y),r=limits.radiusM*metre;
  const list=[];
  for(let i=ix-3;i<=ix+3;i++)for(let j=iy-3;j<=iy+3;j++)for(const u of [210,630,150,690,100,740,276,564]){
    const point=[i*840+u,streetY(j)+heading*96];
    if(Math.hypot(point[0]-x,point[1]-y)>r)continue;
    const stop={city,name:gate.name+'拟设接驳点',i,j,heading,surveyedFoot:[u,streetInset(j)+280+heading*96]};
    list.push({point,stop,distance:dist(point,gate.point)});
  }
  const result=[],tiles=new Set();
  for(const q of list.sort(compare)){
    const {point,stop}=q,{i,j}=stop,key=i+','+j;
    if(tiles.has(key)||runtime.view.districtAt(...point)!==row.district)continue;
    const berth=runtime.surveyBusBerth(runtime.original,stop);
    if(!berth||berth.footX!==point[0]||berth.footY!==point[1])continue;
    const g=await runtime.groundAt(point);
    const walk=[point[0],streetY(j)+heading*walkLine];
    if(!g?.clear(point,walk,9)||!g.clear(point,[berth.doorX,berth.doorY],9))continue;
    const blocks=g.lookup(i,j).blocks;
    if(blocks.some(b=>b.lots.some(l=>l.bays.some(rect=>clip(rect,point,walk,9)))))continue;
    result.push(q);tiles.add(key);
    if(result.length>=limits.stopLimit)break;
  }
  return result;
}

export async function rings(runtime,demand){
  const {row,entry,exit}=demand,candidates=[];
  for(const d of [-1,1]){
    const first=await curbs(runtime,row,entry,d),last=await curbs(runtime,row,exit,-d);
    for(const a of first)for(const b of last){
      const shape=ring(a.stop,b.stop);
      if(!shape||!runtime.reserved.every(q=>separated(q.bounds,shape.bounds)))continue;
      const {west,east,north,south}=shape.bounds;
      const length=(east-west-840+south-north-720)/metre;
      const spec={...shape,stops:[a.stop,b.stop],key:'offline-'+row.line,
        mode:'公交',name:row.name+'接驳工程比选',color:'#356c70',surveyedEnvelope:true};
      const walk=a.distance+b.distance;
      candidates.push({spec,walk,priority:walk/1.4+length/7.5});
    }
  }
  return candidates.sort((a,b)=>a.priority-b.priority);
}

export async function circuit(runtime,spec,district){
  assert(spec.key.startsWith('offline-')&&spec.surveyedEnvelope);
  const batch={primary:runtime.reserved,pending:[spec]};
  const trial=runtime.regionalSeparatedRelease(batch,new Map(runtime.stops));
  if(!trial.primary.includes(spec))return {reason:'reservation'};
  const {group,dispatcher,routes,unavailable}=await runtime.surveyRegionalGroup(spec,runtime);
  if(!group)return {reason:unavailable??'unmeasured'};
  assert.equal(group.calls.length,2);assert.equal(routes.length,1);
  for(const leg of routes[0].legs)for(const p of leg.poses)
    if(runtime.view.districtAt(p.x,p.y)!==district)return {reason:'cross-boundary'};
  runtime.auditBusMotion(group,dispatcher,runtime.original);
  const legs=group.stations.map(s=>{
    const choices=runtime.bus.busOptions(group,s.siteId);
    assert.equal(choices.length,1);
    return runtime.bus.busLeg(group,choices[0]);
  });
  return {legs,group};
}
