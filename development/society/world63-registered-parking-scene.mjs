import {createDurableDrivingStore} from './world63-registered-driving-store.mjs';
import {verifiedDepotParkingPose} from './world63-depot-pose-validation.mjs';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {parseFleetPlate} from '../../site/city2d-fleet.js';
import {vehicleInstanceId} from './world63-registered-vehicle-key.mjs';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {fleet} from '../../site/city2d-fleet.js';
import {models} from '../../site/city2d-vehicles.js';
import {blocker} from '../../site/city2d-geometry.js';
import {clearDriveHull,driveSurface,driveSurfaceSpeed,pickupDoorPoint,sweptDriveGround,vehicleDoor} from '../../site/city2d-drive-ground.js';
import {roadVehicleFootprint,roadVehicleContact,stationaryRoadOverlap} from '../../site/city2d-traffic.js';

const seq=n=>Number.isSafeInteger(n)&&n>=0;
const scopeKeys=['uid','cid','generation','epoch','epochAt','title','vehicleInstanceId','city','model'];
const scopeId=s=>JSON.stringify(scopeKeys.map(k=>s[k]));
const finite=p=>[p?.x,p?.y,p?.heading].every(Number.isFinite);
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
const fail=code=>({ok:false,code});
const maxHistory=12,maxStepMs=50,minStepMs=20,deadline=500;
const scopeOk=s=>[s?.uid,s?.cid,s?.epoch,s?.title].every(x=>typeof x==='string'&&x.length>0)
 &&vehicleInstanceId(s.vehicleInstanceId)&&s.generation>0&&[s.generation,s.epochAt,s.city,s.model].every(seq);
const readRow=(db,s)=>db.prepare(`SELECT * FROM r74_depot_parking WHERE uid=? AND cid=? AND generation=?
 AND epoch=? AND epoch_at=? AND title=? AND instance_id=? AND city=? AND model=?`).get(...scopeKeys.map(k=>s[k]));
const boxKey=o=>[o.x,o.y,o.heading,o.halfLength,o.halfWidth,o.level].join(':');

// PRIVATE server simulation adapter. No HTTP mounts, caller coordinates,
// signup spawns, client clock, or EmptySpace default. Every accepted motion
// segment (including sitting still) needs the trusted world scene owner's span.
export function createRegisteredParkingScene({db,world,clock,readActor,readOccupancySpan,capacity=32,durable=false}={}){
 if(!db?.prepare||typeof world?.at!=='function'||![clock,readActor,readOccupancySpan].every(x=>typeof x==='function')
  ||!Number.isSafeInteger(capacity)||capacity<1||capacity>256||typeof durable!=='boolean')throw TypeError('server scene dependencies required');
 const scenes=new Map();
 const storage=durable?createDurableDrivingStore(db,world):null;
 const transaction=fn=>storage?storage.transaction(fn):fn();
 const get=scope=>storage?storage.get(scope):scenes.get(scopeId(scope));
 const save=s=>{if(storage)storage.put(s);else scenes.set(scopeId(s.scope),s)};
 const count=()=>storage?storage.activeCount():scenes.size;
 const markBroken=(s,code)=>{s.broken=true;save(s);return fail(code)};
 const walkable=(x,y)=>!blocker('street',x,y,world,true);
 const running=()=>{
  const c=clock();
  return c?.protocol==='world63-dual-phase-v1'&&c.paused===false&&c.rate===1.5&&
   [c.motion,c.revision,c.worldMs].every(seq)?c:null;
 };
 const current=(s,c)=>{
  if(!c||c.revision!==s.revision)return null;
  const authority=db.prepare("SELECT e.body AS holder,json_extract(w.body,'$.now') AS world_now FROM society_world w JOIN society_entities e ON e.kind='people' AND e.entity_id=? AND e.revision<=w.version WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND json_extract(e.body,'$.cid')=? AND COALESCE(json_extract(e.body,'$.generation'),1)=? AND json_extract(e.body,'$.caravan.vehicleInstanceId')=? AND COALESCE(json_type(e.body,'$.ride'),'null')='null' AND COALESCE(json_extract(e.body,'$.lifeStatus'),'')!='deceased' AND COALESCE(json_extract(e.body,'$.deceased'),0)=0 AND COALESCE(json_extract(e.body,'$.incident.stage'),'')!='dead'").get(s.scope.uid,s.scope.cid,s.scope.generation,s.scope.vehicleInstanceId);
  const epoch=db.prepare("SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world' AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1").get();
  if(!authority||epoch?.request_id!==s.scope.epoch||epoch.world_ms!==s.scope.epochAt||
    !seq(authority.world_now)||authority.world_now>c.worldMs)return null;
  const actor=JSON.parse(authority.holder),title=activeDepotTitle({me:actor,now:c.worldMs},()=>true);
  if(!title||title.key!==s.scope.title||title.model!==s.scope.model||title.city!==s.scope.city||
     parseFleetPlate(title.plate)?.city!==title.city)return null;
  const row=readRow(db,s.scope);
  if(!row||row.bay!==s.bay.key||!seq(row.rev)||row.rev<s.anchorRev||row.rev>s.anchorRev+2)return null;
  const delta=row.rev-s.anchorRev;
  if((delta%2===0)!==Boolean(row.occupied))return null;
  return row;
 };
 const shape=(s,p)=>({...roadVehicleFootprint({...p,shape:s.shape,angle:p.heading}),level:'surface'});
 const clear=(s,x,y,h)=>!!driveSurface(world.at(x,y),x,y)&&clearDriveHull(world,s.model,x,y,h);
 function collisionSpan(s,from,to){
  const key=Object.freeze({...s.scope,bay:s.bay.key,revision:s.revision,
   from:from.motion,through:to.motion,x:from.x,y:from.y,toX:to.x,toY:to.y});
  const r=readOccupancySpan(key);
  if(storage&&(!r||Object.keys(key).some(k=>r[k]!==key[k])))return null;
  if(r?.complete!==true||r.from!==from.motion||r.through!==to.motion||r.epoch!==s.scope.epoch||
   r.epochAt!==s.scope.epochAt||r.city!==s.scope.city||r.revision!==s.revision||
   !Array.isArray(r.cells)||r.cells.length>128)return null;
  const cells=[];
  for(const q of r.cells){
   if(!finite(q)||Math.abs(q.heading)>2*Math.PI||![q.halfLength,q.halfWidth].every(x=>Number.isFinite(x)&&x>0)||
    !['surface','underpass'].includes(q.level))return null;
   cells.push({x:q.x,y:q.y,heading:q.heading,halfLength:q.halfLength,halfWidth:q.halfWidth,level:q.level});
  }
  return cells;
 }
 function startInner(scope){
  if(!scopeOk(scope))return fail('invalid-scene-scope');
  const c=running(),row=c&&readRow(db,scope);
  if(!row?.occupied||row.motion>=c.motion)return fail('no-parked-anchor');
  const prior=get(scope);
  if(prior&&prior.anchorRev>=row.rev&&(storage||prior.revision===c.revision))return fail('scene-in-use');
  // Closed durable journals do not occupy capacity. Starting another
  // drive from such a bay needs a new slot like any first departure.
  if((storage||!prior)&&count()>=capacity)return fail('scene-capacity');
  const title={city:scope.city,model:scope.model},shape=fleet[scope.model]?.[4],model=models[shape];
  const bay=chooseRegisteredDepotBay(world,title).pickup;
  const p=model&&bay&&verifiedDepotParkingPose(world,title,row.bay,row);
  if(!p||bay.key!==row.bay)return fail('invalid-parked-anchor');
  const keys=Object.freeze(Object.fromEntries(scopeKeys.map(k=>[k,scope[k]])));
  const a=readActor(keys);
  if(a?.cid!==scope.cid||a.generation!==scope.generation||a.epoch!==scope.epoch||a.epochAt!==scope.epochAt||
   a.uid!==scope.uid||a.city!==scope.city||a.title!==scope.title||a.vehicleInstanceId!==scope.vehicleInstanceId||a.revision!==c.revision||a.motion!==c.motion||a.room!=='street'||
   a.floor!==0||!vehicleDoor(p,a.x,a.y,{halfWidth:model[1],walkable,clear:(x,y,h)=>clear({model},x,y,h)}))
   return fail('no-authoritative-driver-at-door');
  const scene={scope:keys,revision:c.revision,anchorRev:row.rev,bay,shape,model,
   ticks:[{...p,motion:c.motion,driver:scope.cid,speed:0,cells:[]}],stage:'depart',haltSince:null};
  if(!current(scene,c))return fail('no-authoritative-title');
  save(scene);
  return {ok:true};
 }
 function stepInner(scope,{gear=0,steer=0,exit=false}={}){
  const s=scopeOk(scope)&&get(scope),c=running(),row=s&&current(s,c);
  if(!s||!row)return fail('no-current-scene');
  if(row.rev===s.anchorRev+2)return fail('scene-closed');
  if(storage&&s.worldVersion!==db.prepare('SELECT version FROM society_world WHERE singleton=1').get()?.version)
   return fail('awaiting-scene');
  if(s.stage==='depart'&&row.rev===s.anchorRev+1){s.stage='park';s.haltSince=null}
  const p=s.ticks.at(-1),dt=c.motion-p.motion;
  if(![-1,0,1].includes(gear)||![-1,0,1].includes(steer)||typeof exit!=='boolean'||(exit&&(gear||steer)))
   return fail('invalid-controls');
  if(dt>maxStepMs)return markBroken(s,'scene-clock-gap');
  if(dt<minStepMs||s.broken||p.driver!==s.scope.cid)return fail('no-contiguous-step');
  const heading=steer&&gear?angle(p.heading+steer*dt*.001):p.heading;
  const surface=driveSurface(world.at(p.x,p.y),p.x,p.y);
  // Cap speed for this depot-only maneuver; still use real surface traction.
  const speed=gear*Math.min(192,680*driveSurfaceSpeed(surface));
  let next={x:p.x+Math.round(Math.cos(heading)*speed*dt/1000),y:p.y+Math.round(Math.sin(heading)*speed*dt/1000),
   heading,motion:c.motion,driver:p.driver,speed};
  const test=(x,y,h)=>clear(s,x,y,h);
  const check=(to,cells)=>{
   const footprint=shape(s,to),from=shape(s,p);
   const obs=cells.map(o=>({...o,c:Math.cos(o.heading),s:Math.sin(o.heading)}));
   return test(to.x,to.y,to.heading)&&sweptDriveGround(p,to,test)&&
     !obs.some(o=>stationaryRoadOverlap(footprint,o))&&!roadVehicleContact(obs,from,footprint);
  };
  let cells=collisionSpan(s,p,next);
  if(!cells)return markBroken(s,'missing-authoritative-span');
  if(!check(next,cells)){
   next={...p,motion:c.motion,speed:0};
   cells=collisionSpan(s,p,next);
   if(!cells||!check(next,cells))return markBroken(s,'unclear-stationary-scene');
  }
  const still=next.x===p.x&&next.y===p.y&&next.heading===p.heading;
  const haltSince=still?(s.haltSince??next.motion):null;
  if(exit){
   if(s.stage!=='park'||haltSince===null||next.motion-haltSince<120||
    !verifiedDepotParkingPose(world,s.scope,s.bay.key,next))return fail('exit-not-stationary-in-bay');
   const door=pickupDoorPoint(next,s.bay.door.x,s.bay.door.y,{halfWidth:s.model[1],walkable,clear:test});
   if(!door||cells.some(o=>o.level==='surface'&&stationaryRoadOverlap(
     {x:door.x,y:door.y,c:1,s:0,halfLength:6,halfWidth:6},
     {...o,c:Math.cos(o.heading),s:Math.sin(o.heading)})))return fail('door-exit-blocked');
   next={...next,driver:null,onFoot:{x:door.x,y:door.y,room:'street',floor:0}};
  }
  s.haltSince=haltSince;
  s.ticks.push({...next,cells});
  if(s.ticks.length>maxHistory)s.ticks.shift();
  save(s);
  return {ok:true,motion:next.motion,speed:next.speed};
 }
 function observe(expected){
  if(!scopeOk(expected))return null;
  const s=get(expected),c=running(),row=s&&current(s,c),last=s?.ticks.at(-1);
  // The terminal receipt cannot re-label a persisted interval as a
  // different world version, even at an identical motion timestamp.
  if(storage&&s?.worldVersion!==expected.version)return null;
  if(!row||s.broken||s.stage!==expected.op||row.rev!==expected.rev||expected.revision!==s.revision||
   expected.version!==db.prepare('SELECT version FROM society_world WHERE singleton=1').get()?.version||
   c.motion!==last.motion||last.motion<=row.motion)return null;
  const bound=(start,proof)=>{
   const i=s.ticks.indexOf(start);
   if(i<0||last.motion-start.motion>deadline)return null;
   const swept=[...new Map(s.ticks.slice(i+1).flatMap(p=>p.cells).map(o=>[boxKey(o),o])).values()];
   if(swept.length>128)return null;
   const copy=(({cells,...p})=>p);
   return {...expected,complete:true,motion:last.motion,bay:s.bay.key,sweptFrom:start.motion,sweptThrough:last.motion,
    swept:swept.map(o=>({...o})),...proof(copy)};
  };
  if(expected.op==='depart'){
   if(row.rev!==s.anchorRev||s.ticks.length<3)return null;
   const start=s.ticks[0];
   if(start.x!==row.x||start.y!==row.y||start.heading!==row.heading)return null;
   return bound(start,copy=>({poses:s.ticks.map(copy)}));
  }
  if(expected.op==='park'){
   if(row.rev!==s.anchorRev+1||last.driver!==null)return null;
   const i=s.ticks.findIndex(p=>p.motion===s.haltSince),halt=s.ticks[i];
   const approach=halt&&s.ticks.slice(0,i).findLast(p=>Math.hypot(p.x-halt.x,p.y-halt.y)>=2);
   if(!approach||!halt||halt.motion<=row.motion||last.motion-halt.motion<120||
    s.ticks.slice(i).some(p=>p.speed!==0||p.x!==halt.x||p.y!==halt.y||p.heading!==halt.heading))return null;
   return bound(approach,copy=>({approach:copy(approach),halt:copy(halt),exit:copy(last),onFoot:{...last.onFoot}}));
  }
  return null;
 }
 // Private readback, only an exact accepted physical instant. A missing
 // span, clock gap or stale world head is not a vehicle parked elsewhere.
 function view(scope){
  if(!storage||!scopeOk(scope))return null;
  return transaction(()=>{
   const s=get(scope),c=running(),row=s&&current(s,c),last=s?.ticks.at(-1);
   if(!row)return null;
   const state=row.occupied&&row.rev===s.anchorRev+2?'parked':
    s.broken||last.motion!==c.motion||s.worldVersion!==db.prepare('SELECT version FROM society_world WHERE singleton=1').get()?.version?'awaiting-scene':
    last.driver===null?'awaiting-park-commit':row.occupied?'leaving':'driving';
   if(state==='parked'){
    const pose=verifiedDepotParkingPose(world,scope,row.bay,row);
    return pose?{state,pose,motion:row.motion}:null
   }
   if(state==='awaiting-scene')return {state,lastMotion:last.motion};
   return {state,pose:{x:last.x,y:last.y,heading:last.heading},motion:last.motion,speed:last.speed,driver:last.driver};
  });
 }
 function forget(scope){
  if(!scopeOk(scope))return false;
  if(!storage)return scenes.delete(scopeId(scope));
  return transaction(()=>{
   const s=get(scope),c=running(),r=s&&current(s,c),last=s?.ticks.at(-1);
   // Never forget an actual departed/moved scene and recreate it from the
   // original anchor. Only an unchanged, stationary verified parked pose
   // or a completed physical park can be released.
   if(!r?.occupied||!last||last.speed!==0||last.x!==r.x||last.y!==r.y||last.heading!==r.heading)return false;
   return storage.erase(scope);
  });
 }
 return {start:scope=>transaction(()=>startInner(scope)),step:(scope,controls)=>transaction(()=>stepInner(scope,controls)),observe,forget,view};
}
