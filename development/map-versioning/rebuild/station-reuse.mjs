// Read-only counterfactual for *whole* local and rural shopping services.
// A closure changes service eligibility only. Even the street obstacles
// belonging to the retired service stay in the conservative walking test.
import assert from 'node:assert/strict';
import {metre,national,streetRow} from '../../../site/city2d-grid.js';
import {requirePin,routeMetres} from '../../../site/city2d-map-contract.js';
import {openDistrict,readBlock} from '../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {planItinerary} from '../../../site/city2d-rebuild-itinerary.js';
import {createRebuildMetro} from '../../../site/city2d-rebuild-metro.js';
import {isRetailStore} from '../../../site/city2d-rebuild-services.js';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';
import {hydrography,retainedWorld,surveyTiles} from './settlement-audit.mjs';
import {accessMetres,replay} from './itinerary-audit.mjs';

const limit=800;
const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])/metre;
const round=x=>Math.round(x*1000)/1000;
const sum=(rows,fn)=>rows.reduce((n,row)=>n+fn(row),0);
const mean=(rows,fn)=>sum(rows,fn)/rows.length;
const largest=(rows,fn)=>rows.reduce((value,row)=>Math.max(value,fn(row)),-Infinity);
const supported=r=>r?.kind==='local'||r?.kind==='rural';

// The terminal stops are track nodes. A nearby lift or a second door
// does not shorten the railway or create another station.
export function stationSpanM(line) {
  if(line.stations.length!==2)return Infinity;
  return length(...line.stations.map(s=>line.track[s.trackIndex]));
}

function shoppingLines(shard){
  const lines=new Map(shard.metro.lines.map(l=>[l.id,l])),result=[];
  for(const r of shard.metro.regional){
    if(!supported(r)||!r.line||!r.line.startsWith('xlr-'))continue;
    const line=lines.get(r.line);
    assert.ok(line&&line.district===shard.district,'missing regional service '+r.line);
    if(line.stations.length!==2||line.stations.some(s=>s.hub||s.exits?.length))continue;
    result.push({line,r,spanM:stationSpanM(line)});
  }
  return result;
}

function markets(shard){
  const stores=shard.specs.map(isRetailStore),out=[];
  const sale=c=>stores[c<0?shard.legacy[-c-1][1]:c];
  for(const p of shard.places)for(const r of p.blocks){
    if(!r[5].some(sale)&&!r[6].some(sale))continue;
    for(const lot of readBlock(shard,p,r).lots)if(isRetailStore(lot.spec))out.push(lot);
  }
  return out;
}

// The previous audit is a completeness cross-check, never an authorization
// for a path. It can also identify protected multi-line journeys.
function roster(shard,view,proof){
  const places=new Map(shard.places.map(p=>[p.id,p]));
  const {routes,doors}=shard.shopping;
  const slots=Map.groupBy(doors,([,slot])=>slot);
  const previous=new Map(),counts=new Map(),transfers=new Set();
  const group=(slot,place)=>slot<0?place:slot;
  function member(id,slot,place){
    assert.ok(!previous.has(id),'duplicate proof '+id);
    previous.set(id,{slot,place});
    const key=group(slot,place);
    counts.set(key,(counts.get(key)??0)+1);
  }
  if(proof)for(const r of proof){
    assert.equal(r.district,shard.district,'district mismatch in previous proof');
    for(const [id,slot] of r.rail)member(id,slot,r.place);
    for(const [id,,ids] of r.transfers){
      member(id,-1,r.place);
      for(const line of ids)transfers.add(line);
    }
  }
  return (r,line)=>{
    let homes,slot=-1;
    if(r.kind==='rural'){
      const place=places.get(r.settlement);
      assert.ok(place,'unknown rural settlement '+r.settlement);
      homes=place.blocks.flatMap(record=>readBlock(shard,place,record).lots);
    }else{
      const matches=routes.flatMap(([id],k)=>id===line.id?[k]:[]);
      assert.equal(matches.length,1,'expected a single original route '+r.line);
      slot=matches[0];
      assert.deepEqual(routes[slot],[line.id,...line.stations.map(s=>s.id),r.targetDoor]);
      homes=(slots.get(slot)??[]).map(([id])=>view.locate(id));
    }
    const seen=new Set();
    for(const h of homes){
      assert.ok(h?.spec.kind==='housing'&&!seen.has(h.id),'missing or duplicate home '+h?.id);
      seen.add(h.id);
      if(proof)assert.deepEqual(previous.get(h.id),{slot,place:h.settlementId},'previous assignment '+h.id);
    }
    assert.ok(homes.length,'no homes for '+r.line);
    if(proof)assert.equal(homes.length,counts.get(group(slot,r.settlement)),'omitted dwelling '+r.line);
    const transfer=transfers.has(line.id)||!proof&&r.kind==='rural'&&
      shard.metro.access?.some(a=>a.settlement===r.settlement&&a.mode==='metro');
    return {homes,transfer};
  };
}

// Match the browser surface, with the national hydrography veto also
// applied on districts without a newly built bridge. Cache *directed*
// routes. A successful walk in one direction never proves the other.
export function checkedGround(view,world,water,cache=true){
  const streets=streetGround({...view,neighbourCacheSize:cache?32768:0},surveyTiles(world));
  const paths=new Map(),segments=new Map();
  function valid(a,b,radius){
    if(!streets.clear(a,b,radius))return false;
    if(!water(a,b))return true;
    const i=Math.floor((a[0]+b[0])/1680),j=streetRow((a[1]+b[1])/2);
    if(streets.bridgeDeck(i,j,a,b))return true;
    const {tile}=streets.lookup(i,j);
    return !!(tile?.avenue?.bridge||tile?.network?.bridge);
  }
  function clear(a,b=a,radius=8){
    if(!cache)return valid(a,b,radius);
    const key=a.join(',')+'/'+b.join(',')+'/'+radius;
    if(!segments.has(key)){
      if(segments.size>=65536)segments.clear();
      segments.set(key,valid(a,b,radius));
    }
    return segments.get(key);
  }
  function walk(a,b,opts={}){
    if(!cache)return streets.walk(a,b,opts);
    const key=a.join(',')+'/'+b.join(',')+'/'+opts.limit;
    if(!paths.has(key)){
      if(paths.size>=2048)paths.delete(paths.keys().next().value);
      paths.set(key,streets.walk(a,b,opts));
    }
    return paths.get(key);
  }
  return {...streets,clear,walk,invalidate(){paths.clear();segments.clear();streets.invalidate()}};
}

export function pairCost(args,line,entry,exit,home,shop){
  const {pin,metro,ground,runHost}=args,record=[];
  for(const [from,to,entryId,exitId,back] of [[home,shop,entry.id,exit.id,false],[shop,home,exit.id,entry.id,true]]){
    const plan=planItinerary({pin,metro,ground,from,to,lines:[line],lineId:line.id,entryId,exitId,
      requireMetro:true,walkLimitM:limit});
    if(!plan)return null;
    const legs=accessMetres(plan);
    assert.ok(legs.length===2&&legs.every(m=>m<=limit)&&plan.transfers===0);
    const ride=plan.legs.find(q=>q.kind==='ride'),wait=plan.legs.find(q=>q.kind==='wait');
    assert.ok(ride.lineId===line.id&&ride.from===entryId&&ride.to===exitId);
    if(runHost)replay(plan,[line],ground);
    // Cost with the observed dispatch, plus a phase-independent estimate
    // for travellers arriving uniformly through one departure interval.
    const platformMs=ride.departMs-wait.startMs;
    const cutoffMs=ride.departMs-ride.closeMs;
    const expectedMs=plan.durationMs-platformMs+metro.line(line.id).headwayMs/2+cutoffMs;
    record.push({entryM:legs[back?1:0],exitM:legs[back?0:1],walkM:legs[0]+legs[1],
      timeMs:plan.durationMs,expectedMs,rideMs:ride.durationMs,platformMs});
  }
  return record;
}

export function comparison(before,after){
  assert.ok(before.length&&before.length===after.length,'unmatched journey costs');
  const rows=after.map((q,i)=>({q,old:before[i]})),out={};
  for(const [field,code] of [['walkM','Walk'],['timeMs','Time'],['expectedMs','Expected']]){
    const unit=field==='walkM'?'M':'Ms',fmt=unit==='M'?round:Math.round;
    const change=({q,old})=>q[field]-old[field];
    out['oldMean'+code+unit]=fmt(mean(before,r=>r[field]));
    out['mean'+code+unit]=fmt(mean(after,r=>r[field]));
    out['mean'+code+'Delta'+unit]=fmt(mean(rows,change));
    out['max'+code+'Delta'+unit]=fmt(largest(rows,change));
  }
  return {...out,maxEntryM:round(largest(after,r=>r.entryM)),maxExitM:round(largest(after,r=>r.exitM)),
    oldMaxEntryM:round(largest(before,r=>r.entryM)),oldMaxExitM:round(largest(before,r=>r.exitM)),
    oldMeanRideMs:Math.round(mean(before,r=>r.rideMs)),meanRideMs:Math.round(mean(after,r=>r.rideMs))};
}

function ordered(a,b){
  return Number(b.originalShop)-Number(a.originalShop)||Number(b.sameType)-Number(a.sameType)||
    a.meanExpectedDeltaMs-b.meanExpectedDeltaMs||
    a.maxExpectedDeltaMs-b.maxExpectedDeltaMs||a.maxWalkDeltaM-b.maxWalkDeltaM||
    a.line.localeCompare(b.line)||a.targetDoor.localeCompare(b.targetDoor);
}
const reach=g=>limit-g.depthM-Math.max(routeMetres(g.access),g.returnAccess?routeMetres(g.returnAccess):0);
const toSet=ids=>{
  if(typeof ids==='string')throw Error('expected a collection of service ids');
  return new Set(ids);
};

// Call on the intact input shard. closed and retained contain line IDs;
// omitted lists default to short shopping branches and untouched long
// shopping branches respectively. An explicitly empty retained list is
// binding. If individually is true, each proposed service is trialled
// independently; the resulting options are NOT a simultaneous closure
// plan. A caller must lock the selected dependency before retirement.
// This never edits a branch, entrance, hint, door or save.
export function surveyStationReuse(shard,{pin,world,water,proof,closed,retained,
  motionMs=17982110634,runHost=false,individually=false,sameTypeOnly=true,cache=true}={}){
  requirePin(pin);
  assert.ok(national&&metre===24&&Number.isSafeInteger(motionMs)&&motionMs>=0);
  const {district}=shard,regional=shoppingLines(shard);
  const retiring=closed==null?new Set(regional.filter(q=>q.spanM<1000).map(q=>q.line.id)):toSet(closed);
  const keep=retained==null?new Set(regional.filter(q=>individually||
    q.spanM>=1000&&!retiring.has(q.line.id)).map(q=>q.line.id)):toSet(retained);
  const active=[],proposed=[];
  for(const q of regional){
    const id=q.line.id;
    if(retiring.has(id)){
      assert.ok(individually||!keep.has(id),'ambiguous status '+id);
      proposed.push(q);
    }
    if(keep.has(id))active.push(q);
  }
  const rows=[],result={district,motionMs,individually,rows};
  if(!proposed.length)return result;
  const view=openDistrict(shard,{cacheLimit:512}),members=roster(shard,view,proof);
  const clock=()=>({protocol:railMotionProtocol,worldMs:motionMs*50,motionMs,rate:50,revision:1,paused:false});
  let stores,analysis;
  function evaluator(){
    if(analysis)return analysis;
    world??=retainedWorld({directory:()=>[{doors:shard.legacy.map(d=>d[0])}]});
    const ground=checkedGround(view,world,water??hydrography(),cache);
    const metro=createRebuildMetro({pin,clock,lines:[...new Set([...proposed,...active].map(q=>q.line))]});
    return analysis={ground,metro,pin,runHost};
  }
  for(const {line,r,spanM} of proposed){
    const {homes,transfer}=members(r,line),{kind,settlement,sourceDoor,targetDoor}=r;
    const old=view.locate(targetDoor);
    assert.ok(isRetailStore(old?.spec),'not a retail service '+targetDoor);
    const options=[],row={district,line:line.id,kind,spanM,settlement,sourceDoor,targetDoor,oldShopType:old.spec.type,homes:homes.length,
      units:sum(homes,h=>h.spec.units),options,reason:transfer?'protected-transfer':'no-common-entry'};
    rows.push(row);
    if(transfer)continue;
    let before;
    for(const {line:alt} of active)for(const k of [0,1]){
      if(alt.id===line.id)continue;
      const entry=alt.stations[k],exit=alt.stations[1-k];
      const cap=reach(entry);
      if(homes.some(h=>length(h.point,entry.point)>cap+1e-6))continue;
      if(row.reason==='no-common-entry')row.reason='no-store-near-exit';
      const bound=reach(exit);
      const sorted=(stores??=markets(shard)).filter(s=>
        (!sameTypeOnly||s.spec.type===old.spec.type)&&length(exit.point,s.point)<=bound+1e-6)
        .sort((a,b)=>Number(b.id===targetDoor)-Number(a.id===targetDoor)||
          length(exit.point,a.point)-length(exit.point,b.point)||a.id.localeCompare(b.id));
      if(!sorted.length)continue;
      row.reason='walk-not-verified';
      const args=evaluator(),{metro}=args;
      const orderedHomes=homes.toSorted((a,b)=>length(b.point,entry.point)-length(a.point,entry.point));
      // For fixed terminals, every last-mile walk and its lift time are
      // independent of the home. Rank alternatives by expected duration
      // using one real home; verify all doors again with the best shop.
      const choices=new Map();
      for(const shop of sorted){
        const cost=pairCost(args,alt,entry,exit,orderedHomes[0],shop);
        if(!cost)continue;
        const key=shop.id===targetDoor?'original':shop.spec.type===old.spec.type?'same':'other';
        const time=sum(cost,q=>q.expectedMs);
        if(!choices.has(key)||time<choices.get(key).time)choices.set(key,{cost,shop,time});
      }
      for(const {cost,shop} of choices.values()){
        const after=new Map([[orderedHomes[0].id,cost]]);
        for(const home of orderedHomes.slice(1)){
          const next=pairCost(args,alt,entry,exit,home,shop);
          if(!next)break;
          after.set(home.id,next);
        }
        if(after.size!==homes.length)break;
        before??=homes.map(home=>pairCost(args,line,...line.stations,home,old));
        if(before.some(q=>!q)){row.reason='original-journey-not-verified';break}
        options.push({line:alt.id,entryId:entry.id,exitId:exit.id,targetDoor:shop.id,
          destination:shop.settlementId,originalShop:shop.id===targetDoor,shopType:shop.spec.type,
          sameType:shop.spec.type===old.spec.type,spanM:stationSpanM(alt),
          oldHeadwayMs:metro.line(line.id).headwayMs,headwayMs:metro.line(alt.id).headwayMs,
          ...comparison(before.flat(),homes.flatMap(h=>after.get(h.id)))});
      }
    }
    if(options.length){options.sort(ordered);row.reason=null}
  }
  return result;
}
