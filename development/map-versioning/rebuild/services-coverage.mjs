// CITY_NATIONAL=1 node development/map-versioning/rebuild/services-coverage.mjs BUNDLE [missing|800.jsonl] [OUTPUT.jsonl]
// Additional checks for nearest services in *other* settlements, and for
// trains that reach real shopping doors. Uses only public district geometry.
import assert from 'node:assert/strict';
import {appendFileSync,readFileSync,writeFileSync} from 'node:fs';
import {readArtifact} from './artifact.mjs';
import {metre,national} from '../../../site/city2d-grid.js';
import {routeMetres} from '../../../site/city2d-map-contract.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {compileMetroLine} from '../../../site/city2d-rebuild-metro.js';
import {districtIndex,hydrography,retainedWorld,surveyTiles,verifyWalkLimit} from './settlement-audit.mjs';
import {nearestIndex} from './services-rural-audit.mjs';

const radius=800;
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])/metre;
const round=n=>Math.round(n*100)/100;
const close=(a,b)=>distance(a,b)<1e-6;
const within=(a,b,d=radius)=>distance(a,b)<=d;
const sum=(rows,f)=>rows.reduce((a,q)=>a+f(q),0);

// Old passenger halls have surveyed paths to offset pavements. Use those
// complete paths, not a presumed straight connection to the nearest corner.
function nativeWalk(ground,water,a,b){
  if(!within(a,b))return null;
  const result=ground.walk(a,b,{limit:6000});
  if(!result||result.distanceM>radius)return null;
  for(let i=1;i<result.points.length;i++){
    const p=result.points[i-1],q=result.points[i];
    if(!ground.clear(p,q)||water(p,q))return null;
  }
  return result;
}

export function platforms(lines,byId,{both=false}={}){
  const gates=[];
  for(const raw of lines){
    const line=compileMetroLine(raw);
    for(const s of raw.stations)for(const g of [s,...s.exits??[]]){
      const lot=byId.get(g.plotId),point=g.point;
      const old=raw.id.startsWith('xlt-')&&g.id.endsWith('-station');
      const sidewalk=lot&&close(lot.point,point)?lot.sidewalk:point;
      // A physically different return platform can require a longer
      // concourse. A round-trip witness must fit both approaches.
      const accessM=Math.max(routeMetres(g.access),both&&g.returnAccess?routeMetres(g.returnAccess):0)+g.depthM;
      gates.push({line,stop:s.id,index:s.trackIndex,id:g.id,point,sidewalk,accessM,old});
    }
  }
  return gates;
}

export function borderShop(g,ground,water,shops){
  const radiusM=radius-g.accessM;
  const local=shops.filter(s=>within(g.point,s.point,radiusM));
  if(!local.length)return null;
  const own=local.find(s=>close(g.point,s.point));
  if(own)return {id:own.id,walkM:0};
  if(g.old){
    let best=null;
    for(const s of local){
      const walk=nativeWalk(ground,water,g.point,s.point);
      if(walk&&walk.distanceM<=radiusM&&(!best||best.walkM>walk.distanceM))best={id:s.id,walkM:walk.distanceM};
    }
    return best;
  }
  const [row]=verifyWalkLimit(ground,[g],local,{water,radius:radiusM}).recovered;
  return row?{id:row[4],walkM:row[5]}:null;
}

// The exit must lead to the selected type of public venue, not just a
// gate on the same line, and the two platforms must belong to distinct stops.
function usefulGates(gates,ground,water,shops){
  const reachable=gates.map(g=>({...g,shop:borderShop(g,ground,water,shops)})).filter(g=>g.shop);
  const useful=[];
  for(const a of gates){
    let best;
    for(const b of reachable){
      if(a.line!==b.line||a.stop===b.stop)continue;
      const back=a.index>b.index,low=Math.min(a.index,b.index),high=Math.max(a.index,b.index);
      const track=back?a.line.returnTrack??a.line.track:a.line.track;
      const rideM=routeMetres(track.slice(low,high+1));
      const exitM=b.accessM+b.shop.walkM;
      if(!best||rideM+exitM<best.rideM+best.exitM)best={rideM,exitM,station:b.stop,gate:b.id,shop:b.shop.id};
    }
    if(best)useful.push({...a,best});
  }
  return useful;
}

export function verifyPlatforms(ground,water,homes,gates){
  const standard=gates.filter(g=>!g.old),historical=gates.filter(g=>g.old);
  const rows=standard.length?verifyWalkLimit(ground,homes,standard,{water}).recovered:[];
  const accepted=new Map(rows.map(row=>[row[0],row]));
  for(const h of homes)for(const gate of historical){
    if(!within(h.point,gate.point,radius-gate.accessM))continue;
    const path=nativeWalk(ground,water,h.point,gate.point);
    const dist=path&&path.distanceM+gate.accessM;
    if(dist&&dist<=radius&&dist<(accepted.get(h.id)?.[5]??Infinity))
      accepted.set(h.id,[h.id,...h.point,h.units,gate.id,round(dist)]);
  }
  return accepted;
}

function selectOrigins(places,rows){
  const list=[];
  if(!rows){
    for(const p of places)if(p.doors.every(d=>d.home))list.push({p,homes:p.doors});
    return list;
  }
  for(const row of rows){
    const p=places.find(q=>q.id===row.id);
    if(!row.retail?.over.length)continue;
    const lookup=new Map(p.doors.map(d=>[d.id,d]));
    const homes=row.retail.over.map(([id,x,y,units,goal,upper])=>{
      const d=lookup.get(id);
      assert.ok(d?.home&&d.units===units&&close(d.point,[x,y])&&lookup.get(goal)?.retailZone&&upper>=radius,
        'threshold and door geometry differ '+id);
      return d;
    });
    list.push({p,homes});
  }
  return list;
}

function evaluate(shard,rows,world,water){
  const {view,places}=districtIndex(shard,water);
  const origins=selectOrigins(places,rows);
  if(!origins.length)return [];
  const ground=streetGround(view,surveyTiles(world));
  const byId=new Map(),shops=[];
  for(const place of places)for(const d of place.doors){
    d.place=place.id;byId.set(d.id,d);
    if(!d.home&&d.retail)shops.push(d);
  }
  const gates=platforms(shard.metro?.lines??[],byId);
  const active=[],result=[];
  // A nearest-point query can only rule out the radius. Each survivor
  // requires a real multi-source walk, including all native crossings.
  const nearest=nearestIndex(shops);
  for(const {p,homes} of origins){
    const others=rows?shops.filter(d=>d.place!==p.id):shops;
    const lookup=rows?nearestIndex(others):nearest;
    const candidates=homes.filter(h=>(lookup(h.point)?.lowerM??Infinity)<=radius);
    const eligible=homes.filter(h=>gates.some(g=>within(h.point,g.point,radius-g.accessM)));
    const entry={district:shard.district,place:p.id,homes:homes.length,units:sum(homes,h=>h.units),
      nearOtherShop:candidates.length,nearGate:eligible.length,direct:[],rail:[]};
    if(candidates.length){
      const walks=verifyWalkLimit(ground,candidates,others,{water}).recovered;
      entry.direct=walks.map(([id,,,units,goal,walkM])=>({id,units,goal,walkM}));
    }
    const reached=new Set(entry.direct.map(d=>d.id));
    const rest=eligible.filter(h=>!reached.has(h.id));
    if(rest.length)active.push({entry,rest});
    result.push(entry);
  }
  if(!active.length)return result;
  const useful=usefulGates(gates,ground,water,shops);
  if(!useful.length)return result;
  const index=new Map(useful.map(g=>[g.id,g]));
  const walks=verifyPlatforms(ground,water,active.flatMap(r=>r.rest),useful);
  for(const {entry,rest} of active)for(const h of rest){
    const row=walks.get(h.id);
    if(!row)continue;
    const {line,id,stop,best}=index.get(row[4]);
    entry.rail.push({id:h.id,units:h.units,entryM:row[5],gate:id,line:line.id,station:stop,
      to:best.station,exit:best.gate,goal:best.shop,exitM:round(best.exitM),rideM:round(best.rideM)});
  }
  return result;
}

export function coverageStats(entries){
  const keys=['homes','units','nearOtherShop','nearGate'];
  const stats={places:entries.length,...Object.fromEntries(keys.map(k=>[k,sum(entries,e=>e[k])]))};
  const direct=entries.flatMap(e=>e.direct),rail=entries.flatMap(e=>e.rail);
  stats.crossSettlementWalks=direct.length;stats.walkUnits=sum(direct,d=>d.units);
  stats.directTrainOptions=rail.length;stats.railUnits=sum(rail,d=>d.units);
  stats.lines=new Set(rail.map(q=>q.line)).size;
  stats.gates=new Set(rail.map(q=>q.gate)).size;
  stats.shops=new Set(rail.map(q=>q.goal)).size;
  stats.unconfirmed=stats.homes-direct.length-rail.length;
  return stats;
}

export function auditCoverage(root,mode='missing',output,{select=()=>true,progress}={}){
  assert.ok(national&&metre===24);
  const artifact=readArtifact(root),{pin}=artifact,world=retainedWorld(artifact),water=hydrography();
  const records=mode==='missing'?null:Map.groupBy(readFileSync(mode,'utf8').trim().split('\n')
    .map(line=>JSON.parse(line)),row=>row.district);
  const scope=records?'retail-over':'no-service',all=[];
  if(output)writeFileSync(output,JSON.stringify({pin,scope,status:'candidate-only'})+'\n',{flag:'wx',mode:0o600});
  for(const district of artifact.manifest.districts){
    const id=district.id;
    if(!select(id)||records&&!records.get(id)?.some(r=>r.retail?.over.length))continue;
    const rows=evaluate(artifact.district(id),records?.get(id),world,water);
    if(output)for(const row of rows)appendFileSync(output,JSON.stringify(row)+'\n');
    all.push(...rows);progress?.(id,rows);
  }
  readArtifact(root,pin);
  const stats=coverageStats(all);
  if(output)appendFileSync(output,JSON.stringify({stats})+'\n');
  return {pin,scope,stats};
}

if(import.meta.main)console.log(JSON.stringify(auditCoverage(...process.argv.slice(2)),null,2));
