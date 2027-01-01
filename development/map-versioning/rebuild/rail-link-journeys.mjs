// CITY_NATIONAL=1 node rail-link-journeys.mjs BUNDLE [OUTPUT.json] [EXPECTED_PIN.json]
// Witness one usable three-line round trip per multi-interchange line. Each
// direction starts independently at the same published motion-clock phase.
// The straight walk is a lower bound, never a claim about available roads.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {openMapSnapshot} from '../../../site/city2d-map-reader.js';
import {routeMetres} from '../../../site/city2d-map-contract.js';
import {nativeProjection} from '../../../site/city2d-rebuild-native.js';
import {expand} from '../../../site/city2d-roam.js';
import {region,simulate} from '../../../site/city2d-region.js';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';
import {compileMetroLine,createRebuildMetro,nextMetroDeparture,metroConcourse,
  transferAction} from '../../../site/city2d-rebuild-metro.js';
import {createMetroHost} from './metro-host.mjs';
import {createPoseHost} from './pose-host.mjs';
import {readArtifact} from './artifact.mjs';

const phase=17982110634,scope='b'.repeat(64);
const sum=(steps,fn)=>steps.reduce((n,s)=>n+fn(s),0);
const clean=n=>Math.round(n*1000)/1000;
const tick=motionMs=>({motionMs,worldMs:motionMs*50,rate:50,paused:false,revision:1,protocol:railMotionProtocol});

function schedule(sequence,metro,startMs){
  const access=({line,s})=>metro.access(line.id,s.id);
  const entry=access(sequence[0]),exit=access(sequence.at(-1));
  let time=startMs+entry.durationMs;
  const sections=[];
  for(let i=0;i<sequence.length;i+=2){
    const {line,s}=sequence[i],destination=sequence[i+1],goal=destination.s;
    const d=nextMetroDeparture(line,s.id,goal.id,time);
    assert.ok(d&&d.alightMs>time);
    const boardedMs=Math.max(time,d.openMs);
    const section={line:line.id,name:line.name,from:s.id,start:s.name,to:goal.id,end:goal.name,
      vehicle:d.vehicleId,runId:d.runId,platformMs:time,waitMs:boardedMs-time,boardedMs,
      departMs:d.departMs,rideMs:d.rideMs,arriveMs:d.arriveMs,alightMs:d.alightMs,
      transferMs:0,transferM:0};
    time=d.alightMs;
    if(sequence[i+2]){
      const next=sequence[i+2],parts=metroConcourse(access(destination),access(next));
      assert.ok(parts?.length,'unavailable interchange '+goal.id);
      section.actionId=transferAction(next.line.id,next.s.id);
      section.transferMs=sum(parts,q=>q.durationMs);
      section.transferM=clean(sum(parts,q=>routeMetres([q.a,q.b])+Math.abs(q.toM-q.fromM)));
      section.transferWalkM=clean(sum(parts,q=>routeMetres([q.a,q.b])));
      section.lifts=parts.filter(q=>q.kind==='lift').length;
      time+=section.transferMs;
    }
    sections.push(section);
  }
  const arrivalMs=time+exit.durationMs;
  return {startMs,arrivalMs,durationMs:arrivalMs-startMs,enterMs:entry.durationMs,enterM:clean(entry.distanceM),
    exitMs:exit.durationMs,exitM:clean(exit.distanceM),sections};
}

export function planMultiStationTrips(area,pin,startMs=phase){
  const lines=area.metro.lines.filter(l=>l.stations.some(s=>s.transfers?.length)).map(compileMetroLine);
  const index=new Map(),rows=[];
  for(const line of lines)for(const s of line.stations){
    assert.ok(!index.has(s.id));index.set(s.id,{line,s});
  }
  const metro=createRebuildMetro({pin,lines});
  for(const center of lines){
    const changes=center.stations.filter(s=>s.transfers?.length);
    if(changes.length<2)continue;
    const targets=new Set(changes.flatMap(s=>s.transfers.map(t=>t.lineId)));
    let best;
    // Select the strongest conservative saving across both directions.
    // Keep and report negative savings. A workable trip can be a detour.
    for(const [i,x] of changes.entries())for(const y of changes.slice(i+1)){
      if(x.hub&&x.hub===y.hub)continue;
      for(const a of x.transfers)for(const b of y.transfers){
        if(a.lineId===b.lineId)continue;
        const left=index.get(a.stationId),right=index.get(b.stationId);
        assert.ok(left?.line.id===a.lineId&&right?.line.id===b.lineId,'wrong target line');
        for(const origin of left.line.stations)for(const end of right.line.stations){
          if(origin===left.s||end===right.s)continue;
          const chord=routeMetres([origin.point,end.point]);
          if(chord<1)continue;
          const sequence=[index.get(origin.id),left,index.get(x.id),index.get(y.id),right,index.get(end.id)];
          const forward=schedule(sequence,metro,startMs),backward=schedule(sequence.toReversed(),metro,startMs);
          const directMs=Math.ceil(chord/1.4*1000);
          const gain=directMs-Math.max(forward.durationMs,backward.durationMs);
          if(!best||gain>best.gain)best={forward,backward,chordM:clean(chord),directMs,gain};
        }
      }
    }
    assert.ok(best,'missing distinct onward lines '+center.id);
    rows.push({district:area.district,center:center.id,name:center.name,stops:changes.length,
      targets:targets.size,...best});
  }
  return {rows,lines};
}

// Select the same actions as the passenger. Check the public action list,
// replay each server transition and verify that a resumed passenger still
// owns the original street anchor during the *second* interchange.
export async function replayMultiStationTrip(trip,{area,pin,lines,ground,clock}){
  const {sections}=trip,first=sections[0],last=sections.at(-1);
  assert.equal(sections.length,3);
  assert.equal(new Set(sections.map(s=>s.line)).size,3);
  const create=()=>createMetroHost({pin,lines,clock:clock.read,canTransfer:(l,s)=>ground.canTransfer(area,l,s)});
  let host=create();
  const read=()=>host.read(scope),foot=()=>ground.read(scope).point;
  function act(id,fields={}){
    const state=read();
    if(id!=='enter'&&id!=='ack')assert.ok(state.actions.some(a=>a.id===id&&!a.disabled),'unavailable action '+id);
    const result=host.act(scope,{id,seq:state.seq,...fields},foot());
    assert.ok(result.ok,id+' '+result.reason);
    return result;
  }
  const stop=(line,id)=>lines.find(l=>l.id===line).stations.find(s=>s.id===id);
  const origin=stop(first.line,first.from),end=stop(last.line,last.to);
  await ground.restore(scope,{credit:0,revision:1,pose:{pin,seq:1,motionMs:trip.startMs,
    scene:'street',point:origin.point,district:area.district}});
  const enter=act('enter',{lineId:first.line,stationId:first.from,exitId:first.from});
  assert.equal(enter.pose.proof.readyMs,trip.startMs+trip.enterMs);
  for(const [i,d] of sections.entries()){
    clock.advance(d.platformMs);
    assert.deepEqual(read().pose.point,stop(d.line,d.from).platform);
    if(read().pose.toId!==d.to)act('choose:'+d.to);
    const waiting=act('wait').pose;
    assert.equal(waiting.runId,d.runId);
    assert.equal(Math.max(d.platformMs,waiting.openMs),d.boardedMs);
    clock.advance(d.boardedMs);
    const booked=act('board').pose.trip;
    assert.equal(booked.vehicleId,d.vehicle);assert.equal(booked.runId,d.runId);
    assert.equal(booked.departMs,d.departMs);assert.equal(booked.arriveMs,d.arriveMs);
    clock.advance(d.alightMs-1);
    assert.ok(!read().actions.some(a=>a.id==='alight'&&!a.disabled));
    clock.advance(d.alightMs);
    const arrived=act('alight').pose;
    assert.equal(arrived.stationId,d.to);assert.deepEqual(arrived.point,stop(d.line,d.to).platform);
    if(!sections[i+1])continue;
    const next=sections[i+1],transition=act(d.actionId).pose;
    assert.equal(transition.stage,'transfer');
    assert.equal(transition.proof.readyMs,d.alightMs+d.transferMs);
    assert.equal(transition.proof.readyMs,next.platformMs);
    clock.advance(d.alightMs+Math.floor(d.transferMs/2));
    const position=read().pose,checkpoint=host.checkpoint(scope);
    assert.equal(checkpoint.anchor.stationId,first.from);
    assert.deepEqual(foot(),origin.point);
    host=create();
    await host.restore(scope,checkpoint,foot());
    assert.deepEqual(read().pose,position);
    clock.advance(next.platformMs-1);
    assert.equal(read().pose.remainingMs,1);
    assert.ok(!read().actions.length);
  }
  const exit=act('exit').pose;
  assert.equal(exit.proof.readyMs,trip.arrivalMs);
  clock.advance(trip.arrivalMs);
  const outside=read().pose;
  assert.equal(outside.stage,'outside');assert.deepEqual(outside.point,end.point);
  assert.ok(ground.land(scope,outside.point,outside),'unverified exit '+last.to);
  assert.deepEqual(foot(),end.point);
  assert.ok(act('ack').settled);
}

export async function auditMultiStationTrips(root,expected=null){
  const {pin,manifest}=readArtifact(root,expected);
  const view=await openMapSnapshot({pin,read:k=>readFileSync(join(root,k)),acceptCandidate:true});
  const original=nativeProjection(view).streets(expand(region(simulate(0)),0,()=>{}));
  const rows=[],stats={lines:0,journeys:0,rides:0,transfers:0,restores:0,shorterThanWalkLowerBound:0,
    maxInterchanges:0,byStops:{}};
  for(const r of manifest.districts){
    if(!r.summary.streets.multiTransferLines)continue;
    const area=await view.district(r.id),plans=planMultiStationTrips(area,pin);
    assert.equal(plans.rows.length,r.summary.streets.multiTransferLines,r.id);
    for(const row of plans.rows){
      for(const trip of [row.forward,row.backward]){
        let now=trip.startMs;
        const clock={read:()=>tick(now),advance:t=>{assert.ok(t>=now);now=t}};
        const ground=createPoseHost({pin,view,clock:clock.read,original,resumeOnly:true});
        await replayMultiStationTrip(trip,{area,pin,lines:plans.lines,ground,clock});
        stats.journeys++;stats.rides+=3;stats.transfers+=2;stats.restores+=2;
      }
      stats.lines++;stats.shorterThanWalkLowerBound+=Number(row.gain>0);
      stats.byStops[row.stops]=(stats.byStops[row.stops]??0)+1;
      stats.maxInterchanges=Math.max(stats.maxInterchanges,row.stops);
      rows.push(row);
    }
  }
  assert.ok(rows.length&&rows.length===manifest.summary.streets.multiTransferLines);
  readArtifact(root,pin);
  return {pin,mode:'offline-candidate',startMs:phase,stats,rows};
}

if(import.meta.main){
  const [root,out,expected]=process.argv.slice(2);
  const data=await auditMultiStationTrips(root,expected?JSON.parse(readFileSync(expected)):null);
  if(out)writeFileSync(out,JSON.stringify(data)+'\n',{flag:'wx'});
  console.log(JSON.stringify({pin:data.pin,...data.stats}));
}
