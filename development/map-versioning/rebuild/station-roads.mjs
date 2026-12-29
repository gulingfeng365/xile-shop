// Offline, read-only comparison of a common shop with a short rail trip.
// A station entrance is not a shop and contributes no walking shortcut.
// No line, entrance, land record, shop or dwelling is removed here.
import {isDeepStrictEqual as same} from 'node:util';
import {metre,national,streetRow} from '../../../site/city2d-grid.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {walkLine,lane,streetX,streetY} from '../../../site/city2d-rebuild-block.js';
import {isRetailStore} from '../../../site/city2d-rebuild-services.js';
import {routeMetres} from '../../../site/city2d-map-contract.js';
import {hydrography,verifyWalkLimit} from './settlement-audit.mjs';
import {walkBounds,distinctPlatforms} from './station-roads-groups.mjs';
import {roadSurvey,roadAddition,sweptTurns,withStationRoads} from './station-roads-land.mjs';
import {roadSearch} from './station-roads-search.mjs';

export {stationRoadUnion,withStationRoads} from './station-roads-land.mjs';
const limit=800;
let water;
function prepare(input){
  const {shard,homes,shop,shops=[],boundary,constraints,original,maxRoads=6}=input;
  if(!national||metre!==24||!shard||!boundary||!constraints?.clear||!original?.at||
    !Number.isInteger(maxRoads)||maxRoads<0||maxRoads>12||!homes?.length||
    !Array.isArray(homes)||!Array.isArray(shops)||new Set(homes.map(h=>h?.id)).size!==homes.length)return null;
  const view=openDistrict(shard);
  if(input.line){
    const id=typeof input.line==='string'?input.line:input.line.id;
    const line=shard.metro?.lines?.find(l=>l.id===id);
    if(!line?.id.startsWith('xlr-')||!distinctPlatforms(line)||!(line.lengthM>0&&line.lengthM<1000)||
      !shard.metro.regional.some(r=>r.line===id&&['local','rural'].includes(r.kind)))return null;
  }
  function actual(lot){
    const p=typeof lot?.id==='string'&&view.locate(lot.id);
    return p?.district===shard.district&&lot.district===p.district&&same(lot.point,p.point)?p:null;
  }
  const occupants=homes.map(actual);
  if(!occupants.every(h=>h?.spec.kind==='housing'))return null;
  const byId=new Map(),lower=walkBounds(occupants);
  for(const lot of [shop,...shops]){
    const p=actual(lot);
    if(p&&isRetailStore(p.spec)&&lower(p)<=limit)byId.set(p.id,p);
  }
  if(!byId.size)return null;
  water??=hydrography();
  const survey=roadSurvey({shard,view,boundary,constraints,original});
  return {view,survey,shard,homes:occupants,shops:byId,original,maxRoads};
}

function validRoad(ground,link){
  const [i,j,k]=link.edge,segment=ground.segment(i,j,k);
  if(!segment?.connector||segment.id!==link.id||segment.lengthM!==link.lengthM||
    segment.lanes.length!==2||segment.sidewalks.length!==2||!same(segment.bridge??null,link.bridge))
    return false;
  // Each lane must be clear at car width and have a through leg or turn.
  // Test both continuous pavements including their kerb-to-kerb endpoints.
  for(const l of segment.lanes)if(l.width!==lane||!ground.clear(...l.points,metre))return false;
  if(!sweptTurns(ground,link.edge))return false;
  for(const side of [-1,1]){
    const a=[streetX(i)+walkLine*(k?side:1),streetY(j)+walkLine*(k?1:side)];
    const b=[streetX(i+1-k)+walkLine*(k?side:-1),streetY(j+k)+walkLine*(k?-1:side)];
    if(!ground.clear(a,b)||!ground.clear(b,a))return false;
  }
  return true;
}

export function measureRoadWalk(ground,native,from,to,water){
  const route=ground.walk(from,to,{limit:12000});
  if(!route||route.distanceM>limit||route.distanceM!==routeMetres(route.points)||
    !same(route.points[0],from)||!same(route.points.at(-1),to))return null;
  for(let i=1;i<route.points.length;i++){
    const a=route.points[i-1],b=route.points[i];
    if(!ground.clear(a,b)||!native.clear(a,b)||!native.clear(b,a))return null;
    if(water(a,b)){
      const i=Math.floor((a[0]+b[0])/1680),j=streetRow((a[1]+b[1])/2);
      if(!ground.bridgeDeck(i,j,a,b)){
        const {tile}=ground.lookup(i,j);
        if(!tile?.avenue?.bridge&&!tile?.network?.bridge)return null;
      }
    }
  }
  return route.distanceM;
}

function inspect(ctx,shop,links){
  const addition=roadAddition(links);
  const {footways}=withStationRoads(ctx.shard,addition);
  const next={...ctx.view,footways},ground=streetGround(next);
  for(const link of links)if(!validRoad(ground,link))return {invalid:link};
  const checked=verifyWalkLimit(ground,ctx.homes,[shop],{water,radius:limit,exact:true});
  if(checked.recovered.length!==ctx.homes.length)
    return {missing:new Set([...checked.unresolved,...checked.over].map(q=>q[0]))};
  const native=streetGround(next,ctx.original),walks=[];
  for(const home of ctx.homes){
    const outM=measureRoadWalk(ground,native,home.point,shop.point,water);
    const backM=measureRoadWalk(ground,native,shop.point,home.point,water);
    if(outM===null||backM===null)return {};
    walks.push({home:home.id,outM,backM});
  }
  return {plan:{...addition,shop:shop.id,walks}};
}

function propose(ctx,shop){
  const {homes,view,survey,maxRoads}=ctx;
  const rank=h=>Math.abs(h.point[0]-shop.point[0])+Math.abs(h.point[1]-shop.point[1]);
  const order=homes.slice().sort((a,b)=>rank(b)-rank(a));
  const planner=roadSearch(view,survey);
  // A grade-incompatible junction or an obstructed pavement rules out
  // the proposed edge. Replan from the unchanged map on each retry.
  for(let tries=0;tries<8;tries++){
    const selected=new Map();
    let first=order[0];
    for(;;){
      const add=planner.find(first,shop,maxRoads-selected.size,selected);
      if(!add)return null;
      const denied=add.filter(q=>!survey.allowed(q));
      if(denied.length){for(const link of denied)planner.avoid(link);break}
      for(const link of add)selected.set(link.id,link);
      const trial=inspect(ctx,shop,[...selected.values()]);
      if(trial.plan)return trial.plan;
      if(trial.invalid){planner.avoid(trial.invalid);break}
      if(!trial.missing||trial.missing.has(first.id)||selected.size===maxRoads)return null;
      first=order.find(h=>trial.missing.has(h.id));
      if(!first)return null;
    }
  }
  return null;
}

// Try the existing destination before any alternative. Every household in
// the supplied service group must reach the SAME verified retail entrance.
export function stationRoads(input){
  const ctx=prepare(input);
  if(!ctx)return null;
  for(const shop of ctx.shops.values()){
    const result=propose(ctx,shop);
    if(result)return result;
  }
  return null;
}

// Reopen the physical inventory and recompute every measurement. Result
// annotations such as a line name or a list of source addresses do not
// grant access and cannot replace the caller's authorized catchment.
export function auditStationRoads(input,result){
  if(!Array.isArray(result?.roads)||result.line&&(input.line?.id??input.line)!==result.line)return false;
  if(result.homes&&!same(result.homes,input.homes?.map(h=>h?.id)))return false;
  const ctx=prepare(input);
  const shop=ctx?.shops.get(result.shop);
  if(!shop||result.roads.length>ctx.maxRoads)return false;
  const links=[],seen=new Set();
  for(const edge of result.roads){
    if(!Array.isArray(edge)||edge.length!==3||!edge.every(Number.isSafeInteger)||
      edge[0]<=0||edge[1]<=0||![0,1].includes(edge[2]))return false;
    const link=ctx.survey.review(...edge);
    if(!link||seen.has(link.id)||!ctx.survey.allowed(link))return false;
    links.push(link);seen.add(link.id);
  }
  const expected=inspect(ctx,shop,links).plan;
  return !!expected&&Object.keys(expected).every(k=>same(expected[k],result[k]));
}
