// Review-only SQLite transaction. No public route, browser payload, movement
// loop, production migration or scene producer. Both providers are server-owned.
import {hash} from './worker.mjs';
import {blocker} from '../../site/city2d-geometry.js';
import {clearDriveHull,driveSurface,sweptDriveGround} from '../../site/city2d-drive-ground.js';
import {cycleCanMount,cycleCanDismount,twoWheelProps,twoWheelTypes} from '../../site/city2d-two-wheel.js';
import {roadVehicleContact,stationaryRoadOverlap} from '../../site/city2d-traffic.js';

export const bicycleLeaseMs=30000;
const maxFrameAge=500, minSettledMotion=120, body=[twoWheelTypes.bike.length,twoWheelTypes.bike.width];
const id=s=>typeof s==='string'&&/^[a-zA-Z0-9_.:-]{1,128}$/.test(s);
const ms=s=>Number.isSafeInteger(s)&&s>=0;
const pose=p=>[p?.x,p?.y,p?.heading].every(Number.isFinite)&&Math.abs(p.heading)<=2*Math.PI;
const onFoot=p=>[p?.x,p?.y].every(Number.isFinite)&&p.room==='street'&&p.floor===0;
const angle=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const samePose=(a,b,tolerance=1)=>pose(a)&&pose(b)&&dist(a,b)<=tolerance&&angle(a.heading,b.heading)<=.02;
const sameActor=(a,b)=>a?.uid===b.uid&&a.cid===b.cid&&a.generation===b.generation;
const sameEpoch=(row,e)=>row.epoch_id===e.request_id&&row.epoch_at===e.world_ms;
const no=reason=>({ok:false,reason});
const clockOK=c=>c&&c.protocol==='world63-dual-phase-v1'&&ms(c.revision)&&ms(c.realMs)&&ms(c.motionMs)&&
 (c.paused===true&&c.rate===0||c.paused===false&&c.rate===1.5);
const footprint=p=>twoWheelProps({...p,id:'bike'});
const epochSQL=`SELECT request_id,world_ms,command FROM society_receipts WHERE actor='' AND delta=0 AND
 ((request_id='national-initial-world.formal.v1' AND version=1) OR
  (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`;

export function isolatedBicycleLifecycle({db,world,clock,observe}={}){
 if(!db?.prepare||!db?.exec||typeof world?.at!=='function'||typeof clock!=='function'||typeof observe!=='function')
  throw new TypeError('SQLite, real map and trusted synchronous clock/frame providers required');
 const get=(sql,...args)=>db.prepare(sql).get(...args);
 const run=(sql,...args)=>db.prepare(sql).run(...args);
 const atomic=fn=>{
  db.exec('BEGIN IMMEDIATE');
  try{const result=fn();db.exec('COMMIT');return result}
  catch(e){db.exec('ROLLBACK');throw e}
 };
 const walkable=(x,y)=>!blocker('street',x,y,world,true);
 const passable=(x,y,h)=>!!driveSurface(world.at(x,y),x,y)&&clearDriveHull(world,body,x,y,h);
 const clear=(_,p)=>passable(p.x,p.y,p.heading);
 function context(){
  const now=clock();
  if(!clockOK(now))return null;
  const epoch=get(epochSQL),head=get('SELECT version FROM society_world WHERE singleton=1');
  if(epoch?.command!=='initial-national-world'||!ms(epoch.world_ms)||!ms(head?.version)||head.version<1)return null;
  return {now,epoch,version:head.version};
 }
 function session(sessionKey,now){
  const row=get(`SELECT s.user_id AS uid,p.body FROM sessions s
   JOIN users u ON u.id=s.user_id
   JOIN society_entities p ON p.kind='people' AND p.entity_id=s.user_id
   WHERE s.token_hash=? AND s.expires_at>?`,sessionKey,new Date(now.realMs).toISOString());
  if(!row)return null;
  const p=JSON.parse(row.body);
  if(!id(p.cid)||!ms(p.generation)||p.generation===0||p.incident||p.suspended||p.deceased===true||p.lifeStatus==='deceased')return null;
  return {uid:row.uid,cid:p.cid,generation:p.generation};
 }
 function expire(c,unit=null){
  const riding=unit?
   db.prepare("SELECT * FROM world63_bike_fixture_usage WHERE status='riding' AND unit_id=?").all(unit):
   db.prepare("SELECT * FROM world63_bike_fixture_usage WHERE status='riding'").all();
  for(const row of riding){
   const actual=session(row.session_hash,c.now);
   if(sameEpoch(row,c.epoch)&&row.expires_ms>c.now.realMs&&actual&&
    sameActor(actual,{uid:row.owner_uid,cid:row.cid,generation:row.generation}))continue;
   // Lose control, not physical location. Never return a stranded bike to the
   // store or a prior parking bay. Recovery requires future scene authority.
   run(`UPDATE world63_bike_fixture_usage SET rev=rev+1,status='awaiting-scene',
     owner_uid=NULL,cid=NULL,generation=NULL,session_hash=NULL,expires_ms=NULL
     WHERE unit_id=? AND rev=?`,row.unit_id,row.rev);
  }
 }
 const own=(actor,unit)=>get(`SELECT s.bay_id,s.x,s.y,t.unit_id
  FROM world63_bike_fixture_titles t JOIN world63_bike_fixture_stock s ON s.unit_id=t.unit_id
  JOIN order_items i ON i.id=t.order_item_id JOIN orders o ON o.id=i.order_id AND o.user_id=t.user_id
  WHERE t.user_id=? AND t.unit_id=? AND i.product_id='world-standard-bicycle-v1' AND i.quantity=1`,actor.uid,unit);
 const keyOf=async request=>{
  const prefix='__Host-xile_session=';
  const token=request.headers.get('cookie')?.split(/;\s*/).find(x=>x.startsWith(prefix))?.slice(prefix.length);
  return typeof token==='string'&&token.length>=16&&token.length<=512?hash(token):null;
 };
 const current=(unit)=>get('SELECT * FROM world63_bike_fixture_usage WHERE unit_id=?',unit);
 const motionOf=(f,c,min)=>ms(f)&&f>min&&f<=c.now.motionMs&&c.now.motionMs-f<=maxFrameAge;
 function obstacles(f,unit){
  // Each box is a conservative swept occupancy envelope for the stated interval,
  // not a browser screenshot or just the last position of a moving object.
  if(f.obstaclesThrough!==f.motion||f.obstaclesFrom!==(f.op==='park'?f.approach?.motion:f.motion)||
    !Array.isArray(f.obstacles)||f.obstacles.length>128)return null;
  const out=[];
  for(const x of f.obstacles){
   if(!pose(x)||!Number.isFinite(x.halfLength)||x.halfLength<=0||
      !Number.isFinite(x.halfWidth)||x.halfWidth<=0||!['surface','underpass'].includes(x.level)||x.unitId===unit)return null;
   out.push({...x,c:Math.cos(x.heading),s:Math.sin(x.heading)});
  }
  return out;
 }
 function distinctBay(bay,unit){
  return !get(`SELECT 1 FROM world63_bike_fixture_stock WHERE unit_id<>?
   AND (bay_id=? OR (ABS(x-?)<30 AND ABS(y-?)<30))
   UNION ALL SELECT 1 FROM world63_bike_fixture_usage WHERE unit_id<>? AND status='parked'
   AND (bay_id=? OR (ABS(x-?)<30 AND ABS(y-?)<30))`,
   unit,bay.bay_id,bay.x,bay.y,unit,bay.bay_id,bay.x,bay.y);
 }
 function parkFrame(f,c,lastMotion,wall,bay){
  const {approach,halt,exit,walker}=f;
  if(!pose(bay)||!pose(approach)||!pose(halt)||!pose(exit)||!onFoot(walker)||
   ![approach,halt,exit].every(p=>motionOf(p.motion,c,lastMotion))||approach.motion>=halt.motion||
   exit.motion-halt.motion<minSettledMotion||halt.speed!==0||exit.speed!==0||
   ![approach,halt].every(p=>sameActor(p.rider,f.actor))||exit.rider!==null||
   !samePose(halt,exit)||!samePose(bay,exit)||!samePose(bay,halt)||dist(approach,halt)<2||
   dist(approach,halt)>twoWheelTypes.bike.top*(halt.motion-approach.motion)/1000)return false;
  const safeSide=cycleCanDismount({...exit,id:'bike'},{walkable});
  if(!safeSide||Math.hypot(walker.x-safeSide[0],walker.y-safeSide[1])>3)return false;
  return [approach,halt,exit,bay].every(p=>passable(p.x,p.y,p.heading)&&!wall.some(o=>stationaryRoadOverlap(footprint(p),o)))&&
   [[approach,halt],[halt,exit]].every(([a,b])=>sweptDriveGround(a,b,passable)&&!roadVehicleContact(wall,footprint(a),footprint(b)));
 }
 async function apply(request,{op,unit,eventId}={}){
  if(request.method!=='POST'||!['mount','renew','park'].includes(op)||!id(unit)||!id(eventId))return no('invalid-operation');
  const key=await keyOf(request);
  if(!key)return no('sign-in-required');
  return atomic(()=>{
   const c=context();
   if(!c)return no('clock-or-world-unavailable');
   expire(c,unit);
   if(c.now.paused)return no('world-paused');
   const actor=session(key,c.now);
   const stock=actor&&own(actor,unit);
   if(!stock)return no('vehicle-unavailable');
   const live=current(unit);
   if(live&&!sameEpoch(live,c.epoch)||live?.status==='awaiting-scene')return no('awaiting-scene');
   if(op==='mount'&&live?.status==='riding')return no('already-controlled');
   if(op!=='mount'&&(live?.status!=='riding'||live.session_hash!==key||!sameActor(actor,
    {uid:live.owner_uid,cid:live.cid,generation:live.generation})))return no('not-lease-holder');
   if(get('SELECT 1 FROM world63_bike_fixture_used_frames WHERE unit_id=? AND event_id=?',unit,eventId))return no('frame-replayed');
   const rev=live?.rev??0, prior=live?.last_motion??-1;
   const f=observe(Object.freeze({op,unit,eventId,actor:Object.freeze({...actor}),rev,revision:c.now.revision,version:c.version,
    epoch:Object.freeze({id:c.epoch.request_id,at:c.epoch.world_ms})}));
   if(!f||f.complete!==true||f.op!==op||f.unit!==unit||f.eventId!==eventId||f.rev!==rev||
    !sameActor(f.actor,actor)||f.epoch?.id!==c.epoch.request_id||f.epoch.at!==c.epoch.world_ms||
    f.revision!==c.now.revision||f.version!==c.version||!motionOf(f.motion,c,prior))return no('no-verified-scene');
   const wall=obstacles(f,unit);
   if(!wall)return no('incomplete-obstacles');
   if(op==='mount'){
    const point=live??{...stock,heading:0};
    const bicycle={...point,id:'bike'};
    if(f.rider!==null||!samePose(f.vehicle,point)||!onFoot(f.walker)||!distinctBay(point,unit)||
     !cycleCanMount(bicycle,f.walker,{walkable,clear,passage:(x,y)=>!wall.some(o=>stationaryRoadOverlap(
      {x,y,c:1,s:0,halfLength:5,halfWidth:5,level:'surface'},o))})||
     wall.some(o=>stationaryRoadOverlap(footprint(point),o)))return no('not-at-clear-bicycle');
   }else if(op==='renew'){
    if(!sameActor(f.rider,actor)||!pose(f.vehicle)||!passable(f.vehicle.x,f.vehicle.y,f.vehicle.heading)||
       wall.some(o=>stationaryRoadOverlap(footprint(f.vehicle),o)))return no('rider-not-observed');
   }else{
    const bay=id(f.bayId)&&get('SELECT * FROM world63_bike_fixture_bays WHERE bay_id=?',f.bayId);
    if(!(bay&&f.exit?.motion===f.motion&&parkFrame(f,c,prior,wall,bay)&&distinctBay(bay,unit)))return no('no-verified-parking');
    const hit=run(`UPDATE world63_bike_fixture_usage SET rev=rev+1,status='parked',bay_id=?,x=?,y=?,heading=?,last_motion=?,
      owner_uid=NULL,cid=NULL,generation=NULL,session_hash=NULL,expires_ms=NULL
      WHERE unit_id=? AND rev=?`,bay.bay_id,bay.x,bay.y,bay.heading,f.motion,unit,rev);
    if(hit.changes!==1)return no('lease-conflict');
    run('INSERT INTO world63_bike_fixture_used_frames VALUES(?,?)',unit,eventId);
    return {ok:true,status:'parked',rev:rev+1};
   }
   if(!ms(c.now.realMs+bicycleLeaseMs))return no('clock-overflow');
   if(get("SELECT 1 FROM world63_bike_fixture_usage WHERE owner_uid=? AND status='riding' AND unit_id<>?",actor.uid,unit))return no('actor-already-controlling');
   const hit=run(`INSERT INTO world63_bike_fixture_usage
    (unit_id,epoch_id,epoch_at,rev,status,owner_uid,cid,generation,session_hash,expires_ms,last_motion)
    VALUES(?,?,?,1,'riding',?,?,?,?,?,?) ON CONFLICT(unit_id) DO UPDATE SET
     rev=world63_bike_fixture_usage.rev+1,status='riding',bay_id=NULL,x=NULL,y=NULL,heading=NULL,
     owner_uid=excluded.owner_uid,cid=excluded.cid,generation=excluded.generation,session_hash=excluded.session_hash,
     expires_ms=excluded.expires_ms,last_motion=excluded.last_motion
    WHERE world63_bike_fixture_usage.rev=?`,
    unit,c.epoch.request_id,c.epoch.world_ms,actor.uid,actor.cid,actor.generation,key,c.now.realMs+bicycleLeaseMs,f.motion,rev);
   if(hit.changes!==1)return no('lease-conflict');
   run('INSERT INTO world63_bike_fixture_used_frames VALUES(?,?)',unit,eventId);
   return {ok:true,status:'riding',rev:rev+1};
  });
 }
 async function readParking(request,unit){
  if(request.method!=='GET'||!id(unit))return null;
  const key=await keyOf(request),c=context(),actor=key&&c&&session(key,c.now);
  const stock=actor&&own(actor,unit);
  if(!stock)return null;
  const row=current(unit);
  const view=(status,rev)=>({unit,status,rev});
  const awaiting=()=>view('awaiting-scene',row?.rev??0);
  if(row&&!sameEpoch(row,c.epoch)||row?.status==='awaiting-scene')return awaiting();
  if(row?.status==='riding'){
   const holder=session(row.session_hash,c.now);
   return holder&&sameActor(holder,{uid:row.owner_uid,cid:row.cid,generation:row.generation})&&
    row.expires_ms>c.now.realMs?view('riding',row.rev):awaiting()
  }
  const spot=row??{...stock,heading:0};
  if(!passable(spot.x,spot.y,spot.heading))return awaiting();
  return {...view(row?'parked':'awaiting-pickup',row?.rev??0),bayId:spot.bay_id,x:spot.x,y:spot.y,heading:spot.heading};
 }
 // Scheduler only. No browser route or action can call this method.
 return {apply,readParking,expire:()=>atomic(()=>{const c=context();if(c)expire(c);return !!c})};
}
