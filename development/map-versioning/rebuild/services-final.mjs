// CITY_NATIONAL=1 node development/map-versioning/rebuild/services-final.mjs BUNDLE 800.jsonl [PROOF.jsonl]
// Re-measure every exception under the final map pin. In particular a
// rural door must be able to use its own service and its advertised store,
// not just some station. No route is extrapolated from a cluster medoid.
import assert from 'node:assert/strict';
import {appendFileSync,readFileSync,writeFileSync} from 'node:fs';
import {readArtifact} from './artifact.mjs';
import {serviceCohorts} from './services-reach.mjs';
import {platforms,verifyPlatforms} from './services-coverage.mjs';
import {extensionTransfers} from './services-connections.mjs';
import {passageWalks} from './services-passages.mjs';
import {districtIndex,hydrography,retainedWorld,surveyTiles,verifyWalkLimit} from './settlement-audit.mjs';
import {metre,national} from '../../../site/city2d-grid.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {nextMetroDeparture} from '../../../site/city2d-rebuild-metro.js';

const cap=800;
const round=n=>Math.round(n*1000)/1000;
const count=()=>({places:0,homes:0,units:0,walk:0,rail:0,transfer:0,passage:0,retained:0,pending:0,
  maxWalkM:0,maxEntryM:0,maxExitM:0,maxChangeM:0});

export const emptyReach=()=>({rural:count(),over:count(),unresolved:count()});

export const emptyExposure=()=>({excludedDoors:0,homes:0,assigned:0,rural:0,walk:0,maxWalkM:0});

// For a countrywide proof, start at the installed front doors and never
// rely on a previous list of exceptions. A settlement containing no venue
// must have its own published regional link, even if it has just one home.
const allDoors=Symbol('all residential doors');
function inventory(places){
  const groups=[];
  for(const {id,doors} of places){
    const homes=doors.filter(d=>d.home);
    if(homes.length)groups.push({kind:homes.length===doors.length?'rural':'local',place:id,homes});
  }
  return groups;
}

export function allServiceDistrict(shard,pin,water,world){
  const stats={rural:count(),local:count()},exposure=emptyExposure();
  const rows=finalDistrict(shard,allDoors,pin,water,world,stats,exposure);
  return {rows,stats,exposure};
}

export function finalDistrict(shard,cases,pin,water,world,stats,exposure=emptyExposure()){
  const {places,view}=districtIndex(shard,water);
  view.passages=shard.passages??[];
  const groups=cases===allDoors?inventory(places):serviceCohorts(places,cases);
  const built=streetGround(view);
  let original;
  const native=()=>original??=streetGround(view,surveyTiles(world));
  const lots=new Map(),shops=[];
  for(const p of places)for(const d of p.doors){
    lots.set(d.id,d);if(d.retail&&!d.home)shops.push(d);
  }
  const m=shard.metro,regions=new Map(m.regional.filter(r=>r.kind==='rural').map(r=>[r.settlement,r]));
  const lines=new Map(m.lines.map(l=>[l.id,l]));
  const gates=new Map(platforms(m.lines,lots,{both:true}).map(g=>[g.id,g]));
  const {routes,doors}=shard.shopping,assigned=new Map(doors),used=new Set();
  assert.equal(assigned.size,doors.length);
  const walks=new Map(shard.shopping.walks);
  assert.equal(walks.size,shard.shopping.walks?.length??0);
  const exits=new Map(),result=[];
  function approach(homes,goals){
    let pending=homes;
    const verified=new Map();
    if(!homes.length||!goals.length)return verified;
    if(goals[0]?.old){
      assert.equal(goals.length,1);
      for(const [id,[,,,,goal,m]] of verifyPlatforms(native(),water,pending,goals))
        verified.set(id,{goal,m,retained:true});
      return verified;
    }
    // A smaller first search only cuts work. Every failure proceeds to the
    // full cost threshold, original crossings and actual underground lifts.
    let reach=0;
    if(goals.length===1){
      const g=goals[0];
      for(const h of homes)reach=Math.max(reach,Math.abs(h.point[0]-g.point[0])+Math.abs(h.point[1]-g.point[1]));
      reach=Math.min(cap,Math.ceil(reach/metre+(g.accessM??0)+45));
    }else reach=cap;
    for(const retained of [false,true]){
      const street=retained?native():built;
      for(const radius of retained?[cap]:new Set([reach,cap])){
        const hit=verifyWalkLimit(street,pending,goals,{radius,water,exact:true}).recovered;
        for(const [id,,,,goal,m] of hit)verified.set(id,{goal,m,retained});
        pending=pending.filter(h=>!verified.has(h.id));
        if(!pending.length)return verified;
      }
      if(view.passages.length){
        const through=passageWalks(street,water,pending,goals,view.passages);
        for(const [id,{target,via,m}] of through)verified.set(id,{goal:target,m,via,retained});
        pending=pending.filter(h=>!verified.has(h.id));
        if(!pending.length)return verified;
      }
    }
    return verified;
  }
  // The previous inventory identified retail by zoning. Recheck every
  // dwelling close enough to have relied on a misclassified entrance,
  // including dwellings absent from the original exception list. The
  // radius only selects candidates. Every positive result needs a walk.
  const excluded=[...lots.values()].filter(d=>d.retailZone&&!d.retail);
  if(excluded.length){
    exposure.excludedDoors+=excluded.length;
    const direct=[];
    for(const p of places)for(const h of p.doors){
      if(!h.home||!excluded.some(d=>Math.hypot(d.point[0]-h.point[0],d.point[1]-h.point[1])<=cap*metre))continue;
      exposure.homes++;
      if(assigned.has(h.id))exposure.assigned++;
      else if(regions.has(p.id))exposure.rural++;
      else direct.push(h);
    }
    const rechecked=approach(direct,shops);
    for(const h of direct){
      const result=rechecked.get(h.id);
      assert.ok(result&&lots.get(result.goal)?.retail&&result.m<=cap,'no real store near reclassified venue '+h.id);
      exposure.walk++;
      exposure.maxWalkM=Math.max(exposure.maxWalkM,round(result.m));
    }
  }
  for(const {kind,place,homes} of groups){
    const row={district:shard.district,kind,place,walk:[],rail:[],transfers:[],passages:[],pending:[]};
    const s=stats[kind];
    s.places++;
    const rural=kind==='rural'?regions.get(place):null;
    if(kind==='rural'){
      assert.ok(rural&&lots.get(rural.targetDoor)?.retail,'missing real store '+place);
      regions.delete(place);
    }
    const bySlot=Map.groupBy(homes,h=>{
      s.homes++;s.units+=h.units;
      const slot=assigned.get(h.id);
      if(walks.has(h.id)){
        const goal=walks.get(h.id);
        assert.ok(slot==null&&!rural&&lots.get(goal)?.retail,'invalid replacement walk '+h.id);
        walks.delete(h.id);return goal;
      }
      if(slot!=null){
        assert.ok(!rural&&routes[slot],'unexpected rural override or missing route '+h.id);
        assigned.delete(h.id);used.add(slot);return slot;
      }
      assert.notEqual(kind,'over','missing assigned long-distance dwelling '+h.id);
      return -1;
    });
    for(const [slot,doors] of bySlot){
      const onFoot=typeof slot==='string';
      const service=onFoot?null:slot>=0?routes[slot]:rural?.line?
        [rural.line,rural.entryId??lines.get(rural.line).stations[0].id,
          rural.exitId??lines.get(rural.line).stations[1].id,rural.targetDoor]:null;
      let gate,shop,exitM;
      if(service){
        const [id,entry,exit,goal]=service;
        gate=gates.get(entry);shop=lots.get(goal);
        const out=gates.get(exit);
        assert.ok(shop?.retail&&!shop.home&&gate?.line.id===id&&out?.line===gate.line&&gate.stop!==out.stop);
        assert.ok(nextMetroDeparture(gate.line,gate.stop,out.stop,0)&&nextMetroDeparture(gate.line,out.stop,gate.stop,0));
        const key=exit+'/'+goal;
        if(!exits.has(key))exits.set(key,approach([shop],[out]).get(shop.id)?.m);
        exitM=exits.get(key);
        assert.ok(Number.isFinite(exitM)&&exitM<=cap,'no shopping exit '+key);
        s.maxExitM=Math.max(s.maxExitM,round(exitM));
      }
      const options=service?[gate]:onFoot?[lots.get(slot)]:rural?[lots.get(rural.targetDoor)]:shops;
      const matches=approach(doors,options);
      const detached=doors.filter(h=>h.extension&&!matches.has(h.id));
      const changes=rural&&detached.length?extensionTransfers({pin,shard,ground:native(),place,homes:detached,lots}):new Map();
      for(const h of doors){
        const q=matches.get(h.id),trip=changes.get(h.id);
        if(trip){
          assert.ok(trip.goal===shop.id&&trip.ids.at(-1)===service[0]);
          row.transfers.push([h.id,shop.id,trip.ids,round(trip.m),round(trip.changeM),round(trip.exitM)]);
          s.rail++;s.transfer++;
          s.maxChangeM=Math.max(s.maxChangeM,round(trip.changeM));
          s.maxEntryM=Math.max(s.maxEntryM,round(trip.m));s.maxExitM=Math.max(s.maxExitM,round(trip.exitM));
        }else if(!q){
          row.pending.push([h.id,h.units,service??rural?.targetDoor??null]);s.pending++;
        }else{
          assert.ok(q.m<=cap);
          if(q.via){row.passages.push([h.id,...q.via]);s.passage++}
          if(q.retained)s.retained++;
          if(service){
            assert.equal(q.goal,gate.id);
            row.rail.push([h.id,slot,round(q.m),round(exitM)]);s.rail++;
            s.maxEntryM=Math.max(s.maxEntryM,round(q.m));
          }else{
            assert.ok(lots.get(q.goal)?.retail);
            row.walk.push([h.id,q.goal,round(q.m)]);s.walk++;
            s.maxWalkM=Math.max(s.maxWalkM,round(q.m));
          }
        }
      }
    }
    result.push(row);
  }
  assert.equal(assigned.size,0,'unmatched shopping doors '+shard.district);
  assert.equal(walks.size,0,'unmatched pedestrian shop hints '+shard.district);
  assert.equal(regions.size,0,'unmatched rural branch '+shard.district);
  assert.equal(used.size,routes.length,'unused shopping service '+shard.district);
  return result;
}

export function auditFinalServices(root,thresholds,output){
  assert.ok(national&&metre===24);
  const artifact=readArtifact(root),{pin}=artifact,world=retainedWorld(artifact),water=hydrography();
  const rows=readFileSync(thresholds,'utf8').trim().split('\n').map(s=>JSON.parse(s));
  const cases=Map.groupBy(rows,r=>r.district),stats=emptyReach(),exposure=emptyExposure();
  if(output)writeFileSync(output,JSON.stringify({pin,cap,scope:'advertised-routes'})+'\n',{flag:'wx',mode:0o600});
  for(const {id} of artifact.manifest.districts){
    const checked=finalDistrict(artifact.district(id),cases.get(id)??[],pin,water,world,stats,exposure);
    cases.delete(id);
    if(output)for(const row of checked)appendFileSync(output,JSON.stringify(row)+'\n');
  }
  assert.equal(cases.size,0);
  assert.equal(stats.rural.places,artifact.manifest.summary.streets.ruralRoutes);
  for(const kind of ['over','unresolved'])
    assert.equal(stats[kind].homes,rows.reduce((n,r)=>n+(r.retail?.[kind]?.length??0),0));
  for(const s of Object.values(stats))assert.equal(s.walk+s.rail+s.pending,s.homes);
  readArtifact(root,pin);
  assert.equal(exposure.homes,exposure.assigned+exposure.rural+exposure.walk);
  if(output)appendFileSync(output,JSON.stringify({stats,exposure})+'\n');
  assert.equal(Object.values(stats).reduce((n,s)=>n+s.pending,0),0,'remaining unverified shopping doors');
  return {pin,cap,stats,exposure};
}

if(import.meta.main)console.log(JSON.stringify(auditFinalServices(...process.argv.slice(2)),null,2));
