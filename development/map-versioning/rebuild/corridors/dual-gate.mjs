// Preserve both street wells of an overlapping branch as secondary
// entrances of a working railway. Do not invent additional station calls.
// The existing operating track, timetable and the primary wells stay fixed.
import assert from 'node:assert/strict';
import {compileMetroLine} from '../../../../site/city2d-rebuild-metro.js';
import {routeMetres} from '../../../../site/city2d-map-contract.js';
import {rules} from '../through-plan.mjs';
import {dist,precision} from '../station-scan.mjs';
import {hash} from '../artifact.mjs';
import {deepSurvey} from './dual-cover.mjs';
import {adapt,inspect,preserveGalleries,verifyGates} from './chain-district.mjs';

export function pairShape(area,screen,source,option){
  if(option.mode!=='metro'||option.lines.length!==1)return {reason:'not-direct'};
  const target=area.lines.get(option.lines[0]);
  assert(target&&target.district===source.district&&target.id!==source.id&&source.stations.length===2);
  if(target.stations.length!==2)return {reason:'through-target'};
  if(screen.index.get(target.id).protect.length)return {reason:'protected-target'};
  assert(screen.index.get(source.id).protect.length===0);
  const given=[option.entry,option.exit];
  const order=given.map(id=>target.stations.findIndex(s=>s.id===id));
  assert(order[0]>=0&&order[1]>=0&&order[0]!==order[1]);
  const wells=target.stations.map((s,i)=>source.stations[order.indexOf(i)]);
  const gaps=wells.map((s,i)=>dist(s.shaft,target.stations[i].shaft));
  if(gaps.some(d=>d<8||d>rules.concourseM))return {reason:'well-distance',gaps:gaps.map(precision)};
  const stations=target.stations.map((s,i)=>{
    assert(!s.exits?.length&&!s.hub&&!s.transfers?.length);
    const {id,name,district,plotId,point,shaft,rect,facing}=wells[i];
    const {platform,depthM}=s;
    const gate={id,name,district,plotId,point,shaft,rect,facing,platform,depthM,
      access:[point,shaft,s.shaft,platform],galleryDepthM:12};
    return {...s,exits:[gate]};
  });
  const stops=stations.map(s=>[s.id,s.exits[0].id]);
  const id='xlr-through-'+hash(stops).slice(0,20);
  const line={...target,id,stations};
  const a=compileMetroLine(target),b=compileMetroLine(line);
  assert.equal(a.headwayMs,b.headwayMs);assert.equal(a.vehicles.length,b.vehicles.length);
  assert.deepEqual(a.track,b.track);assert.deepEqual(a.returnTrack,b.returnTrack);
  return {members:[source,target],line,stops,gaps:gaps.map(precision)};
}

export function extendGates(area,screen,source,option,ctx,links){
  const shape=pairShape(area,screen,source,option);
  if(shape.reason)return shape;
  return sitePair(area,shape,ctx,links);
}

export function sitePair(area,shape,ctx,links){
  const {members,line,stops,gaps}=shape;
  const retained=[...area.lines.values()].filter(l=>!members.includes(l));
  const lines=retained.map(l=>({...l,stations:l.stations.map(({transfers,...s})=>s)})).concat(line);
  const deep=[];
  for(const station of line.stations){
    const part={id:line.id,stations:[station]};
    if(preserveGalleries(area.view,lines,links,part))continue;
    const gate=station.exits[0],prior=members.flatMap(l=>l.stations).find(s=>s.id===gate.id);
    const cover=deepSurvey(area.shard,lines,links,gate,station,prior,ctx);
    if(!cover)return {reason:'gallery-conflict'};
    deep.push(cover);
    gate.galleryDepthM=cover.viaM;
  }
  compileMetroLine(line);
  const proposal=adapt(area,members,line,lines);
  const geometry=inspect(area,proposal,ctx,links,members,line);
  if(geometry.reason)return geometry;
  const mapping=verifyGates(area,members,line,proposal);
  const metres=line.stations.map(s=>precision(routeMetres(s.exits[0].access.slice(1,-1))));
  return {trial:proposal,line,members,details:{line:line.id,members:members.map(l=>l.id),stops,
    retained:shape.rebuilt?null:members[1].id,gaps,metres,deep,geometry,mapping}};
}
