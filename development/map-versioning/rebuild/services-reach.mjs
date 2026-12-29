// CITY_NATIONAL=1 node development/map-versioning/rebuild/services-reach.mjs BUNDLE 800.jsonl OUTPUT.jsonl [all|unresolved|rural|over|crossings] [PROPOSED-ROADS.json]
// Only previous exceptions and service-free settlements. The original
// threshold survey is a list of doors to remeasure, never a route proof.
// Optional proposed roads are a planning scenario, not part of the pin.
import assert from 'node:assert/strict';
import {appendFileSync,readFileSync,writeFileSync} from 'node:fs';
import {readArtifact} from './artifact.mjs';
import {metre,national} from '../../../site/city2d-grid.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {nextMetroDeparture} from '../../../site/city2d-rebuild-metro.js';
import {districtIndex,hydrography,retainedWorld,surveyTiles,verifyWalkLimit} from './settlement-audit.mjs';
import {borderShop,platforms,verifyPlatforms} from './services-coverage.mjs';
import {nearestIndex} from './services-rural-audit.mjs';
import {extensionTransfers} from './services-connections.mjs';
import {passageWalks} from './services-passages.mjs';

const keys=['rural','over','unresolved'],radius=800;
const rounded=n=>Math.round(100*n)/100;
const lower=(a,b)=>Math.hypot(a.point[0]-b.point[0],a.point[1]-b.point[1])/metre;
const related=(h,g)=>lower(h,g)+(g.accessM??0)<=radius;
const routes=(ground,water,origins,goals)=>origins.length&&goals.length?
  verifyWalkLimit(ground,origins,goals,{water,radius}).recovered:[];
const load=path=>readFileSync(path,'utf8').trim().split('\n').map(s=>JSON.parse(s));
const count=()=>({places:0,homes:0,units:0,walk:0,rail:0,pending:0,pendingUnits:0,
  maxWalkM:0,maxEntryM:0,maxExitM:0,viaRetained:0,viaPassage:0,changes:0,maxChangeM:0});

export function serviceCohorts(places,cases,scope='all'){
  assert.ok(scope==='all'||keys.includes(scope));
  const rows=new Map(cases.map(r=>[r.id,r.retail])),groups=[],seen=new Set();
  assert.equal(rows.size,cases.length);
  for(const p of places){
    const previous=rows.get(p.id);
    rows.delete(p.id);
    if((scope==='all'||scope==='rural')&&p.doors.length&&p.doors.every(d=>d.home)){
      groups.push({kind:'rural',place:p.id,homes:p.doors});continue;
    }
    if(!previous||scope==='rural')continue;
    const byId=new Map(p.doors.map(d=>[d.id,d]));
    for(const kind of ['over','unresolved']){
      if(scope!=='all'&&scope!==kind||!previous[kind].length)continue;
      const homes=previous[kind].map(([id,x,y,units,witness,upperM])=>{
        const door=byId.get(id);
        assert.ok(!seen.has(id)&&door?.home&&door.units===units&&door.point[0]===x&&door.point[1]===y,
          'changed or duplicate residential door '+id);
        // A historic retail-zone witness only selects doors to remeasure.
        // Every current goal must be a measured sales venue.
        assert.ok(kind==='over'?byId.get(witness)?.retailZone&&Number.isFinite(upperM)&&upperM>=radius:
          witness===null&&upperM===null,'incorrect previous coverage class '+id);
        seen.add(id);return door;
      });
      groups.push({kind,place:p.id,homes});
    }
  }
  assert.equal(rows.size,0);
  return groups;
}

// A boarding gate only counts if a different stop on the same service
// has a legal independent last mile. Recheck a rounded boundary against
// the unrounded remaining distance. A turnback must operate both ways.
export function retailGates(gates,ground,water,shops,{retained=false}={}){
  const exits=new Map(),ordinary=[];
  for(const g of gates){
    if(g.accessM>radius)continue;
    if(g.old){
      const shop=retained&&borderShop(g,ground,water,shops);
      if(shop)exits.set(g.id,shop);
      continue;
    }
    const own=shops.find(d=>d.point[0]===g.point[0]&&d.point[1]===g.point[1]);
    if(own)exits.set(g.id,{id:own.id,walkM:0});
    else if(g.accessM<radius&&shops.some(s=>related(s,g)))ordinary.push(g);
  }
  const byId=new Map(gates.map(g=>[g.id,g]));
  for(const [id,,,,goal,walkM] of routes(ground,water,ordinary,shops)){
    const g=byId.get(id),m=g.accessM+walkM;
    if(m<radius-.006)exits.set(id,{id:goal,walkM});
    else if(m<=radius+.006){
      const exact=borderShop(g,ground,water,shops);
      if(exact)exits.set(id,exact);
    }
  }
  const useful=[];
  for(const [line,entries] of Map.groupBy(gates,g=>g.line)){
    for(const g of entries){
      if(g.old&&!retained||g.accessM>=radius)continue;
      let best;
      for(const out of entries){
        const shop=exits.get(out.id);
        if(!shop||out.stop===g.stop)continue;
        const exitM=rounded(out.accessM+shop.walkM);
        if(best&&best.exitM<=exitM)continue;
        if(!nextMetroDeparture(line,g.stop,out.stop,0)||!nextMetroDeparture(line,out.stop,g.stop,0))continue;
        best={gate:out.id,shop:shop.id,exitM};
      }
      if(best)useful.push({...g,best});
    }
  }
  return useful;
}

function inspect(shard,cases,scope,water,world,stats,pin){
  const {view,places}=districtIndex(shard,water);
  view.passages=shard.passages??[];
  // On an incremental pass limit the recheck to settlements that gained
  // a crossing and the separated extensions that may need two trains.
  const crossing=scope==='crossings';
  const renewed=new Set([...(shard.passages??[]),...(shard.metro?.access??[])].map(r=>r.settlement));
  const groups=serviceCohorts(places,cases,crossing?'all':scope).filter(g=>!crossing||renewed.has(g.place));
  if(!groups.length)return [];
  const lots=new Map(),shops=[];
  for(const p of places)for(const d of p.doors){
    lots.set(d.id,d);
    if(!d.home&&d.retail)shops.push(d);
  }
  const nearest=nearestIndex(shops),gates=platforms(shard.metro?.lines??[],lots,{both:true});
  const use=new Map(),matched=new Map();
  let pending=groups.flatMap(g=>g.homes);
  for(const retained of [false,true]){
    if(!pending.length)break;
    const direct=pending.filter(h=>(nearest(h.point)?.lowerM??Infinity)<=radius);
    const ground=streetGround(view,retained?surveyTiles(world):null);
    for(const [id,,,,goal,m] of routes(ground,water,direct,shops))matched.set(id,{goal,m,retained});
    const unmatched=direct.filter(h=>!matched.has(h.id));
    for(const [id,walk] of passageWalks(ground,water,unmatched,shops,shard.passages))
      matched.set(id,{goal:walk.target,m:rounded(walk.m),via:walk.via,retained});
    pending=pending.filter(h=>!matched.has(h.id));
    if(!pending.length)break;
    if(!gates.length)continue;
    const active=pending.filter(h=>gates.some(g=>related(h,g)));
    if(!active.length)continue;
    const lines=new Set(gates.filter(g=>active.some(h=>related(h,g))).map(g=>g.line));
    const useful=retailGates(gates.filter(g=>lines.has(g.line)),ground,water,shops,{retained});
    if(!useful.length)continue;
    const lookup=new Map(useful.map(g=>[g.id,g]));
    const possible=active.filter(h=>useful.some(g=>related(h,g)));
    const walks=verifyPlatforms(ground,water,possible,useful);
    const through=passageWalks(ground,water,possible.filter(h=>!walks.has(h.id)),useful,shard.passages);
    for(const [id,{target,m}] of through)walks.set(id,[id,null,null,null,target,rounded(m)]);
    for(const [id,[,,,,gate,m]] of walks){
      const g=lookup.get(gate),goal=g.best.shop;
      assert.ok(m<=radius&&g.best.exitM<=radius&&lots.get(goal)?.retail);
      const key=gate+'/'+g.best.gate+'/'+goal;
      if(!use.has(key))use.set(key,[g.line.id,gate,g.best.gate,goal,g.best.exitM]);
      matched.set(id,{goal,m,retained,key,exitM:g.best.exitM,via:through.get(id)?.via});
    }
    pending=pending.filter(h=>!matched.has(h.id));
  }
  const all=[];
  let accessGround;
  for(const {kind,place,homes} of groups){
    const walk=[],rail=[],unmatched=[],used=new Set(),s=stats[kind],passages=[],transfers=[];
    const extensions=homes.filter(h=>h.extension&&!matched.has(h.id));
    if(kind==='rural'&&extensions.length){
      const ground=accessGround??=streetGround(view,surveyTiles(world));
      for(const [id,journey] of extensionTransfers({pin,shard,ground,place,homes:extensions,lots}))
        matched.set(id,{...journey,m:rounded(journey.m),exitM:rounded(journey.exitM),changeM:rounded(journey.changeM)});
    }
    s.places++;
    for(const h of homes){
      s.homes++;s.units+=h.units;
      const answer=matched.get(h.id);
      if(!answer){
        s.pending++;s.pendingUnits+=h.units;
        const shop=nearest(h.point);
        unmatched.push([h.id,...h.point,h.units,shop?.id??null,shop?.lowerM??null]);
        continue;
      }
      const {goal,m,retained,key,exitM}=answer;
      if(retained)s.viaRetained++;
      if(answer.via){passages.push([h.id,...answer.via]);s.viaPassage++}
      if(answer.ids){
        transfers.push([h.id,h.units,goal,answer.ids,m,answer.changeM,exitM]);
        s.rail++;s.changes++;s.maxChangeM=Math.max(s.maxChangeM,answer.changeM);
        s.maxEntryM=Math.max(s.maxEntryM,m);s.maxExitM=Math.max(s.maxExitM,exitM);
      }else if(key){
        s.rail++;s.maxEntryM=Math.max(s.maxEntryM,m);s.maxExitM=Math.max(s.maxExitM,exitM);
        used.add(key);rail.push([h.id,h.units,use.get(key)[1],m,use.get(key)[2],goal]);
      }else{
        s.walk++;s.maxWalkM=Math.max(s.maxWalkM,m);
        walk.push([h.id,h.units,goal,m]);
      }
    }
    all.push({district:shard.district,place,kind,walk,rail,paths:[...used].map(k=>use.get(k)),passages,transfers,unmatched});
  }
  return all;
}

export function auditServiceReach(root,thresholds,output,scope='all',proposal=null,{select=()=>true,progress}={}){
  assert.ok(national&&metre===24);
  assert.ok(scope==='all'||scope==='crossings'||keys.includes(scope));
  const artifact=readArtifact(root),{pin}=artifact,world=retainedWorld(artifact),water=hydrography();
  const chart=proposal&&JSON.parse(readFileSync(proposal,'utf8'));
  const projected=new Map((chart?.districts??[]).map(d=>[d.district,d.footways]));
  const scenario=chart?{status:'proposed-roads',revision:chart.revision,digest:chart.digest}:{status:'bundle'};
  const records=Map.groupBy(load(thresholds),r=>r.district);
  const stats=Object.fromEntries(keys.map(k=>[k,count()]));
  if(output)writeFileSync(output,JSON.stringify({pin,scope,radius,scenario})+'\n',{flag:'wx',mode:0o600});
  for(const {id} of artifact.manifest.districts){
    const cases=records.get(id)??[];
    records.delete(id);
    if(!select(id)||!['all','rural','crossings'].includes(scope)&&!cases.some(r=>r.retail?.[scope]?.length))continue;
    const input=artifact.district(id),footways=projected.get(id);
    if(footways)assert.ok(!input.footways,'cannot replace existing roads');
    if(scope==='crossings'&&!input.passages?.length&&!input.metro?.access?.length)continue;
    const rows=inspect(footways?{...input,footways}:input,cases,scope,water,world,stats,pin);
    if(output)for(const row of rows)appendFileSync(output,JSON.stringify(row)+'\n');
    progress?.(id,stats);
  }
  assert.equal(records.size,0);
  for(const q of Object.values(stats))assert.equal(q.homes,q.walk+q.rail+q.pending);
  readArtifact(root,pin);
  if(output)appendFileSync(output,JSON.stringify({stats})+'\n');
  return {pin,scope,scenario,stats};
}

if(import.meta.main)console.log(JSON.stringify(auditServiceReach(...process.argv.slice(2)),null,2));
