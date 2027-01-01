// CITY_NATIONAL=1 node development/map-versioning/rebuild/itinerary-audit.mjs BUNDLE [ROUTES.json] [automatic|directory]
// Public candidate geometry and a synthetic service clock. This writes
// no actor record, route preference or live transport transaction.
import assert from 'node:assert/strict';
import {closeSync,openSync,writeFileSync} from 'node:fs';
import {isRetailStore} from '../../../site/city2d-rebuild-services.js';
import {railSurvey,readArtifact} from './artifact.mjs';
import {createMetroHost} from './metro-host.mjs';
import {openDistrict,readBlock} from '../../../site/city2d-rebuild-district.js';
import {routeMetres} from '../../../site/city2d-map-contract.js';
import {nativeProjection} from '../../../site/city2d-rebuild-native.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {expand} from '../../../site/city2d-roam.js';
import {region,simulate} from '../../../site/city2d-region.js';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';
import {compileMetroLine,createRebuildMetro,nextMetroDeparture} from '../../../site/city2d-rebuild-metro.js';
import {planItinerary} from '../../../site/city2d-rebuild-itinerary.js';

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' versus '+b);
const tick=motionMs=>({protocol:railMotionProtocol,paused:false,rate:50,revision:1,
  worldMs:motionMs*50,motionMs});

// One surface approach can contain multiple walks, underground corridors
// and lift pairs. A new access budget starts only after an actual ride.
export function accessMetres(plan){
  const segments=[0];
  for(const leg of plan.legs){
    if(leg.kind==='ride')segments.push(0);
    else if(['walk','transfer','passage','enter','exit'].includes(leg.kind))
      segments[segments.length-1]+=leg.distanceM;
  }
  return segments;
}

// Execute the manual decisions at the predicted events against a fresh host.
// Arrival estimates cannot grant admission, choose the car or open the doors.
export function replay(plan,lines,ground) {
  let now=plan.startMs,point=plan.from.point,foot=null,seq=0,entries=0,interior=0;
  const scope='offline-itinerary';
  const required=new Set(plan.legs.filter(l=>l.kind==='passage'||l.kind==='ride').map(q=>q.lineId));
  const sources=[...lines,...ground.passages??[]].filter(l=>required.delete(l.id));
  assert.equal(required.size,0,'missing operated line or passage');
  const host=createMetroHost({pin:plan.pin,lines:sources,clock:()=>tick(now)});
  function act(id,details={}) {
    const result=host.act(scope,{id,seq,...details},id.startsWith('transfer:')?foot:point);
    assert.ok(result.ok,result.reason);
    seq=result.seq;
    return result.pose;
  }
  for (const leg of plan.legs) {
    assert.equal(leg.startMs,now);
    assert.deepEqual(leg.points[0],point);
    close(leg.distanceM,routeMetres(leg.points)+(leg.liftM??0));
    assert.equal(leg.startMs+leg.durationMs,leg.endMs);
    if (leg.kind==='walk'||leg.kind==='transfer'&&!leg.segments) {
      const actual=ground.walk(point,leg.points.at(-1),{limit:6000});
      assert.deepEqual(actual.points,leg.points);
      assert.deepEqual(actual.streets,leg.streets);
    } else if(leg.kind==='passage'){
      const {lineId,stationId,exitId}=leg;
      const entered=act('enter',{lineId,stationId,exitId});
      assert.equal(entered.stage,'passage');
      assert.equal(entered.proof.readyMs,leg.endMs);
      now=leg.endMs-1;
      assert.equal(host.read(scope).pose.stage,'passage');
      now=leg.endMs;
      const outside=host.read(scope).pose;
      assert.equal(outside.stage,'outside');assert.equal(outside.exitId,leg.to);
      assert.deepEqual(outside.point,leg.points.at(-1));
      point=outside.point;
      assert.equal(act('ack'),null);
    } else if (leg.kind==='enter') {
      const {lineId,stationId,exitId}=leg;
      if(!entries)assert.deepEqual(plan.entry,{lineId,stationId,exitId});
      entries++;foot=point;
      const p=act('enter',{lineId,stationId,exitId});
      assert.equal(p.proof.readyMs,leg.endMs);
    } else if (leg.kind==='transfer'&&leg.actionId) {
      const start=act(leg.actionId);
      assert.equal(start.stage,'transfer');
      assert.equal(start.proof.fromLineId,leg.from.lineId);
      assert.equal(start.proof.fromStationId,leg.from.stationId);
      assert.equal(start.proof.readyMs,leg.endMs);
      assert.deepEqual(start.point,leg.points[0]);
      now=leg.endMs-1;
      assert.equal(host.read(scope).pose.stage,'transfer');
      now=leg.endMs;
      const landing=host.read(scope).pose;
      assert.equal(landing.stage,'platform');
      assert.equal(landing.lineId,leg.to.lineId);assert.equal(landing.stationId,leg.to.stationId);
      assert.deepEqual(landing.point,leg.points.at(-1));
      interior++;
    } else if (leg.kind==='wait') {
      const line=compileMetroLine(sources.find(l=>l.id===leg.lineId));
      const departure=nextMetroDeparture(line,leg.from,leg.to,now);
      assert.equal(leg.runId,departure.runId);
      assert.equal(leg.durationMs,departure.waitMs);
      assert.ok(leg.durationMs<=Math.ceil(line.cycleMs/line.vehicles.length));
      if(host.read(scope).pose.toId!==leg.to)assert.equal(act('choose:'+leg.to).toId,leg.to);
      assert.equal(act('wait').runId,leg.runId);
    } else if (leg.kind==='board') {
      const p=act('board');
      assert.equal(p.trip.vehicleId,leg.vehicleId);
      assert.equal(p.trip.runId,leg.runId);
      assert.equal(p.trip.arriveMs,leg.arriveMs);
      assert.deepEqual(p.point,leg.points.at(-1));
    } else if (leg.kind==='ride') {
      assert.equal(host.read(scope).pose.trip.runId,leg.runId);
    } else if (leg.kind==='alight') {
      assert.equal(host.read(scope).pose.status,'riding');
      now=leg.endMs;
      const p=act('alight');
      assert.equal(p.stationId,leg.to);
      assert.deepEqual(p.point,leg.points.at(-1));
    } else if (leg.kind==='exit') {
      const p=act(leg.exitId===leg.stationId?'exit':'exit:'+leg.exitId);
      assert.equal(p.proof.readyMs,leg.endMs);
      now=leg.endMs;
      const outside=host.read(scope).pose;
      assert.equal(outside.stage,'outside');
      assert.deepEqual(outside.point,leg.points.at(-1));
      point=outside.point;
      assert.equal(act('ack'),null);
    } else throw Error('unexpected branch leg');
    now=leg.endMs;
    point=leg.points.at(-1);
  }
  assert.equal(entries+interior,plan.mode==='metro'?1+plan.transfers:0);
  assert.equal(now,plan.arriveMs);
  assert.deepEqual(point,plan.to.point);
  assert.equal(host.read(scope).pose,null);
  close(plan.distanceM,plan.walkM+plan.liftM+plan.rideM);
}

// Reuse the gameplay projection. Removing retired walls must leave original
// crossings, graded streets and train entrances on their surveyed ground.
export function itineraryWorld(artifact) {
  const ids=new Set(artifact.directory().flatMap(row=>row.doors));
  return nativeProjection({isLegacy:id=>ids.has(id)}).streets(expand(region(simulate(0)),0,()=>{}));
}

export function auditItineraries(root,output,policy='automatic') {
  assert.ok(policy==='automatic'||policy==='directory');
  const artifact=readArtifact(root),{pin}=artifact;
  const original=itineraryWorld(artifact);
  const startMs=17982110634;
  const doors=new Set();
  const independent=new Set((railSurvey(artifact.manifest)?.crossTown??[]).map(q=>q.id));
  let trainPairs=0;
  // Stream optional evidence by direction. The summary and closing bracket
  // are only appended once the entire pinned source has been verified.
  const file=output?openSync(output,'wx',0o600):null;
  let first=true;
  function save(plan){
    if(file==null)return;
    writeFileSync(file,(first?'':',')+JSON.stringify(plan));first=false;
  }
  const summary={doors:0,metro:0,walk:0,secondaryEntrances:0,verifiedDirections:0,
    metroTrips:0,maxStreetWalkM:0,maxAccessM:0,maxWaitMs:0,maxDurationMs:0};
  const regional=summary.regional={pairs:0,rural:0,local:0,gap:0,directions:0,train:0,walk:0,
    policy,preferredAlternatives:0,maxAccessM:0,maxRideM:0,maxWaitMs:0};
  try{
    if(file!=null)writeFileSync(file,JSON.stringify({pin,mode:'offline-candidate',startMs}).slice(0,-1)+',"routes":[');
    // All regional assignments stay inside their owning district. Load its
    // entire network just once, including any alternative train or interchange.
    for(const ref of artifact.manifest.districts){
      const shard=artifact.district(ref.id);
      const assigned=shard.metro?.regional??[];
      const urban=shard.metro?.crossTown??[];
      assert.deepEqual([...urban].sort(),ref.lines.filter(id=>independent.has(id)).sort());
      if(!assigned.length&&!shard.metro?.access.length){
        assert.ok(!ref.summary.streets.extraBuildings&&!ref.lines.some(id=>id.startsWith('xlr-')&&!independent.has(id)));
        continue;
      }
      const lines=shard.metro.lines.map(compileMetroLine);
      const metro=createRebuildMetro({pin,lines,clock:()=>tick(startMs)});
      const view=openDistrict(shard),ground=streetGround(view,original);
      for(const row of assigned){
        const from=view.locate(row.sourceDoor),to=view.locate(row.targetDoor);
        const reserved=lines.find(l=>l.id===row.line);
        assert.ok(['rural','local','gap'].includes(row.kind));
        assert.equal(from?.settlementId,row.settlement);
        assert.equal(to?.settlementId,row.destination);
        if(row.kind!=='gap'){
          assert.equal(from.spec.kind,'housing');
          assert.ok(isRetailStore(to.spec));
        }
        if(row.line!==null){
          assert.ok(reserved,'unresolved regional train '+row.line);
          const station=id=>reserved.stations.find(s=>s.id===id||s.exits.some(g=>g.id===id));
          const entry=station(row.entryId??reserved.stations[0].id);
          const exit=station(row.exitId??reserved.stations[1].id);
          assert.ok(entry&&exit&&entry!==exit,'one physical stop cannot serve both ends '+row.line);
          trainPairs++;
        }
        regional.pairs++;regional[row.kind]++;
        for(const [a,b] of [[from,to],[to,from]]){
          const args={pin,from:a,to:b,metro,lines,ground};
          // The shopping button initially asks for its assigned service.
          // Keep the unrestricted earlier-arrival search as a separate mode.
          const pair=reserved?[row.entryId??reserved.stations[0].id,row.exitId??reserved.stations[1].id]:[];
          const [entryId,exitId]=a===from?pair:pair.toReversed();
          const assignedRoute=reserved?{lines:[reserved],lineId:reserved.id,entryId,exitId,requireMetro:true}:{lines:[]};
          if(policy==='directory'&&row.kind!=='gap')Object.assign(args,assignedRoute);
          const selected=planItinerary(args);
          assert.ok(selected,'no regional journey '+a.id+' to '+b.id);
          // An earlier alternative is valid. Prove the designated branch too,
          // rather than silently crediting it with the alternative's doorstep.
          let plan=selected;
          if((reserved&&(selected.entry?.lineId!==row.line||selected.transfers||
              selected.entry.exitId!==entryId||selected.legs.findLast(q=>q.kind==='exit')?.exitId!==exitId))||
              (!reserved&&selected.mode!=='walk')){
            replay(selected,lines,ground);regional.preferredAlternatives++;
            plan=planItinerary({...args,...assignedRoute});
          }
          assert.ok(plan,'unverified regional link '+a.id+' to '+b.id);
          assert.equal(plan.mode,reserved?'metro':'walk');
          assert.equal(plan.entry?.lineId??null,row.line);assert.equal(plan.transfers,0);
          if(reserved){
            assert.equal(plan.entry.exitId,entryId);
            assert.equal(plan.legs.findLast(q=>q.kind==='exit').exitId,exitId);
          }
          replay(plan,lines,ground);
          regional[reserved?'train':'walk']++;
          regional.directions++;
          regional.maxRideM=Math.max(regional.maxRideM,plan.rideM);
          for(const leg of plan.legs)if(leg.kind==='wait')
            regional.maxWaitMs=Math.max(regional.maxWaitMs,leg.durationMs);
          regional.maxAccessM=Math.max(regional.maxAccessM,...accessMetres(plan));
          save({...plan,regional:row.kind,preferredLine:selected.entry?.lineId??null});
        }
      }
      const planned=new Set(assigned.map(a=>a.line));
      for(const l of lines)if(l.id.startsWith('xlr-')&&!independent.has(l.id))assert.ok(planned.has(l.id),'unused regional line '+l.id);
      for (const row of shard.metro.access) {
        // The catalogue selects the requested destination door only. Never
        // feed the recorded mode, branch, settlement or entrance to the router.
        const place=shard.places.find(p=>p.id===row.settlement);
        const target=view.locate(row.destination);
        const lots=place.blocks.filter(r=>r[8]===1).flatMap(r=>readBlock(shard,place,r).lots);
        for (const source of lots) {
          assert.ok(!doors.has(source.id));doors.add(source.id);
          for (const [from,to] of [[source,target],[target,source]]) {
            const plan=planItinerary({pin,from,to,metro,lines,ground});
            assert.ok(plan,'unreachable door '+source.id);
            assert.equal(plan.mode,row.mode);
            if (row.mode==='metro') {
              assert.equal(plan.entry.lineId,row.line);
              assert.equal(plan.legs.findLast(l=>l.kind==='exit').lineId,row.line);
              summary.metroTrips++;
            }
            replay(plan,lines,ground);
            if (from===source) {
              summary.doors++;
              summary[plan.mode]++;
              if (plan.entry&&plan.entry.exitId!==plan.entry.stationId) summary.secondaryEntrances++;
            }
            for (const leg of plan.legs) {
              if (leg.kind==='wait') summary.maxWaitMs=Math.max(summary.maxWaitMs,leg.durationMs);
              if (leg.kind!=='walk') continue;
              summary.maxStreetWalkM=Math.max(summary.maxStreetWalkM,leg.distanceM);
            }
            summary.maxAccessM=Math.max(summary.maxAccessM,...accessMetres(plan));
            summary.maxDurationMs=Math.max(summary.maxDurationMs,plan.durationMs);
            summary.verifiedDirections++;
            save(plan);
          }
        }
      }
    }
    const totals=artifact.manifest.summary.streets;
    assert.equal(summary.doors,totals.extraBuildings);
    assert.equal(summary.metro,totals.metroDoors);
    assert.equal(summary.walk,totals.walkDoors);
    assert.equal(summary.verifiedDirections,2*totals.extraBuildings);
    assert.ok(summary.maxAccessM<=800);
    assert.equal(regional.directions,2*regional.pairs);assert.ok(regional.maxAccessM<=800);
    for(const k of ['rural','local','gap'])assert.equal(regional[k],totals[k+'Routes']??0);
    assert.equal(regional.train,2*trainPairs);
    assert.equal(regional.walk,2*(totals.ruralWalks??0));
    readArtifact(root,pin);
    if(file!=null)writeFileSync(file,'],"summary":'+JSON.stringify(summary)+'}\n');
    return {pin,startMs,summary};
  }finally{if(file!=null)closeSync(file)}
}
if (import.meta.main) console.log(JSON.stringify(auditItineraries(...process.argv.slice(2)),null,2));
