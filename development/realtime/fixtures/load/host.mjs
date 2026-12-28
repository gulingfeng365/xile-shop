// Synthetic, bounded road / plaza surfaces for load isolation. Movement
// uses the production gait and road acceleration; obstacles, fare changes
// and physics are checked separately on the R849 map, not inferred here.
import {streetMotion} from '../../../../site/city2d-steering.js';
import {Route} from '../../src/route.mjs';
import {Region} from '../../src/region.mjs';
import {regionalView,countVisible} from '../../src/interest.mjs';
import {regionKey} from '../../src/access.mjs';
import {walkingRules} from '../../src/foot.mjs';
import {FootSteps} from '../../src/step.mjs';
import {DriveSteps} from '../../src/driving.mjs';
import {membershipBatch} from '../../src/worker.mjs';
import {Checkpoints} from '../../src/checkpoints.mjs';
import {Handoff} from '../../src/handoff.mjs';
import {temporaryFence} from '../fence.mjs';
import {temporaryStore} from '../position-store.mjs';
import {member,testMap as bounds} from '../connection.mjs';
import {code,index,slots,roleAt,mode,location,now,metrics,phaseList,wave} from './scenarios.mjs';

const speed=160;
const platform={formal:false,special:true,fits:()=>true,maxPace:360};
const walking=walkingRules({world:{},bounds,body:()=>platform,permission:p=>p.allowed,bodies:()=>[],canEnter:()=>true});
function road(c,controls,ms,at){
 const p=c.actor;
 const {speed:next,distance}=streetMotion(p.speed,ms/1000,{strength:Math.abs(controls.throttle),target:null},
  controls.brake,speed,310,0);
 const x=p.x+Math.sign(controls.throttle)*distance;
 // Owner of the synthetic test track bounds the scripted manoeuvre.
 const center=(Math.floor(p.x/bounds.cell)+.5)*bounds.cell;
 const within=Math.min(center+2400,Math.max(center-2400,x));
 return {world:p.world,epoch:p.epoch,trip:p.trip,seatVersion:p.seatVersion,number:(p.vehicleFrame??0)+1,
  pose:{x:within,y:p.y,angle:controls.throttle<0?Math.PI:0},speed:next,at,brake:controls.brake};
}
export function host({scenario,n,extend,storm=false,retain=true}){
 const roles=slots(scenario,n),areas=new Map(),live=new Map(),owners=new Map(),latest=new Map();
 let stage=phaseList(scenario)[0],t0=0,duration=0,closing=false;
 const sockets=Array.from({length:n},()=>new Set());
 const routes=new WeakMap();
 const stats={resumed:0,resumeMiss:0,oldInputs:0,arrivals:0,departures:0,wavePeak:0,joins:0,peak:0,ownershipConflicts:0,refused:0,transfers:0,failed:0,swaps:0,
  npcSamples:0,mismatches:0,peakNPC:0,ordinaryRows:0,drivingRows:0,checkpointRequests:0,
  queuedPeak:0,wireBufferedPeak:0,perStage:Object.fromEntries(phaseList(scenario).map(k=>
   [k,{...metrics(['broadcast','tick','loopGap']),broadcasts:0,delivered:0,bytes:0}]))};
 function grant(i,phase,owner=1){
  const role=roles[i],where=location(scenario,i,role,phase),driver=roleAt(role,i,phase)==='drive';
  const sign=role==='march'&&where.zone===0?{flag:'procession',placard:'assembly'}:{};
  return member(code(i),{...where,...sign,owner,version:owner,slot:i,mate:code(i^1),role,
   expires:Date.now()+3600000*2,vehicle:driver,canRide:driver,angle:0,speed:0,
   trip:'trip'+i,seat:driver?'driver':null,seatVersion:owner});
 }
 for(let i=0;i<n;i++){
  const p=grant(i,stage);
  latest.set(i,p);const owner=temporaryFence(p);
  owner.replace({...owner.peek(),mark:{event:0,revision:0}});
  owners.set(i,owner);
 }
 const cursors=new Uint32Array(n),mark={event:0,revision:0};
 const db=temporaryStore(':memory:',p=>latest.get(index(p.id.split('|')[2]))?.owner===p.owner);
 const points=new Checkpoints({bounds,persist:items=>{
  const result=db.persist(items);
  stats.checkpointRequests++;
  items.forEach((q,j)=>{if(result[j]==='saved')stats[q.vehicle?'drivingRows':'ordinaryRows']++});
  return result;
 }});
 function areaOf(p){
  const key=regionKey(p,bounds);
  if(areas.has(key))return areas.get(key);
  const batch=membershipBatch(),sim=new FootSteps(walking),npcs=new Map();
  // Only the isolated road adapter can issue this stationary recovery
  // sample. No speed, distance or payment accrues across a scheduling gap.
  const cars=new DriveSteps({current:c=>owners.get(c.actor.slot)?.writable(c.actor)===true,
   step:road,canRead:()=>true,transfer:()=>false,release:()=>{},
   reconcile(c,at){
    const p=c.actor;
    return {world:p.world,epoch:p.epoch,trip:p.trip,seatVersion:p.seatVersion,number:(p.vehicleFrame??0)+1,
     pose:{x:p.x,y:p.y,angle:p.angle},speed:0,brake:true,at};
   }});
  const v=regionalView({bounds,publicStreet:{admit:a=>a.allowed,contacts:a=>[a.mate],mergeTiles:true},
   activityVisible:(a,b)=>a.role==='march'&&b.role==='march'&&a.zone===0&&b.zone===0,
   maxDetail:scenario==='hot'?6:scenario==='gathering'?10:36,localActors:()=>npcs});
  const region=new Region({key,bounds,now,...v,extend,
   current:a=>owners.get(a.slot)?.current(a)===true,
   accept:(c,q,at)=>c.actor.vehicle?cars.accept(region,c,q,at):sim.accept(region,c,q,at),
   membership:batch.change,release:c=>{
    sockets[c.actor.slot].delete(c);sim.remove(c);cars.remove(c);
    if(live.get(c.actor.slot)?.c===c){
     live.delete(c.actor.slot);
     if(owners.get(c.actor.slot).current(c.actor))latest.set(c.actor.slot,c.actor);
    }
   }});
  const original=region.broadcast.bind(region);
  region.broadcast=()=>{
   batch.clear();
   const s=region.stats,bytes=s.bytes,num=s.full+s.delta,before=now();
   original();
   if(t0&&before>=t0&&before<t0+duration){
    const a=stats.perStage[stage];a.broadcasts++;a.broadcast.add(now()-before);
    a.delivered+=s.full+s.delta-num;a.bytes+=s.bytes-bytes;
   }
  };
  const local={region,npcs,batch,sim,cars,next:0,slot:areas.size*37,dirty:false};
  areas.set(key,local);return local;
 }
 function connect(i,ws){
  if(closing){ws.close();return}
  const p=latest.get(i),area=areaOf(p),{region}=area;
  const route=new Route(region,p,{send:data=>ws.send(data),close:(_,why)=>ws.close(1000,why),
   get bufferedAmount(){return ws.bufferedAmount}});
  routes.set(route.c,route);sockets[i].add(route.c);stats.joins++;
  ws.on('message',data=>{
   const discarded=route.discarded;
   const ok=route.receive(data.toString());
   stats.oldInputs+=route.discarded-discarded;
   if(!ok)return;
   const {c}=route;
   if(c.ready&&!c.closed){
    const previous=live.get(i);
    if(previous&&previous.c!==c&&!previous.c.closed)stats.ownershipConflicts++;
    live.set(i,{c,area:areas.get(route.region.key)});
    stats.peak=Math.max(stats.peak,live.size);
   }
  });
  ws.on('close',()=>route.close());ws.on('error',()=>route.close());
 }
 function resume(c,{actor:next}){
  if(!retain||!c.number)return false;
  const route=routes.get(c);
  if(!route?.move(c,areaOf(next).region,next)){stats.resumeMiss++;return false}
  if(route.c){
   routes.set(route.c,route);sockets[next.slot].add(route.c);stats.resumed++;
  }else stats.resumeMiss++;
  return true;
 }
 const switched=new Set();
 async function cross(i,at){
  const seen=live.get(i);
  if(!seen?.c.number||switched.has(i))return;
  switched.add(i);
  const {c,area:{region}}=seen,owner=owners.get(i),a=c.actor;
  const dest={...a,x:a.x+bounds.cell,owner:a.owner+1,version:a.version+1};
  const handoff=new Handoff({owner,resume,check:()=>true,drain:async()=>mark,
   stage:async({intent,mark})=>({area:intent.target,token:intent.token,mark})});
  const result=await handoff.move(region,c,dest);
  if(result==='transferred'){latest.set(i,dest);stats.transfers++}
  else stats.failed++;
 }
 function transfer(first,stop,stage){
  for(let i=first;i<stop;i++){
   const p=latest.get(i),next=grant(i,stage,p.owner+1);
   if(next.vehicle===p.vehicle&&next.zone===p.zone)continue;
   const owner=owners.get(i),r=areaOf(p).region;
   latest.set(i,next);owner.replace({...owner.peek(),actor:next,phase:'active',area:regionKey(next,bounds)});
   stats.swaps++;
   // Invalidate handshakes in flight too, before publishing new grants.
   for(const c of [...sockets[i]]){
    if(resume(c,{actor:next}))continue;
    if(c.number)r.send(c,{type:'transfer',generation:c.generation,version:next.owner,target:regionKey(next,bounds)});
    r.close(c,'transfer');
   }
  }
 }
 let arrived=0,departed=0;
 function moveCrowd(elapsed){
  const {inbound,outbound}=wave(elapsed,duration,storm);
  if(inbound>arrived){
   transfer(arrived,inbound,'during');
   stats.wavePeak=Math.max(stats.wavePeak,inbound-arrived);
   stats.arrivals=arrived=inbound;
  }
  if(outbound>departed){
   transfer(departed,outbound,'after');
   stats.wavePeak=Math.max(stats.wavePeak,outbound-departed);
   stats.departures=departed=outbound;
  }
 }
 function enter(stage){
  if(scenario!=='gathering')transfer(0,n,stage);
  if(stage!=='npc')for(const a of areas.values())if(a.npcs.size){a.npcs.clear();a.dirty=true}
 }
 let npcAt=0,pointsAt=0,checkAt=0,previousTick=0;
 function sampleNPC(at){
  const samples=n===2?12:Math.min(n,200);
  for(let j=0;j<samples;j++){
   const f=live.get(j%n);
   if(!f)continue;
   const a=f.c.actor,alias='sample-'+j;
   const b={...a,alias,x:(Math.floor(a.x/bounds.cell)*bounds.cell)+3750+Math.sin(at/1700+j)*98,
    y:a.y+42,vehicle:false,vx:Math.cos(at/1700+j),vy:0,action:'walking'};
   f.area.npcs.set(alias,{actor:b});
   f.area.dirty=true;stats.npcSamples++;
  }
  stats.peakNPC=Math.max(stats.peakNPC,[...areas.values()].reduce((s,a)=>s+a.npcs.size,0));
 }
 function checkpoint(t){
  for(const [i,{c}] of live){
   const a=c.actor;
   if(c.frozen||c.closed)continue;
   stats.wireBufferedPeak=Math.max(stats.wireBufferedPeak,c.wire.bufferedAmount);
   const state=roleAt(roles[i],i,stage);
   if(state==='transit')continue;
   points.observe(a,{cursor:++cursors[i],mark,state,now:t});
  }
  return points.flush(t);
 }
 function step(){
  if(closing)return;
  const t=now();
  if(t0&&t>=t0&&t<t0+duration){
   const next=mode(scenario,t-t0,duration);
   if(previousTick)stats.perStage[next].loopGap.add(t-previousTick);
   previousTick=t;
   if(next!==stage){stage=next;enter(stage)}
   if(scenario==='gathering')moveCrowd(t-t0);
   if(stage==='crossing'){
    // Keep each interaction pair together while staggering pairs.
    // A cell-wide translation is a contention test, not the physical
    // route test. Leaving a pair in two cells would censor its turns.
    const arriving=Math.min(n,2*Math.ceil((n/2)*(t-t0-duration/2)/(duration/6*.5)));
    for(let j=0;j<arriving;j++)if(!switched.has(j))cross(j,t);
   }
   if(stage==='npc'&&t>=npcAt){npcAt=t+200;sampleNPC(t)}
   if(t>=pointsAt){pointsAt=t+250;checkpoint(t)}
  }
  const check=t>=checkAt;
  if(check)checkAt=t+500;
  for(const z of areas.values()){
   const {region:r,sim,cars}=z;
   if(!r.connections.size)continue;
   if(check){r.expire();if(r.deferred.size)r.pump()}
   const interval=cars.active.size?40:100;
   if(!z.next)z.next=t+(z.slot%interval);
   if(z.next>t+interval)z.next=t+(z.slot%interval);
   if(t>=z.next){
    const moved=sim.tick(r,t,false,interval===100),driven=cars.tick(r,t);
    if(moved||driven||z.dirty){r.broadcast();z.dirty=false}
    // Fixed deadlines without late catch-up bursts.
    z.next+=interval*(1+Math.floor((t-z.next)/interval));
   }
   stats.queuedPeak=Math.max(stats.queuedPeak,r.deferred.size);
  }
  if(t0&&t>=t0&&t<t0+duration)stats.perStage[stage].tick.add(now()-t);
 }
 // Give the event loop an actual I/O window AFTER expensive sweeps.
 // An overdue repeating timer can otherwise run at every poll, starving
 // the accept queue while the existing sessions continue to look healthy.
 let timer=null;
 function schedule(){
  if(closing)return;
  step();
  if(!closing)timer=setTimeout(schedule,7);
 }
 timer=setTimeout(schedule,7);
 function close(){
  closing=true;clearTimeout(timer);
  const counters={},driving={};let count=0,remaining=0;
  for(const {region:r,npcs,batch,cars} of areas.values()){
   for(const [key,value] of Object.entries(cars.stats))driving[key]=(driving[key]||0)+value;
   for(const c of r.members.values()){
    const expected=r.members.size+npcs.size-1;
    if(countVisible(c.views)!==expected)stats.mismatches++;
    count++;
   }
   r.stop();batch.clear();npcs.clear();
   remaining+=r.members.size+r.deferred.size+r.connections.size;
   for(const [k,v] of Object.entries(r.stats))counters[k]=k.endsWith('Peak')?Math.max(counters[k]||0,v):(counters[k]||0)+v;
  }
  const saved=db.changed();db.close();
  const result={...stats,activeAtEnd:count,remaining,sockets:sockets.reduce((s,k)=>s+k.size,0),checkpointRows:saved,checkpoints:points.stats,areas:areas.size,counters,driving};
  areas.clear();points.rows.clear();return result;
 }
 return {connect,close,start(at,ms){t0=at;duration=ms},get online(){return live.size},get stage(){return stage}};
}
