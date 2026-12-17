import {authorizeWorld63} from './world63-auth-entry.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
import {readClock} from './worker.mjs';
import {readState} from './storage.mjs';
import {dualPhaseV1} from './world-clock-contract.mjs';
import {validWorld63} from './world63-boundary.mjs';
import {isolatedJunctionSlot} from '../../site/city2d-junction-slot.js';
import {instruction} from '../../site/city2d-junction.js';

const route='silver-bus:01',maxAge=100,required=['players','pedestrians','ordinaryVehicles','scheduledVehicles','entrance','exit'];
const key='silver-junction-isolated-v1',goodId=x=>typeof x==='string'&&x.length>0&&x.length<=128;
const int=x=>Number.isSafeInteger(x)&&x>=0;
const valid=b=>b&&goodId(b.route)&&['surface','underpass'].includes(b.level)&&
 [b.x,b.y,b.c,b.s,b.halfLength,b.halfWidth].every(Number.isFinite)&&
 b.halfLength>0&&b.halfWidth>0&&Math.abs(Math.hypot(b.c,b.s)-1)<.001;
const notice=(status,extra={})=>({status,...extra});
const http=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store',Vary:'Cookie'}});
const position=p=>({x:p.x,y:p.y,c:p.c,s:p.s,level:p.level});
const sameEpoch=(a,b)=>a?.request_id===b?.request_id&&a?.world_ms===b?.world_ms;
const existingEpochSql=`EXISTS(SELECT 1 FROM (
 SELECT request_id,world_ms,command FROM society_receipts WHERE actor='' AND delta=0 AND
 ((request_id='national-initial-world.formal.v1' AND version=1) OR
  (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1)
 WHERE request_id=? AND world_ms=? AND command='initial-national-world')`;
function signalGreen(pilot,world,clock){
 const live=instruction(pilot.node,clock.worldMs,world.trafficOrders??[],world.assemblies??[]);
 return (live.mode==='自动'?instruction(pilot.node,clock.motionMs*50,[],[]):live).lights[pilot.axis]===2
}

function verifiedTraffic(f,{epoch,clock,version,pilot,previous,previousMotion}){
 if(!f||f.epoch!==epoch||f.clockRevision!==clock.revision||f.worldVersion!==version||
    f.routeRevision!==pilot.revision||f.area!==pilot.node.key||!int(f.sequence)||f.sequence<=previous||
    !int(f.fromMotion)||!int(f.toMotion)||f.fromMotion>=f.toMotion||f.toMotion>clock.motionMs||f.fromMotion<previousMotion||f.toMotion<=previousMotion||
    clock.motionMs-f.toMotion>maxAge||f.toMotion-f.fromMotion>maxAge||
    required.some(k=>f.coverage?.[k]!==true)||!Array.isArray(f.traffic)||f.traffic.length>128)return null;
 const seen=new Set();
 for(const q of f.traffic){
  const {from,to}=q??{};
  if(!valid(from)||!valid(to)||from.route!==to.route||from.route===route||seen.has(from.route)||from.level!==to.level||
     from.halfLength!==to.halfLength||from.halfWidth!==to.halfWidth||
     Math.hypot(from.x-to.x,from.y-to.y)>(f.toMotion-f.fromMotion)*.42)return null;
  seen.add(to.route);
 }
 return seen;
}

// Isolation only: nothing imports this factory into the official Worker.
// readCompleteFrame is an injected trusted server function, never HTTP,
// extrapolated browser coordinates, or the society_presence table.
export function isolatedSilverServerPilot({env,pilot,advanceGuard,readCompleteFrame}={}){
 if(!env?.XILE_DB||!goodId(pilot?.revision)||pilot.route!==route||typeof pilot.sample!=='function'||
    typeof advanceGuard!=='function'||typeof readCompleteFrame!=='function'||
    ![0,1].includes(pilot.axis)||![-1,1].includes(pilot.direction)||pilot.ingress<=pilot.entry||pilot.ingress>=pilot.exit)
  throw new TypeError('An isolated surveyed junction with private server occupation is required');
 const db=env.XILE_DB;
 const readStored=()=>db.prepare('SELECT revision,body FROM world63_silver_junction_fixture WHERE pilot=?').bind(key).first();
 const persisted=async()=>{
  const {state:world,version}=await readState(db);
  const epoch=await readWorld63Epoch(db);
  if(!version||!epoch||!validWorld63(world))return null;
  return {epoch,version,world};
 };
 function statusOf(s,clock,epoch,{privateTick=false}={}){
  if(!s)return notice('unavailable');
  const scope=JSON.stringify([epoch?.request_id,epoch?.world_ms]);
  if(!clock||clock.protocol!==dualPhaseV1||s.epoch!==scope||clock.revision!==s.clockRevision)
   return notice('unsafe-context',{route,node:pilot.node.key});
  const stale=clock.motionMs-s.lastMotion>maxAge||clock.motionMs<s.lastMotion;
  return notice(s.status==='completed'?'completed':clock.paused?'paused':stale?'occupancy-stale':s.status,{
   route,node:pilot.node.key,sequence:s.sequence,vehicle:position(pilot.sample(s.progress)),
   slot:s.slot?.phase??'idle',entered:s.slot?.entered===true,mayEnter:privateTick&&!clock.paused&&!stale&&s.status==='admitted'
  });
 }
 return {
  async read(request){
   const user=await authorizeWorld63(request,env);
   if(typeof user!=='string')return user;
   if(request.method!=='GET')return http(notice('read-only'),405);
   try{
    const clock=await readClock(env),stored=await readStored(),epoch=await readWorld63Epoch(db);
    return http(statusOf(stored?JSON.parse(stored.body):null,clock,epoch));
   }catch{return http(notice('unavailable'),503)}
  },
  async tick(){
   let known,clock,row;
   try{clock=await readClock(env);known=await persisted();row=await readStored()}catch{return notice('unavailable')}
   if(!known||!row||clock.protocol!==dualPhaseV1||!int(clock.revision)||clock.paused||
     known.world.now>clock.worldMs)return notice('unsafe-context');
   const s=JSON.parse(row.body);
   const epoch=JSON.stringify([known.epoch.request_id,known.epoch.world_ms]);
   if(s.epoch!==epoch||s.clockRevision!==clock.revision||s.routeRevision!==pilot.revision||
      !Number.isFinite(s.progress)||s.progress<pilot.entry||s.progress>pilot.exit)return notice('unsafe-context');
   if(s.status==='completed')return statusOf(s,clock,known.epoch);
   let f;
   try{f=await readCompleteFrame(Object.freeze({epoch,worldVersion:known.version,
     clockRevision:clock.revision,motionMs:clock.motionMs,route,routeRevision:pilot.revision,node:pilot.node.key}));}
   catch{/* a missing trusted producer is lack of occupancy, not an empty zone */}
   const ids=verifiedTraffic(f,{epoch,clock,version:known.version,pilot,previous:s.sequence,previousMotion:s.lastMotion});
   const slot=isolatedJunctionSlot({node:pilot.node,protectedBodies:pilot.protectedBodies,entry:pilot.entry,
    exit:pilot.exit,...(s.slot?{checkpoint:s.slot}:{})});
   const oldOccupied=Array.isArray(s.occupied)?s.occupied:[];
   const gaps=!ids||oldOccupied.some(id=>!ids.has(id));
   const n={...s,milestones:{...s.milestones},status:'unverified-occupancy'};
   if(!gaps){
    n.sequence=f.sequence;n.lastMotion=f.toMotion;
    n.occupied=f.traffic.filter(q=>slot.contains(q.to)).map(q=>q.to.route);
    const steps=f.sequence*4;
    if(!Number.isSafeInteger(steps+3))return notice('unverified-occupancy');
    const before=pilot.sample(n.progress);
    if(slot.snapshot().phase==='idle')
     slot.reserve({vehicle:route,epoch,seq:steps,stationaryOutside:before});
    // A lawfully active duty/assembly rule uses the shared game timestamp;
    // otherwise the existing automatic cycle is tied to physical phase.
    const realSignal=signalGreen(pilot,known.world,clock);
    n.status='draining';
    if(slot.snapshot().phase==='draining'&&slot.admits({vehicle:route,epoch,seq:steps+1,
      vehicles:f.traffic.map(q=>q.to),ingressGreen:realSignal}))n.milestones.grantMotion=f.toMotion;
    if(slot.snapshot().phase==='admitted'&&n.occupied.length)n.status='occupied-after-grant';
    if(slot.snapshot().phase==='admitted'&&!n.occupied.length){
     const dt=f.toMotion-f.fromMotion,goal=Math.min(pilot.exit,n.progress+dt),at=z=>pilot.sample(n.progress+(goal-n.progress)*z);
     const direction=pilot.direction,axis=pilot.axis,bar=pilot.node[axis?'y':'x']-(pilot.node.bars[axis]+1)*direction;
     const past=p=>{
      const along=axis?p.y:p.x,extent=axis?Math.abs(p.s)*p.halfLength+Math.abs(p.c)*p.halfWidth:Math.abs(p.c)*p.halfLength+Math.abs(p.s)*p.halfWidth;
      return (along+direction*extent-bar)*direction>=0
     };
     const entered=slot.snapshot().entered;
     const result=advanceGuard({before,desired:at(1),poseAt:at,traffic:f.traffic,elapsedMs:dt,
      allowSignal:(a,b)=>entered||past(a)||!past(b)||realSignal});
     if(!Number.isFinite(result?.acceptedFraction)||result.acceptedFraction<0||result.acceptedFraction>1)
      return notice('unsafe-motion');
     const proposed=n.progress+(goal-n.progress)*result.acceptedFraction,after=pilot.sample(proposed);
     if(!entered&&past(after)){
      if(!slot.confirmEntry({vehicle:route,epoch,seq:steps+2,
          beforeLine:!past(before),afterLine:!past(after),ingressGreen:realSignal}))return notice('unsafe-entry');
      n.milestones.entryMotion=f.toMotion;
     }
     n.progress=proposed;
     n.status=slot.snapshot().entered?'inside':'admitted';
     if(slot.release({vehicle:route,epoch,seq:steps+3,pathCursor:n.progress,actual:after})){
      n.status='completed';n.milestones.exitMotion=f.toMotion;
     }
    }
    n.slot=slot.checkpoint();
   }
   let final,check;
   try{final=await readClock(env);check=await readWorld63Epoch(db)}catch{return notice('unsafe-context')}
   if(final.paused||final.protocol!==dualPhaseV1||final.revision!==clock.revision||final.motionMs<clock.motionMs||
      final.motionMs-clock.motionMs>maxAge||final.worldMs<clock.worldMs||!sameEpoch(known.epoch,check)||
      !gaps&&final.motionMs-f.toMotion>maxAge||
      (n.milestones.grantMotion!==s.milestones?.grantMotion||n.milestones.entryMotion!==s.milestones?.entryMotion)&&
        !signalGreen(pilot,known.world,final))return notice('unsafe-context');
   const saved=await db.prepare(`UPDATE world63_silver_junction_fixture SET revision=revision+1,body=?
      WHERE pilot=? AND revision=? AND body=? AND EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=?) AND ${existingEpochSql}
      RETURNING revision`).bind(JSON.stringify(n),key,row.revision,row.body,known.version,known.epoch.request_id,known.epoch.world_ms).first();
   return saved?statusOf(n,final,known.epoch,{privateTick:true}):notice('newer-frame-won');
  }
 };
}
