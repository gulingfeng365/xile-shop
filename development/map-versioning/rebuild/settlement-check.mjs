// CITY_NATIONAL=1 node development/map-versioning/rebuild/settlement-check.mjs CANDIDATE [--previous BASE]
// --strict requires every planned underpass to have been built.
// --stage permits an offline overlay on the exact parent instead. A planned
// transfer never qualifies as a completed surface or underground trip.
import {readFileSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {national,metre,blockKey,streetRow} from '../../../site/city2d-grid.js';
import {streetX,streetY,walkLine,directions,lane,parkingDepth,parkingLength,overlaps} from '../../../site/city2d-rebuild-block.js';
import {clip} from '../../../site/city2d-rebuild-physics.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {routeMetres} from '../../../site/city2d-map-contract.js';
import {readArtifact,hash,railSurvey} from './artifact.mjs';
import {hydrography,retainedWorld,surveyTiles,auditSettlements} from './settlement-audit.mjs';
import {settlementParent,settlementRailAccess,topologyDigest} from './settlement-plan.mjs';
import {settlementComponents} from './settlement-components.mjs';
import {originalStations} from './station-baseline.mjs';
import {withStationRoads} from './station-roads-land.mjs';

const ensure=(ok,message)=>{if(!ok)throw Error(message)};
function *indices(runs){
  ensure(runs.length>0&&runs.length%2===0,'missing block ranges');
  for(let k=0;k<runs.length;k+=2){
    const start=runs[k],count=runs[k+1];
    ensure(Number.isSafeInteger(start)&&start>=0&&Number.isSafeInteger(count)&&count>0,'bad block ordinal');
    for(let i=0;i<count;i++)yield start+i;
  }
}

// The signed list contains a tree on the original disjoint components.
// Verify every input block exactly once, both permanent doors, and every
// edge. A duplicate link must not mask a missing one elsewhere.
export function verifyComponentTree(place,groups,links,blockAt) {
  const labels=new Map(),parent=groups.map((_,i)=>i);
  for(const [g,runs] of groups.entries())for(const i of indices(runs)){
    const block=place.blocks[i],key=block&&blockKey(...block.slice(0,2));
    ensure(block&&!labels.has(key),'duplicate or unknown block in '+place.id);
    labels.set(key,g);
  }
  ensure(labels.size===place.blocks.length,'uncovered block in '+place.id);
  function root(k){return parent[k]===k?k:parent[k]=root(parent[k])}
  function locate(id){
    const b=blockAt(id),k=b&&labels.get(blockKey(b.i,b.j));
    ensure(Number.isInteger(k),'unknown street endpoint '+id);
    return root(k);
  }
  for(const q of links){
    const a=locate(q.from),b=locate(q.to);
    ensure(a!==b,'duplicate connection in '+place.id);
    parent[a]=b;
  }
  ensure(links.length===groups.length-1&&new Set(groups.map((_,k)=>root(k))).size===1,
    'missing connection in '+place.id);
}

// Only groups containing two or more originally disjoint new street grids
// depended on retained roads. Recreate their old route evidence from BASE.
function witnesses(root,inventory) {
  if(!root)return null;
  const a=readArtifact(root,settlementParent),targets=new Set(),districts=new Set();
  for(const {district,groups} of inventory){
    const shard=a.district(district);
    for(const [id,pieces] of groups){
      const p=shard.places.find(q=>q.id===id);
      const measured=settlementComponents(shard,p);
      if(!pieces.some(runs=>new Set(Array.from(indices(runs),i=>measured[i])).size>1))continue;
      targets.add(id);districts.add(district);
    }
  }
  const checked=auditSettlements(root,{select:id=>districts.has(id),only:p=>targets.has(p.id),native:true});
  return new Map(checked.settlements.map(r=>[r.id,r.joins?.checked??[]]));
}

function sweep(ground,route,water) {
  ensure(route&&route.distanceM===routeMetres(route.points),'unverified path length');
  for(let k=1;k<route.points.length;k++){
    const a=route.points[k-1],b=route.points[k];
    ensure(ground.clear(a,b)&&ground.clear(b,a),'collision on measured path');
    const name=water(a,b);
    if(!name)continue;
    const i=Math.floor((a[0]+b[0])/1680),j=streetRow((a[1]+b[1])/2);
    const {tile}=ground.lookup(i,j);
    ensure(ground.bridgeDeck(i,j,a,b)||tile?.avenue?.bridge||tile?.network?.bridge,'uncovered water '+name);
  }
}


const same=(a,b)=>isDeepStrictEqual(a,b);
const equalLength=(a,b)=>Number.isFinite(a)&&Math.abs(a-b)<1e-6;
const transferKey=q=>[q.settlement,q.from,q.to].join('|');

function checkLift(view,ground,entry,passage,index,registered) {
  const name=passage.id+(index?'-b':'-a');
  ensure(entry.id===name&&entry.district===passage.district&&entry.name,'wrong passage gate '+name);
  const lot=view.locate(entry.plotId),block=view.at(...entry.point),claim=registered.get(name);
  ensure(claim&&lot?.settlementId===passage.settlement&&block?.lots[claim.slot]?.id===lot.id&&
    block.i===claim.i&&block.j===claim.j&&claim.name===entry.name,'unregistered passage gate '+name);
  const actual=block.stations?.find(s=>s.id===name);
  ensure(actual&&['id','name','point','rect','shaft','plotId','facing','district'].every(k=>same(actual[k],entry[k])),
    'wrong elevator geometry '+name);
  const [x,y,w,h]=entry.rect,[u,v]=entry.shaft,[dx,dy]=directions[entry.facing];
  const offset=walkLine-lane-parkingDepth/2;
  ensure(x+w/2===u&&y+h/2===v&&same(entry.point,[u-dx*offset,v-dy*offset])&&
    w===(dx?parkingDepth:parkingLength)-12&&h===(dy?parkingDepth:parkingLength)-12,
    'unmeasured elevator '+name);
  ensure(ground.clear(entry.point)&&!ground.clear(entry.shaft)&&
    !block.lots.some(l=>[l.rect,l.approach,...l.bays].some(r=>overlaps(r,entry.rect)))&&
    !block.stations.some(s=>s.id!==name&&overlaps(s.rect,entry.rect,8)),
    'street fixture or parking conflict '+name);
  registered.delete(name);
}

// Audit the two surface approaches separately. The underground path includes
// both door-to-lift segments. A passenger must actually travel the gallery
// and both 6 m lift runs. The map alone never authorizes a transit action.
export function checkPassages(shard,view,ground,water=()=>null,observe,replacements=[]){
  const pending=[...shard.footways?.transfers.filter(q=>q.reason==='no-safe-street')??[],...replacements];
  const records=shard.passages??[],registered=new Map(),ids=new Set();
  const planned=new Map(pending.map(q=>[transferKey(q),q]));
  ensure(planned.size===pending.length,'duplicate underground connection');
  for(const place of shard.places)for(const [i,j,,,,,,,,reservation] of place.blocks){
    if(!reservation)continue;
    for(const [slot,id,name] of Array.isArray(reservation[0])?reservation:[reservation]){
      if(!id.startsWith('xlp-'))continue;
      ensure(slot<0&&!registered.has(id),'duplicate or misplaced passage gate '+id);
      registered.set(id,{i,j,slot:-slot-1,name});
    }
  }
  let maxDoorM=0,maxDurationMs=0;
  for(const p of records){
    const key=transferKey(p),q=planned.get(key);
    ensure(q&&p.id==='xlp-'+q.from+'-'+q.to&&!ids.has(p.id)&&p.district===shard.district&&
      typeof p.name==='string'&&p.name.length&&p.ends.length===2&&p.depthM===6,
      'unverified passage '+p.id);
    ids.add(p.id);planned.delete(key);
    const [a,b]=p.ends;
    const horizontal=routeMetres(p.path);
    ensure(same(p.path,[a.point,a.shaft,b.shaft,b.point])&&!same(a.shaft,b.shaft)&&
      equalLength(p.distanceM,horizontal+2*p.depthM)&&
      p.durationMs===Math.ceil((horizontal/1.4+p.depthM+8)*1000),'wrong underground path or duration '+p.id);
    const [x,y]=a.shaft,[u,v]=b.shaft,r=2.5*metre;
    const nearby=view.around([Math.min(x,u)-r,Math.min(y,v)-r,Math.abs(u-x)+2*r,Math.abs(v-y)+2*r]);
    ensure(!nearby.some(block=>block.lots.some(l=>clip(l.rect,a.shaft,b.shaft,r))),
      'underpass reaches a foundation '+p.id);
    const forward=[],reverse=[],approaches=[];
    for(const [i,entry] of p.ends.entries()){
      checkLift(view,ground,entry,p,i,registered);
      const door=view.locate(i?p.to:p.from);
      ensure(door?.settlementId===p.settlement&&same(door.point,i?q.end:q.start),'changed access door '+p.id);
      const arrive=ground.walk(door.point,entry.point,{limit:6000});
      const leave=ground.walk(entry.point,door.point,{limit:6000});
      sweep(ground,arrive,water);sweep(ground,leave,water);
      approaches.push(arrive,leave);
      forward.push((i?leave:arrive).distanceM);reverse.push((i?arrive:leave).distanceM);
    }
    const total=p.distanceM+Math.max(forward[0]+forward[1],reverse[0]+reverse[1]);
    ensure(total<=800,'underpass access exceeds the walk threshold '+p.id);
    observe?.('passage',q,p,approaches);
    maxDoorM=Math.max(maxDoorM,total);
    maxDurationMs=Math.max(maxDurationMs,p.durationMs);
  }
  ensure(!registered.size,'unused registered passage entrance');
  return {passages:records.length,pending:planned.size,maxDoorM,maxDurationMs};
}

export function checkSettlementAccess(root,{previous,stage=false,progress,observe}={}) {
  ensure(national&&metre===24,'CITY_NATIONAL=1 required');
  const {revision,digest,districts}=JSON.parse(readFileSync(new URL('./settlement-roads.json',import.meta.url)));
  ensure(revision===settlementParent.revision&&digest===hash({revision,districts}),'invalid connection inventory');
  const evidence=witnesses(previous,districts);
  const a=readArtifact(root,stage?settlementParent:null),retained=retainedWorld(a),water=hydrography();
  const baseline=originalStations(a),review=railSurvey(a.manifest);
  const records=[...districts],visited=new Set(districts.map(r=>r.district));
  const projects=Map.groupBy(review?.decisions??[],q=>q.district);
  for(const [district,edits] of projects)if(!visited.has(district)&&edits.some(e=>e.plots||e.roads)){
    const old=baseline.original.district(district);
    ensure(!old.footways,'missing original connection record');
    records.push({district,groups:[],footways:undefined,topology:topologyDigest(old)});
  }
  const counts={revision:a.pin.revision,staged:stage,districts:0,settlements:0,walks:0,sidewalks:0,
    rail:0,galleries:0,passages:0,pending:0,worstDoorM:0,longestPassageMs:0,worstWalkM:0,worstPlatformM:0,priorRoutes:previous?0:null};
  for(const record of records){
    const shard=a.district(record.district);
    if(stage){
      ensure(!shard.footways,'cannot overlay an existing ledger');
      shard.footways=record.footways;
    }
    const prior=baseline?.before(shard)??shard;
    const changes=projects.get(shard.district)??[];
    const rows=all=>(all??[]).filter(([id])=>id===shard.district).map(([, ...q])=>q);
    const roadsAdded=rows(review?.addedRoads),spans=rows(review?.addedBridges);
    const bridgeRecords=spans.map(q=>shard.footways.bridges.find(b=>same(b.edge,q)));
    const approved=withStationRoads(prior,{roads:roadsAdded,bridges:bridgeRecords});
    ensure(record.topology===topologyDigest(shard)&&same(record.footways,prior.footways)&&same(approved.footways,shard.footways),
      'street ledger mismatch in '+record.district);
    const original=surveyTiles(retained),view=openDistrict(shard,{cacheLimit:512}),ground=streetGround(view,original);
    const {roads=[],pairs=[],transfers=[]}=shard.footways??{};
    for(const [i,j,axis] of roads)for(const side of [-1,1]){
      const p=[streetX(i)+walkLine*(axis?side:1),streetY(j)+walkLine*(axis?1:side)];
      const q=[streetX(i+1-axis)+walkLine*(axis?side:-1),streetY(j+axis)+walkLine*(axis?-1:side)];
      ensure(ground.clear(p,q)&&ground.clear(q,p),'unwalkable bridge or sidewalk');
      counts.sidewalks++;
    }
    for(const [id,pieces] of record.groups){
      const place=shard.places.find(p=>p.id===id);
      verifyComponentTree(place,pieces,[...pairs,...transfers].filter(t=>t.settlement===id),
        key=>view.at(...view.locate(key).point));
      counts.settlements++;
      for(const e of evidence?.get(id)??[]){
        sweep(ground,ground.walk(e.start,e.end,{limit:10000}),water);
        counts.priorRoutes++;
      }
    }
    for(const q of pairs){
      const u=view.locate(q.from).point,v=view.locate(q.to).point,paths=[];
      for(const [x,y] of [[u,v],[v,u]]){
        const route=ground.walk(x,y,{limit:10000});
        sweep(ground,route,water);
        paths.push(route);
        ensure(route.distanceM<=800,'long settlement route '+q.from);
        counts.worstWalkM=Math.max(counts.worstWalkM,route.distanceM);
      }
      observe?.('street',q,q,paths);
      counts.walks++;
    }
    for(const rail of settlementRailAccess(shard,{retained:original})){
      for(const entry of rail.ends){
        sweep(ground,entry.path,water);sweep(ground,entry.back,water);
        counts.worstPlatformM=Math.max(counts.worstPlatformM,entry.approachM);
      }
      if(observe){
        const [a,b]=rail.ends;
        const link=transfers.find(t=>t.settlement===rail.settlement&&t.from===a.door&&t.to===b.door);
        const line=shard.metro.lines.find(l=>l.id===rail.line);
        observe(rail.railM?'rail':'gallery',link,line,[a.path,a.back,b.path,b.back]);
      }
      if(rail.railM)counts.rail++;else counts.galleries++;
    }
    const additional=changes.filter(q=>q.plots).map(q=>{
      const r=prior.metro.regional.find(s=>s.line===q.line);
      ensure(r?.kind==='local'&&r.settlement===r.destination,'unverified replacement underpass');
      const from=r.sourceDoor,to=r.targetDoor,id='xlp-'+from+'-'+to;
      const proposed=shard.passages?.find(q=>q.id===id);
      ensure(review.addedPassages.includes(id)&&same(proposed?.ends.map(e=>e.plotId),q.plots),'unapproved pedestrian shafts');
      return {settlement:r.settlement,from,to,start:view.locate(from).point,end:view.locate(to).point,reason:'replacement'};
    });
    const check=checkPassages(shard,view,ground,water,observe,additional);
    counts.pending+=check.pending;counts.passages+=check.passages;
    counts.worstDoorM=Math.max(counts.worstDoorM,check.maxDoorM);
    counts.longestPassageMs=Math.max(counts.longestPassageMs,check.maxDurationMs);
    counts.districts++;progress?.(record.district,counts);
  }
  return counts;
}

if(import.meta.main){
  const ix=process.argv.indexOf('--previous');
  const report=checkSettlementAccess(process.argv[2],{
    previous:ix<0?null:process.argv[ix+1],stage:process.argv.includes('--stage')
  });
  console.log(JSON.stringify(report));
  if(process.argv.includes('--strict'))ensure(!report.pending,'incomplete underground transfer coverage');
}
