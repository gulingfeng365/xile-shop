// Optional all-district replay. The signed candidate path uses independently
// supplied pin bytes. Trial geometry + a public survey have no release status.
import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {openMapSnapshot} from '../../../site/city2d-map-reader.js';
import {routeMetres} from '../../../site/city2d-map-contract.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {compileMetroLine,transferAction} from '../../../site/city2d-rebuild-metro.js';
import {nativeProjection} from '../../../site/city2d-rebuild-native.js';
import {region,simulate} from '../../../site/city2d-region.js';
import {expand} from '../../../site/city2d-roam.js';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';
import {createPoseHost} from './pose-host.mjs';
import {createMetroHost} from './metro-host.mjs';

const {JOURNEY_CHILD:root,JOURNEY_CHILD_PIN:expected,TRANSFER_GEOMETRY:trial,TRANSFER_LINKS:survey}=process.env;
const scope='a'.repeat(64);
const json=name=>JSON.parse(readFileSync(name));
const tick=ms=>({worldMs:100000+ms*50,motionMs:ms,revision:1,protocol:railMotionProtocol,rate:50,paused:false});
async function snapshot(root,expected){
 const pin=json(expected),read=k=>readFileSync(join(root,k));
 assert.deepEqual(json(join(root,'pin.json')),pin);
 return openMapSnapshot({pin,read,acceptCandidate:true});
}
function proposed(district,links){
 const raw=json(join(trial,district+'.json'));
 assert.equal(raw.district,district);
 const nodes=new Map(raw.metro.lines.flatMap(line=>line.stations.map(s=>[s.id,{s,line}])));
 for(const {a,b,viaM,via} of links)for(const [first,second] of [[a,b],[b,a]]){
  const {s}=nodes.get(first),{s:other,line}=nodes.get(second);
  (s.transfers??=[]).push({lineId:line.id,lineName:line.name,stationId:other.id,
    stationName:other.name,shaft:other.shaft,viaM,...(via?{via:first===a?via:via.toReversed()}:{})});
 }
 return openDistrict(raw);
}

// Independently measure each public station approach and the surveyed
// bends, including the change of lifts inside a deep gallery station.
function timing(station,stop,via){
 const walk=(a,b)=>Math.ceil(routeMetres([a,b])/1.4*1000);
 const lift=dz=>4000+Math.ceil(dz/2*1000);
 function approach(s){
  const gate=s.access.findIndex(([x,y])=>x===s.shaft[0]&&y===s.shaft[1]);
  assert(gate>=0);
  let ms=s.galleryDepthM?lift(s.depthM-s.galleryDepthM)+lift(s.galleryDepthM-12):lift(s.depthM-12);
  for(let i=gate+1;i<s.access.length;i++)ms+=walk(s.access[i-1],s.access[i]);
  return ms;
 }
 const samples=[];
 let point=station.shaft,ms=approach(station);
 for(const bend of via){
  ms+=walk(point,bend);
  samples.push({ms,bend});
  point=bend;
 }
 return {samples,duration:ms+walk(point,stop.shaft)+approach(stop)};
}

test('a bent interchange includes both deep lift stages and the walk from the public shaft',()=>{
 const a={depthM:30,galleryDepthM:18,shaft:[0,0],access:[[-24,0],[0,0],[0,-336]]};
 const b={depthM:24,shaft:[336,336],access:[[336,336]]};
 const corner=[336,0];
 // At 24 units per metre each 14 m leg takes ten seconds. Each change
 // of lift adds a four-second door cycle, including the gallery change.
 assert.deepEqual(timing(a,b,[corner]),{samples:[{ms:37000,bend:corner}],duration:57000});
 assert.deepEqual(timing(b,a,[corner]),{samples:[{ms:20000,bend:corner}],duration:57000});
});

async function direction({view,area,lookup,original},line,station,target,stop){
 const {pin}=view;
 let now=2000000;
 const clock=()=>tick(now);
 const from=line.stations[line.stations.indexOf(station)===0?1:0];
 const to=target.stations[target.stations.indexOf(stop)===0?1:0];
 const entry=from.exits[0]??from,final=to.exits[0]??to;
 const ground=createPoseHost({pin,view,clock,original,resumeOnly:true});
 const create=()=>createMetroHost({pin,clock,resolveLine:lookup,
  canTransfer:(l,s)=>ground.canTransfer(area,l,s)});
 let host=create();
 const read=()=>host.read(scope);
 function act(id,details={}){
  const r=host.act(scope,{id,seq:read().seq,...details},ground.read(scope).point);
  assert.ok(r.ok,station.id+' '+id+' '+r.reason);
  return r;
 }
 function travel(l,to){
  if(read().pose.toId!==to.id)act('choose:'+to.id);
  const wait=act('wait');
  assert(wait.pose.openMs-now<=Math.ceil(l.cycleMs/l.vehicles.length));
  now=Math.max(now,wait.pose.openMs);
  const trip=act('board').pose.trip;
  now=trip.arriveMs+400;
  const end=act('alight');
  assert.equal(end.pose.stationId,to.id);
 }
 await ground.restore(scope,{credit:0,revision:1,pose:{pin,seq:1,motionMs:now,
  scene:'street',point:entry.point,district:area.district}});
 const admitted=act('enter',{lineId:line.id,stationId:from.id,exitId:entry.id});
 now=admitted.pose.proof.readyMs;
 travel(line,station);
 const action=transferAction(target.id,stop.id);
 const transition=act(action);
 const {proof}=transition.pose;
 assert.equal(transition.pose.stage,'transfer');
 assert.deepEqual(transition.pose.point,station.platform);
 const duration=proof.readyMs-now;
 const link=station.transfers.find(t=>t.lineId===target.id&&t.stationId===stop.id);
 const {samples,duration:measured}=timing(station,stop,link.via??[]);
 assert.equal(duration,measured);
 samples.push({ms:Math.floor(duration/2)});
 for(const {ms,bend} of samples.sort((a,b)=>a.ms-b.ms)){
  now=proof.startedMs+ms;
  const observed=read(),checkpoint=host.checkpoint(scope);
  if(bend){
   assert.equal(observed.pose.depthM,12);
   assert.deepEqual(observed.pose.point,bend);
  }
  host=create();
  await host.restore(scope,checkpoint,ground.read(scope).point);
  assert.deepEqual(read().pose,observed.pose);
  assert.deepEqual(ground.read(scope).point,entry.point);
 }
 now=proof.readyMs-1;
 assert.equal(read().pose.remainingMs,1);
 assert.equal(host.act(scope,{id:'board',seq:transition.seq},entry.point).ok,false);
 now++;
 assert.equal(read().pose.stage,'platform');
 assert.deepEqual(read().pose.point,stop.platform);
 travel(target,to);
 const leaving=act(final===to?'exit':'exit:'+final.id);
 now=leaving.pose.proof.readyMs;
 const outside=read().pose;
 assert.equal(outside.stage,'outside');
 assert.deepEqual(outside.point,final.point);
 assert(ground.land(scope,outside.point,outside),'unverified exit '+final.id);
 assert(act('ack').settled);
 return {duration,secondary:Number(final!==to)+Number(entry!==from)};
}

if(root||expected||trial||survey)test('all reviewed interchange directions board both trains, resume midway and exit through real public lobbies',async t=>{
 assert(!(trial&&root));
 const source=trial?await snapshot(fileURLToPath(new URL('./candidate',import.meta.url)),
   new URL('./review/evidence/pin.json',import.meta.url)):await snapshot(root,expected);
 const proposal=trial?json(survey):null;
 const pin=trial?{...source.pin,revision:'isolated-geometry',manifestDigest:'d'.repeat(64)}:source.pin;
 const original=nativeProjection(source).streets(expand(region(simulate(0)),0,()=>{}));
 const counts={districts:0,served:0,directions:0,links:0,stationKeys:0,multiStationLines:0,
   secondaryEntriesOrExits:0,maxMs:0,terminalDirections:0,bentDirections:0,turns:0};
 const seen=new Set(),pairs=new Set(),served=new Map();
 for(const {id} of source.manifest.districts){
  counts.districts++;
  const rows=proposal?.districts[id].links;
  if(rows&&!rows.length)continue;
  const area=trial?proposed(id,rows):await source.district(id);
  const lines=new Map((area.metro?.lines??[]).map(l=>[l.id,l]));
  const cache=new Map();
  function lookup(key){
   if(!lines.has(key))return null;
   if(!cache.has(key))cache.set(key,compileMetroLine(lines.get(key)));
   return cache.get(key);
  }
  const view=trial?{...source,pin,lineDistrict:key=>lines.has(key)?id:null,cached:key=>key===id?area:null,
    district:key=>{assert.equal(key,id);return area}}:source;
  const before=counts.directions;
  for(const raw of lines.values())for(const s of raw.stations)for(const target of s.transfers??[]){
   const l=lookup(raw.id),station=l.stations.find(q=>q.id===s.id);
   const other=lookup(target.lineId),stop=other.stations.find(q=>q.id===target.stationId);
   assert(stop&&other.id!==l.id&&view.lineDistrict(other.id)===id&&view.lineDistrict(l.id)===id);
   assert.equal(1,stop.transfers.filter(q=>q.lineId===l.id&&q.stationId===s.id).length);
   const key=JSON.stringify([id,raw.id,s.id]),pair=JSON.stringify([key,JSON.stringify([id,other.id,stop.id])].sort());
   seen.add(key);pairs.add(pair);
   if(!served.has(l.id))served.set(l.id,new Set());
   served.get(l.id).add(s.id);
   const {duration,secondary}=await direction({view,area,lookup,original},l,station,other,stop);
   counts.maxMs=Math.max(counts.maxMs,duration);
   counts.secondaryEntriesOrExits+=secondary;
   if(target.via?.length){counts.bentDirections++;counts.turns+=target.via.length}
   if([l,other].some(line=>line.id.startsWith('xlt-')))counts.terminalDirections++;
   counts.directions++;
  }
  if(counts.directions!==before)counts.served++;
 }
 counts.links=pairs.size;counts.stationKeys=seen.size;
 counts.multiStationLines=[...served.values()].filter(q=>q.size>=2).length;
 assert.equal(counts.districts,296);
 assert.equal(counts.directions,counts.links*2);
 if(proposal)assert.equal(counts.links,proposal.stats.links);
 assert(counts.links&&counts.multiStationLines);
 t.diagnostic(JSON.stringify({revision:pin.revision,...counts}));
});
