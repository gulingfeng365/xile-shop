// No sockets or remote data. Supply both journey pins to run the complete
// in-memory preview owner, including the 296-district door index and undo.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {Readable} from 'node:stream';
import {previewMap} from './preview.mjs';
import {readArtifact} from './artifact.mjs';
import {createMetroHost} from './metro-host.mjs';
import {metroLine} from './metro-plan.mjs';
import {mapFormat} from '../../../site/city2d-map-contract.js';
import {mapUpdate} from '../../../site/city2d-map-updates.js';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';

const {JOURNEY_CHILD:root,JOURNEY_CHILD_PIN:expected}=process.env;
const base=process.env.JOURNEY_PARENT??fileURLToPath(new URL('./candidate',import.meta.url));
const original=process.env.JOURNEY_PARENT_PIN??new URL('./review/evidence/pin.json',import.meta.url);
const json=file=>JSON.parse(readFileSync(file));

test('a withdrawn or absorbed train holds the whole swap even if its successor reuses every entrance',async()=>{
 const parent={...mapFormat,revision:'base',manifestDigest:'1'.repeat(64)};
 const child={...mapFormat,revision:'new',manifestDigest:'2'.repeat(64)};
 const district='test',directory={bytes:32,digest:'3'.repeat(64)};
 const branch=(id,y)=>metroLine(id,id,district,[0,96000].map((x,i)=>({
  id:id+'-'+i,name:id+'站'+i,point:[x,y-54],shaft:[x,y]})));
 const steady=branch('xlr-kept',200),withdrawn=branch('xlr-old',300),absorbed=branch('xlr-absorbed',400);
 const successor={...absorbed,id:'xlr-through-new'};
 const changes=[{kind:'line',id:successor.id,layer:'transit',
  after:{district,bounds:[0,0,96100,600],plots:['plot'],streets:[]}}];
 function snapshot(pin,lines){
  const ref={id:district,lines:lines.map(l=>l.id),digest:pin.manifestDigest};
  const stationReview=pin===parent?null:{parent,retired:[withdrawn.id],dirty:[district],changes,
    through:[{district,id:successor.id,members:[absorbed.id]}],addedPassages:[]};
  return {pin,manifest:{stationReview,directory,districts:[ref]},ref:()=>ref,districtAt:()=>district,
   lineDistrict:id=>ref.lines.includes(id)?district:null,lines,
   district:async()=>({district,metro:{lines}})};
 }
 const previous=snapshot(parent,[steady,withdrawn,absorbed]);
 const current=snapshot(child,[steady,successor]);
 const event=mapUpdate(parent,child,changes);
 for(const target of [withdrawn,absorbed,steady]){
  let live=previous,now=100000;
  const host=createMetroHost({pin:parent,resolveLine:id=>live.lines.find(q=>q.id===id),
   clock:()=>({motionMs:now,worldMs:now*50,rate:50,revision:1,paused:false,protocol:railMotionProtocol})});
  const read=()=>host.read('rider'),gate=target.stations[0];
  const act=(id,fields={})=>host.act('rider',{id,seq:read().seq,...fields},gate.point);
  now=act('enter',{lineId:target.id,stationId:gate.id}).pose.proof.readyMs;
  now=Math.max(now,act('wait').pose.openMs);
  const onboard=act('board');
  assert.equal(onboard.pose.stage,'ride');
  const swap=(next=current)=>host.stageMapChange({previous,current:next,event});
  if(target!==steady){
   await assert.rejects(swap(),/cannot preserve/);
   assert.deepEqual(read(),onboard);
   now=onboard.pose.trip.arriveMs+400;
   assert(act('alight').ok);
   now=act('exit').pose.proof.readyMs;
   const outside=read();
   assert.equal(outside.pose.stage,'outside');
   await assert.rejects(swap(),/cannot preserve/);
   assert.deepEqual(read(),outside);
   assert(host.act('rider',{id:'ack',seq:outside.seq},outside.pose.point).settled);
  }else{
   const changed=snapshot(child,[{...steady,headwayMs:240000},successor]);
   await assert.rejects(swap(changed),/cannot preserve/);
   assert.deepEqual(read(),onboard);
   const undeclared=snapshot(child,[steady,successor,branch('xlr-new',500)]);
   await assert.rejects(swap(undeclared),/cannot preserve/);
   assert.deepEqual(read(),onboard);
   const wrong=snapshot(child,[steady,successor]);
   wrong.manifest.directory={...directory,digest:'9'.repeat(64)};
   await assert.rejects(swap(wrong),/cannot preserve/);
   assert.deepEqual(read(),onboard);
  }
  const before=read(),stage=await swap();
  stage.commit();live=current;
  assert.equal(read().seq,before.seq+1);
  assert.equal(read().pose?.runId,before.pose?.runId);
  assert.deepEqual(read().pose?.point,before.pose?.point);
 }
});

if(root||expected)test('managed preview swaps and restores a reviewed network without losing the current train or the door index',async t=>{
 const parent=readArtifact(base,json(original)),child=readArtifact(root,json(expected));
 const review=child.manifest.stationReview;
 assert.deepEqual(review.parent,parent.pin);
 if(!review.through?.length)return t.skip('no through service in this review');
 let start;
 for(const row of parent.manifest.districts){
  if(!row.lines.some(id=>id.startsWith('xlu-')))continue;
  const area=child.district(row.id);
  for(const line of area.metro.lines.filter(l=>l.id.startsWith('xlu-'))){
   const gate=line.stations.find(s=>s.hub&&s.transfers?.some(t=>t.lineId.startsWith('xlu-')));
   if(gate){start={line,gate};break}
  }
  if(start)break;
 }
 const {line,gate}=start,link=gate.transfers.find(q=>q.lineId.startsWith('xlu-'));
 const action='transfer:'+link.lineId+':'+link.stationId;
 let now=72000;
 t.mock.method(Date,'now',()=>now);
 const db={prepare:sql=>({get:key=>sql.includes('anchor')?{start:72000}:{user_id:key}})};
 const service=await previewMap({TRIAL_DB:':memory:',TRIAL_MANAGED:'1',CITY_NATIONAL:'1',
   CITY_REBUILD_BUNDLE:base,CITY_REBUILD_START:gate.plotId},db);
 assert.deepEqual(service.pin(),parent.pin);
 const host='localhost',origin='http://'+host;
 async function api(actor,action='metro',body=null,pin=service.pin(),expected=200){
  const req=Readable.from(body?[Buffer.from(JSON.stringify(body))]:[]);
  Object.assign(req,{method:body?'POST':'GET',headers:{host,origin,'content-type':'application/json',
    'if-match':'"'+pin.manifestDigest+'"',cookie:'trial_id='+actor}});
  const path='/world63-map/'+pin.revision+'/scene/'+action;
  let code,result;
  await service.serve(req,{setHeader(){},writeHead(n){code=n},end(bytes){result=bytes}},new URL(path,origin));
  assert.equal(code,expected,actor+' '+action);
  return result?JSON.parse(result):null;
 }
 const enter={id:'enter',lineId:line.id,stationId:gate.id,seq:0};
 const lookup=()=>api('walker','search',{term:gate.plotId});
 const found=await lookup();
 assert.deepEqual(found.rows[0].point,gate.point);
 const pedestrian=await api('walker','pose');
 const lobby=await api('visitor','pose',{action:'enter',door:gate.plotId,points:[],pin:parent.pin,seq:0});
 assert.equal(lobby.pose.scene,'indoor');
 const first=await api('rider','metro',enter);
 now=first.pose.proof.readyMs;
 const wait=await api('rider','metro',{id:'wait',seq:first.seq});
 now=Math.max(wait.pose.openMs,now);
 const train=await api('rider','metro',{id:'board',seq:wait.seq});
 assert.equal(train.pose.stage,'ride');
 const change=review.changes;
 const undo=change.map(c=>({...c,before:c.after,after:c.before}));
 await service.replace(root,{previous:parent.pin,pin:child.pin,changes:change});
 assert.deepEqual(service.pin(),child.pin);
 await api('rider','metro',null,parent.pin,404);
 const aboard=await api('rider');
 assert.equal(aboard.seq,train.seq+1);
 assert.equal(aboard.pose.runId,train.pose.runId);
 assert.deepEqual(aboard.pose.point,train.pose.point);
 assert.equal(aboard.pose.trip.boardedMs,train.pose.trip.boardedMs);
 assert.equal((await api('rider','metro',{id:'alight',seq:train.seq})).reason,'out-of-date');
 assert.deepEqual((await lookup()).rows,found.rows);
 assert.deepEqual((await api('walker','pose')).pose.point,pedestrian.pose.point);
 const indoor=await api('visitor','pose');
 assert.deepEqual(indoor.pose.point,lobby.pose.point);
 assert.equal(indoor.pose.door,lobby.pose.door);
 const next=await api('transfer','metro',enter);
 now=next.pose.proof.readyMs;
 const startTransfer=await api('transfer','metro',{id:action,seq:next.seq});
 assert.equal(startTransfer.pose.stage,'transfer');
 await assert.rejects(service.replace(base,{previous:child.pin,pin:parent.pin,changes:undo}));
 assert.deepEqual(service.pin(),child.pin);
 assert.deepEqual((await api('transfer')).pose,startTransfer.pose);
 now=startTransfer.pose.proof.readyMs;
 const exit=await api('transfer','metro',{id:'exit',seq:startTransfer.seq});
 now=exit.pose.proof.readyMs;
 assert((await api('transfer','metro',{id:'ack',seq:exit.seq})).settled);
 const beforeUndo=await api('rider');
 await service.replace(base,{previous:child.pin,pin:parent.pin,changes:undo});
 assert.deepEqual(service.pin(),parent.pin);
 assert.deepEqual((await lookup()).rows,found.rows);
 assert.deepEqual((await api('visitor','pose')).pose.point,lobby.pose.point);
 const restored=await api('rider');
 assert.equal(restored.pose.runId,beforeUndo.pose.runId);
 assert.deepEqual(restored.pose.point,beforeUndo.pose.point);
 assert.deepEqual((await api('transfer','pose')).pose.point,gate.point);
 t.diagnostic(JSON.stringify({from:parent.pin.revision,to:child.pin.revision,retained:line.id,
  districts:review.dirty.length,transfer:link.lineId,rollback:true}));
});
