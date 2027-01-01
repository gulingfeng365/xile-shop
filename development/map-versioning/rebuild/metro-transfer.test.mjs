// Isolated transport owner, directional street registry and dual-phase clock.
// No live accounts, network, deployment credentials or mutable map pointer.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mapFormat,routeMetres} from '../../../site/city2d-map-contract.js';
import {mapUpdate} from '../../../site/city2d-map-updates.js';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';
import {compileMetroLine,createRebuildMetro,metroConcourse,transferAction} from '../../../site/city2d-rebuild-metro.js';
import {createMetroSession} from '../../../site/city2d-rebuild-metro-session.js';
import {planItinerary} from '../../../site/city2d-rebuild-itinerary.js';
import {createMetroHost} from './metro-host.mjs';
import {replay} from './itinerary-audit.mjs';

const pin={...mapFormat,revision:'transfer-test',manifestDigest:'a'.repeat(64)};
const scope='measured-transfer';
function branch(id,start,depthM=18){
 const name=id.slice(0,1)+'线';
 const stations=[0,1,2].map(k=>{
  const x=(start+1000*k)*24;
  const shaft=[x,800],point=[x,746],platform=[x,896];
  const gate={id:id+'-'+k,name:name+(1+k)+'站',trackIndex:k,shaft,point,platform,depthM};
  if(depthM>=30)return {...gate,galleryDepthM:depthM-6,access:[point,shaft,[x+336,896],platform]};
  return {...gate,access:[point,shaft,platform]};
 });
 return {id,name,mode:'地铁',district:'test',stations,track:stations.map(s=>[s.platform[0],946.4])};
}
function connect(line,i,other,j){
 const tag=(l,k)=>({lineId:l.id,lineName:l.name,stationId:l.stations[k].id,
  stationName:l.stations[k].name,shaft:[...l.stations[k].shaft],viaM:12});
 (line.stations[i].transfers??=[]).push(tag(other,j));
 (other.stations[j].transfers??=[]).push(tag(line,i));
}
function network(){
 const a=branch('A',100,30),b=branch('B'+'x'.repeat(145),200),c=branch('C',1100,42);
 connect(a,1,b,1);
 connect(a,2,c,1);
 return [a,b,c];
}
function detour(s,t,via){
 s.transfers[0].via=structuredClone(via);
 t.transfers[0].via=structuredClone(via.toReversed());
}

function world(lines=network(),options={}){
 const clock={motionMs:0,worldMs:100,rate:50,paused:false,revision:1,protocol:railMotionProtocol};
 const advance=ms=>{assert(ms>=clock.motionMs);clock.worldMs+=50*(ms-clock.motionMs);clock.motionMs=ms};
 const setup=()=>createMetroHost({pin,clock:()=>clock,lines,...options});
 let host=setup(),foot=lines[0].stations[0].point;
 const read=()=>host.read(scope);
 const act=request=>host.act(scope,request,foot);
 const run=(id,fields={})=>{
  const result=act({id,seq:read().seq,...fields});
  assert(result.ok,id+' '+result.reason);
  return result;
 };
 const issue=()=>host.checkpoint(scope);
 const resume=async(entry=issue())=>{
  const next=setup();
  await next.restore(scope,entry,foot);
  host=next;
  return read();
 };
 function station(line,s){
  foot=s.point;
  const start=run('enter',{lineId:line.id,stationId:s.id});
  advance(start.pose.proof.readyMs);
  return read();
 }
 function ride(s){
  if(read().pose.toId!==s.id)run('choose:'+s.id);
  const waiting=run('wait');
  advance(Math.max(clock.motionMs,waiting.pose.openMs));
  const trip=run('board');
  advance(trip.pose.trip.arriveMs+400);
  return run('alight');
 }
 return {clock,advance,read,act,run,issue,resume,station,ride,foot:p=>foot=p,host:()=>host};
}

test('two interchanges on a single line use measured routes in both directions and distinct lift phases',()=>{
 const lines=network(),[a,b,c]=lines;
 const runtime=createRebuildMetro({pin,clock:()=>({motionMs:0,paused:false,protocol:railMotionProtocol}),lines});
 for(const [i,target] of [[1,b],[2,c]]){
  const s=a.stations[i],t=target.stations[1];
  const left=runtime.access(a.id,s.id),right=runtime.access(target.id,t.id);
  const forward=metroConcourse(left,right),back=metroConcourse(right,left);
  assert.equal(forward.length,back.length);
  assert.equal(forward.filter(step=>step.kind==='lift').length,i===1?3:4);
  assert.deepEqual(forward[0].a,s.platform);
  assert.deepEqual(forward.at(-1).b,t.platform);
  for(const [k,step] of forward.entries()){
   const reverse=back.at(-1-k);
   assert.deepEqual(step.a,reverse.b);assert.deepEqual(step.b,reverse.a);
   assert.equal(step.fromM,reverse.toM);assert.equal(step.toM,reverse.fromM);
   assert.equal(step.durationMs,reverse.durationMs);
   assert(Math.min(step.fromM,step.toM)>=12);
   if(k){
    assert.equal(forward[k-1].toM,step.fromM);
    assert.deepEqual(forward[k-1].b,step.a);
   }
   if(step.kind==='lift')assert.equal(step.durationMs,4000+500*Math.abs(step.toM-step.fromM));
   else assert.equal(step.durationMs,Math.ceil(routeMetres([step.a,step.b])/1.4*1000));
  }
  assert.equal(forward.filter(step=>step.fromM===12&&step.kind==='walking').length,i===1?1:0);
  const w=world(lines);
  w.station(a,a.stations[0]);w.ride(s);
  const action=w.read().actions.find(r=>r.targetLineId===target.id);
  assert.equal(action.id,transferAction(target.id,t.id));
  const switched=w.run(action.id);
  const {proof}=switched.pose;
  assert.equal(proof.readyMs-proof.startedMs,forward.reduce((n,s)=>n+s.durationMs,0));
  assert.deepEqual(switched.pose.point,s.platform);
  let now=proof.startedMs;
  for(const segment of forward){
   w.advance(now+Math.floor(segment.durationMs/2));
   const p=w.read().pose;
   assert.equal(p.stage,'transfer');assert.equal(p.status,segment.kind);
   assert.equal(p.remainingMs,proof.readyMs-w.clock.motionMs);
   if(p.status==='lift'){
    assert.deepEqual(p.point,segment.a);
    assert.equal(p.depthM,(segment.fromM+segment.toM)/2);
   }else assert.equal(p.depthM,segment.fromM);
   w.advance(now+=segment.durationMs);
   assert.deepEqual(w.read().pose.point,segment.b);
  }
  assert.equal(w.read().pose.stage,'platform');
  assert.equal(w.read().pose.lineId,target.id);
  assert.equal(w.read().pose.runId,null);
  assert.equal(w.act({id:'board',seq:w.read().seq}).reason,'action-unavailable');
  const reverse=w.run(transferAction(a.id,s.id));
  w.advance(reverse.pose.proof.readyMs);
  assert.deepEqual(w.read().pose.point,s.platform);
 }
});

test('restart, clock freeze, stale action, tampering and original ground acknowledgment',async()=>{
 const lines=network(),[a,b]=lines,t=b.stations[1],w=world(lines);
 w.station(a,a.stations[0]);w.ride(a.stations[1]);
 const request={id:transferAction(b.id,t.id),seq:w.read().seq};
 assert(request.id.length>264);
 for(const key of ['proof','readyMs','point','stationId','seq2','motionMs'])
  assert.equal(w.act({...request,[key]:42}).reason,'invalid-request');
 assert.equal(w.host().act(scope,request,t.point).reason,'foot-required');
 const start=w.act(request);
 assert(start.ok);
 assert.equal(w.act(request).reason,'out-of-date');
 const saved=w.issue();
 assert.equal(saved.anchor.lineId,a.id);
 assert.equal(saved.anchor.exitId,a.stations[0].id);
 assert.equal(saved.saved.proof.fromLineId,a.id);
 assert.equal(saved.saved.proof.lineId,b.id);
 assert(!('point' in saved.saved.proof));
 w.advance(start.pose.proof.startedMs+1000);
 w.clock.paused=true;w.clock.rate=0;
 const pause=w.read();
 assert.equal(pause.pose.blocked,'paused');
 assert.equal(w.act({id:'wait',seq:pause.seq}).reason,'paused');
 assert.deepEqual((await w.resume()).pose,pause.pose);
 for(const alter of [
   e=>{e.saved.proof.readyMs--},e=>{e.saved.proof.startedMs++},e=>{e.saved.proof.viaM=10},
   e=>{e.saved.proof.revision='invalid'},e=>{e.saved.proof.fromLineId=b.id},
   e=>{e.saved.proof.fromStationId=a.stations[0].id},e=>{e.saved.stationId=a.stations[0].id},
   e=>{e.saved.runId='made-up'},e=>{e.saved.stage='platform'},e=>{delete e.anchor},
   e=>{e.anchor.exitId=t.id},e=>{e.anchor.stationId=t.id}
 ]){
  const corrupt=structuredClone(saved);alter(corrupt);
  await assert.rejects(w.resume(corrupt));
 }
 w.clock.paused=false;w.clock.rate=50;w.clock.revision++;
 w.advance(start.pose.proof.readyMs-1);
 const last=await w.resume(saved);
 assert.equal(last.pose.remainingMs,1);
 assert.deepEqual(last.actions,[]);
 for(const id of ['wait','board','alight','exit','ack',request.id])assert.equal(w.act({id,seq:last.seq}).ok,false);
 w.advance(start.pose.proof.readyMs);
 const arrived=await w.resume(saved);
 assert.equal(arrived.pose.stage,'platform');
 assert.deepEqual(arrived.pose.point,t.platform);
 w.ride(b.stations[2]);
 assert.deepEqual((await w.resume()).pose.point,b.stations[2].platform);
 const leaving=w.run('exit');
 w.advance(leaving.pose.proof.readyMs);
 const outside=await w.resume();
 assert.equal(outside.pose.stage,'outside');
 assert.equal(w.act({id:'ack',seq:outside.seq}).reason,'ground-unconfirmed');
 w.foot(b.stations[2].point);
 assert(w.run('ack').settled);
 assert(!w.issue().anchor);
});

test('a transfer follows every reviewed bend in both directions, including reloads at a turn',async()=>{
 const lines=network(),[a,b]=lines,s=a.stations[1],t=b.stations[1];
 const via=[[s.shaft[0]+600,1160],[t.shaft[0]-600,1160]];
 detour(s,t,via);
 const api=createRebuildMetro({pin,lines,clock:()=>null});
 const left=api.access(a.id,s.id),right=api.access(b.id,t.id);
 const path=[s.shaft,...via,t.shaft];
 const steps=metroConcourse(left,right),back=metroConcourse(right,left);
 const inside=steps.filter(q=>q.fromM===12&&q.kind==='walking');
 assert.deepEqual(inside.map(q=>q.b),path.slice(1));
 for(const [i,p] of steps.entries()){
  const other=back.at(-1-i);
  assert.deepEqual(other.a,p.b);assert.deepEqual(other.b,p.a);
  assert.equal(other.durationMs,p.durationMs);
  if(p.kind==='walking')assert.equal(p.durationMs,Math.ceil(routeMetres([p.a,p.b])/1.4*1000));
 }
 const w=world(lines);
 w.station(a,s);
 const client=createMetroSession({pin,lines,now:()=>w.clock.motionMs,clock:()=>w.clock,act:w.act,read:w.read});
 assert(await client.sync());
 assert(await client.act(transferAction(b.id,t.id)));
 const saved=w.issue(),proof=saved.saved.proof;
 assert.equal(proof.readyMs-proof.startedMs,steps.reduce((sum,q)=>sum+q.durationMs,0));
 assert(!('via' in proof));
 const forged=structuredClone(saved);
 forged.saved.proof.readyMs+=Math.ceil(routeMetres([s.shaft,t.shaft])/1.4*1000)-
  inside.reduce((sum,q)=>sum+q.durationMs,0);
 await assert.rejects(w.resume(forged));
 for(const step of steps){
  w.advance(w.clock.motionMs+step.durationMs);
  if(!inside.includes(step))continue;
  assert.deepEqual((await w.resume(saved)).pose.point,step.b);
  assert.equal(w.read().pose.depthM,12);
  assert(await client.sync());
  assert.deepEqual(client.pose().point,step.b);
 }
 s.transfers[0].via[0][0]++;
 assert.deepEqual(metroConcourse(left,right)[steps.indexOf(inside[0])].b,via[0]);
 assert(Object.isFrozen(inside[0].b));
});

test('reject one-way bends, shortcuts, loops, excessive lengths and malformed link geometry',()=>{
 for(const alter of [
  (s,t)=>{delete t.transfers[0].via},
  (s,t)=>{t.transfers[0].via.reverse()},
  (s,t)=>{t.transfers[0].via[0][1]++},
  (s,t)=>detour(s,t,[s.shaft]),
  (s,t)=>detour(s,t,[t.shaft]),
  (s,t)=>detour(s,t,[[27100,860],[27100,860]]),
  (s,t)=>detour(s,t,[[28000,800],[27600,800]]),
  (s,t)=>detour(s,t,[[28200,1400],[27000,1400],[28200,200]]),
  (s,t)=>detour(s,t,[[27600,5000]])
 ]){
  const lines=network(),[a,b]=lines,s=a.stations[1],t=b.stations[1];
  detour(s,t,[[27000,1160],[28200,1160]]);
  alter(s,t);
  const w=world(lines);
  w.station(a,s);
  assert(!w.read().actions.some(q=>q.id.startsWith('transfer:')));
  assert.equal(w.act({id:transferAction(b.id,t.id),seq:w.read().seq}).reason,'action-unavailable');
 }
 const lines=network(),[a,,c]=lines;
 detour(a.stations[2],c.stations[1],[[50000,900]]);
 const w=world(lines);
 w.station(a,a.stations[2]);
 assert(!w.read().actions.some(q=>q.id.startsWith('transfer:')));
 for(const via of [null,'bad',Array(1),[[1]],[[1,NaN]],[[1,Infinity]],Array(17).fill([0,0])]){
  const [a]=network();a.stations[1].transfers[0].via=via;
  assert.throws(()=>compileMetroLine(a));
 }
});

test('a map amendment and its undo keep the same detour, clock and entrance throughout the transfer',async()=>{
 const lines=network(),[a,b]=lines,s=a.stations[1],t=b.stations[1];
 detour(s,t,[[27000,1160],[28200,1160]]);
 const w=world(lines);
 w.station(a,a.stations[0]);w.ride(s);
 const start=w.run(transferAction(b.id,t.id)),{proof}=start.pose;
 w.advance(proof.startedMs+Math.floor((proof.readyMs-proof.startedMs)/2));
 const initial=w.read(),anchor=w.issue().anchor;
 const next={...pin,revision:'transfer-amended',manifestDigest:'b'.repeat(64)};
 const changes=[{kind:'building',id:'home',layer:'buildings',
   before:{district:'test',bounds:[0,0,75,144],plots:['home'],streets:['road']},
   after:{district:'test',bounds:[0,0,75,155],plots:['home'],streets:['road']}}];
 function snapshot(p,tracks=lines){
  const ref={id:'test',digest:p.manifestDigest,lines:tracks.map(l=>l.id)};
  const amendment=p===next?{parent:pin,changes}:null;
  return {pin:p,ref:()=>ref,manifest:{districts:[ref],amendment},district:async()=>({metro:{lines:tracks}})};
 }
 const bad=structuredClone(lines);
 bad[0].stations[1].transfers[0].via[0][1]++;
 await assert.rejects(w.host().stageMapChange({previous:snapshot(pin),current:snapshot(next,bad),
   event:mapUpdate(pin,next,changes)}),/cannot preserve/);
 assert.deepEqual(w.read(),initial);
 for(const [old,now] of [[pin,next],[next,pin]]){
  const seq=w.read().seq;
  const stage=await w.host().stageMapChange({previous:snapshot(old),current:snapshot(now),
   event:mapUpdate(old,now,changes)});
  assert.equal(w.read().reason,'map-update-pending');
  stage.commit();
  const state=w.read();
  assert.equal(state.seq,seq+1);
  assert.deepEqual(state.pose,{...initial.pose,proof:{...proof,revision:now.revision,manifestDigest:now.manifestDigest}});
  assert.deepEqual(w.issue().anchor,anchor);
  assert.equal(w.act({id:'wait',seq}).reason,'out-of-date');
 }
 w.advance(proof.readyMs);
 assert.deepEqual(w.read().pose.point,t.platform);
 assert.equal(w.read().pose.stage,'platform');
});

test('asymmetric, missing, wrong-district and physically blocked endpoints cannot grant a change',()=>{
 for(const mutate of [
  (a,b)=>{delete b.stations[1].transfers},(a,b)=>{b.district='other'},
  (a,b)=>{b.stations[1].transfers[0].shaft[0]++},(a,b)=>{b.name='other'},
  (a,b)=>{b.stations[1].name='other'},(a,b)=>{b.stations[1].access=null}
 ]){
  const lines=network(),[a,b]=lines;mutate(a,b);
  const w=world(lines);
  w.station(a,a.stations[1]);
  assert(!w.read().actions.some(q=>q.id.startsWith('transfer:')));
  assert.equal(w.act({id:transferAction(b.id,b.stations[1].id),seq:w.read().seq}).reason,'action-unavailable');
 }
 const lines=network(),[a,b]=lines;
 for(const denied of [a.id,b.id]){
  const w=world(lines,{canTransfer:l=>l.id!==denied});
  w.station(a,a.stations[1]);
  assert(!w.read().actions.some(q=>q.id.startsWith('transfer:')));
 }
 const bad=network();bad[0].stations[1].transfers[0].viaM=9;
 assert.throws(()=>compileMetroLine(bad[0]));
});

test('client mirrors timed station changes and rejects fabricated progress; planner replays a three-line journey',async()=>{
 const lines=network(),[a,b,c]=lines;
 detour(a.stations[1],b.stations[1],[[27000,1160],[28200,1160]]);
 const w=world(lines);
 w.station(a,a.stations[1]);
 let forge=false;
 const client=createMetroSession({pin,lines,now:()=>w.clock.motionMs,clock:()=>w.clock,act:w.act,
  read:()=>{const r=structuredClone(w.read());if(forge)r.pose.remainingMs--;return r}});
 assert(await client.sync());
 assert(await client.act(transferAction(b.id,b.stations[1].id)));
 assert.equal(client.pose().stage,'transfer');
 w.advance(w.clock.motionMs+2000);
 assert.deepEqual(client.step().point,w.read().pose.point);
 forge=true;
 assert.equal(await client.sync(),false);
 forge=false;
 assert(await client.sync());
 const start=client.pose();
 w.advance(start.proof.readyMs);
 assert(await client.sync());
 assert.equal(client.pose().stage,'platform');
 assert.equal(client.pose().lineId,b.id);

 const roster=lines.map(compileMetroLine),origin=b.stations[0],dest=c.stations[2];
 const ground={walk:(p,q)=>p.every((x,i)=>x===q[i])?{points:[p],distanceM:0,streets:[]}:null};
 const metro=createRebuildMetro({pin,lines:roster,clock:()=>w.clock});
 const plan=planItinerary({pin,from:origin,to:dest,metro,lines:roster,ground,requireMetro:true});
 assert.equal(plan.transfers,2);
 const changes=plan.legs.filter(q=>q.kind==='transfer');
 assert.equal(changes.length,2);
 assert(changes.every(q=>q.actionId&&q.viaM===12&&q.liftM>0&&q.outdoorM===0));
 assert.deepEqual(changes[0].segments.filter(q=>q.kind==='walking'&&q.fromM===12).map(q=>q.b),
   [[28200,1160],[27000,1160],a.stations[1].shaft]);
 assert.deepEqual(plan.legs.filter(q=>q.kind==='ride').map(q=>q.lineId),[b.id,a.id,c.id]);
 replay(plan,roster,ground);
});

test('the client needs a live host option even when the map still shows the passage',async()=>{
 const lines=network(),[a,b]=lines;
 const w=world(lines,{canTransfer:l=>l.id!==b.id});
 w.station(a,a.stations[1]);
 const client=createMetroSession({pin,lines,now:()=>w.clock.motionMs,clock:()=>w.clock,act:w.act,read:w.read});
 assert(await client.sync());
 assert(!client.actions().some(q=>q.id.startsWith('transfer:')));
 assert.equal(await client.act(transferAction(b.id,b.stations[1].id)),false);
});

test('one platform offers two independently verifiable neighbouring lines without treating secondary doors as stations',async()=>{
 const lines=network(),[a,b,c]=lines;
 connect(a,1,c,0);
 const stop=a.stations[1],other=[b.stations[1],c.stations[0]];
 const point=[stop.point[0]+960,stop.point[1]],shaft=[stop.shaft[0]+960,stop.shaft[1]];
 stop.exits=[{id:'side',name:'二号口',point,shaft,depthM:stop.depthM,galleryDepthM:12,
  platform:stop.platform,access:[point,shaft,stop.shaft,stop.platform]}];
 const w=world(lines);
 w.foot(point);
 const enter=w.run('enter',{lineId:a.id,stationId:stop.id,exitId:'side'});
 w.advance(enter.pose.proof.readyMs);
 const client=createMetroSession({pin,lines,now:()=>w.clock.motionMs,clock:()=>w.clock,act:w.act,read:w.read});
 assert(await client.sync());
 for(const [i,target] of [c,b].entries()){
  const actions=client.actions().filter(a=>a.id.startsWith('transfer:'));
  assert.equal(actions.length,2);
  assert.deepEqual(actions.map(q=>q.targetStationId),other.map(q=>q.id));
  assert.equal(await client.act('transfer:'+target.id+':side'),false);
  const chosen=actions.find(q=>q.targetLineId===target.id);
  assert(await client.act(chosen.id));
  assert.equal(w.issue().anchor.exitId,'side');
  w.advance(client.pose().proof.readyMs);
  assert(await client.sync());
  assert.equal(client.pose().stationId,other[1-i].id);
  assert.equal(client.pose().lineId,target.id);
  assert.deepEqual(client.pose().point,other[1-i].platform);
  assert(await client.act(transferAction(a.id,stop.id)));
  w.advance(client.pose().proof.readyMs);
  assert(await client.sync());
  assert.equal(client.pose().stationId,stop.id);
  assert.deepEqual(client.pose().point,stop.platform);
 }
});
