// Only the national owner's composed entry binds a road. The browser may
// remember that a driver needs a check, never a plate, token or pose.
import {requestFamilyUse} from './world63-family-mobility-handoff-client.mjs';
const marker='xile.world63.family-resume.v1';
const check=ok=>{if(!ok)throw Error('请在原处重新核验家庭车辆')};
const sameSpot=(a,b)=>a&&b&&a.x===b.x&&a.y===b.y&&
 Math.abs(Math.atan2(Math.sin(a.angle-b.angle),Math.cos(a.angle-b.angle)))<.011;
let road=null;
export function familyRoad(){return road}
export function bindFamilyRoad(host){
 if(road)throw Error('家庭车辆地图重复挂接');
 return road=createFamilyRoad(host);
}

export function createFamilyRoad(host,request=requestFamilyUse){
 let trip=null,checked=false;
 let restoreScope=null,restoreInFlight=false,restoreNext=0,restoreDelay=250,restoreNotified=false;
 const current=t=>trip===t&&!!t&&host.scope()===t.scope;
 const remember=active=>{
  try{
   if(active)sessionStorage.setItem(marker,'1');
   else sessionStorage.removeItem(marker);
  }catch{/* Signed server state is the only source of truth. */}
 };
 function block(t){
  if(!t||trip!==t||t.state==='blocked')return;
  t.state='blocked';t.next=null;
  host.hold(true);
  host.tell('家庭用车尚未核验，已停车。请在原处刷新地图核对。');
 }
 function leave(t,position){
  if(!current(t)||!host.exit(position)){block(t);return false}
  trip=null;remember(false);
  return true;
 }
 function enter(view,restoring){
  const {journey,seat,model}=view.cabin;
  const scope=host.scope(),pose=restoring?view.drive.pose:seat;
  check(!trip&&scope&&journey&&pose&&host.enter(pose,model,restoring));
  checked=true;
  const t=trip={journey,scope,model,state:'boarding',sequence:-1,next:null};
  remember(true);host.hold(true);
  return t;
 }
 function show(view,restoring=false){
  if(!trip&&restoring&&view.phase==='driving'&&view.drive&&view.cabin&&view.actions.sample)enter(view,true);
  const t=trip;
  if(!t)return;
  if(!current(t))return block(t);
  if(view.walk?.journey===t.journey&&view.walk.atDoor)return leave(t,view.walk.position);
  if(view.cabin?.journey!==t.journey||view.cabin.model!==t.model)return block(t);
  if(view.phase==='reserved'&&t.state==='boarding')return leave(t,null);
  if(!view.drive||!view.actions.sample||view.phase!=='driving')return block(t);
  if(t.state!=='boarding')return; // An older UI read must never replace a newer movement receipt.
  if(!sameSpot(view.drive.pose,host.pose()))return block(t);
  Object.assign(t,{state:'driving',sequence:view.drive.sequence,next:view.actions.sample,pose:view.drive.pose,last:0});
  host.hold(false);
 }
 // Run inside the original serialized position chain. Never report a
 // walking position on the roadway while the signed seat is restoring.
 async function beforeSample(){
  if(trip){
   if(host.scope()&&!current(trip))block(trip);
   return current(trip)&&trip.state!=='blocked'&&trip.state!=='committing';
  }
  if(checked)return true;
  try{checked=sessionStorage.getItem(marker)!=='1'}catch{checked=true}
  if(checked)return true;
  const scope=host.scope();
  if(!scope)return false;
  if(scope!==restoreScope){
   restoreScope=scope;restoreNext=0;restoreDelay=250;restoreNotified=false;
  }
  if(restoreInFlight||performance.now()<restoreNext)return false;
  // Only a positive same-scope server read may consume the pending marker.
  // A failed GET is not proof of a free pedestrian or a released seat.
  // The original heartbeat will retry; no POST is replayed, no manual
  // recheck action, timer, input clearing or local position overwrite.
  const defer=()=>{
   if(scope===host.scope()&&scope===restoreScope&&!trip){
    restoreNext=performance.now()+restoreDelay;
    restoreDelay=Math.min(4000,restoreDelay*2);
    if(!restoreNotified){restoreNotified=true;host.tell('家庭车辆状态正在后台恢复。')}
   }
   return false;
  };
  restoreInFlight=true;
  try{
   const view=await request();
   if(trip||scope!==host.scope())return false;
   if(view?.phase==='driving'){
    if(!view.drive||!view.cabin||!view.actions?.sample)return defer();
    show(view,true);
   }else if(['available','waiting','offered','reserved','pending','parked','entrance','returning','door'].includes(view?.phase)){
    if(view.drive||view.cabin&&view.phase!=='reserved'||!view.actions)return defer();
    checked=true;remember(false);
   }else return defer();
   return !trip&&checked||current(trip)&&trip.state==='driving';
  }catch{return defer()}
  finally{restoreInFlight=false}
 }
 async function reconcile(t){
  // Never replay a failed or interrupted command. Re-read the committed
  // state while the map, not the disposable dialog, still owns the seat.
  if(!current(t))return block(t);
  try{show(await request())}catch{block(t)}
 }
 async function ack(sample,result){
  if(!trip)return;
  const t=trip;
  if(!current(t)||result.paused)return block(t);
  if(!['driving','parking'].includes(t.state))return;
  if(!sample.vehicle||!sample.driving||sample.room!=='street')return block(t);
  const stationary=sameSpot(t.pose,sample);
  if(t.state==='driving'&&stationary&&performance.now()-t.last<1200)return;
  try{
   const seq=t.sequence;
   const r=await request(t.next);
   check(current(t)&&r.ok&&r.sequence===seq+1&&r.next&&t.state!=='blocked');
   Object.assign(t,{sequence:r.sequence,next:r.next,last:performance.now(),
    pose:{x:sample.x,y:sample.y,angle:sample.angle}});
   host.accept();
  }catch{block(t)}
 }
 async function park(view,read){
  const t=trip;
  check(current(t)&&t.state==='driving'&&view.cabin?.journey===t.journey&&host.stopped());
  const spot=host.pose();
  t.state='parking';host.hold(true);
  try{
   check(await host.refresh());
   await new Promise(resolve=>setTimeout(resolve,300));
   // Keep the last acknowledged position and the parking CAS on one
   // heartbeat chain. A stop receipt for another place is never reused.
   return await host.withSample(async()=>{
    check(current(t)&&t.state==='parking'&&sameSpot(spot,host.pose()));
    const live=await read();
    check(current(t)&&live.cabin?.journey===t.journey&&live.drive?.sequence===t.sequence&&
     sameSpot(spot,live.drive.pose)&&live.actions.park);
    // Stop the next queued heartbeat until the post-commit read decides
    // whether to seat the driver or to leave through the verified door.
    t.state='committing';
    return read(live.actions.park);
   });
  }finally{
   await reconcile(t);
   if(current(t)&&['parking','committing'].includes(t.state)){t.state='driving';host.hold(false)}
  }
 }
 async function confirmPosition(ref,read){
  const scope=host.scope();
  check(!trip&&scope&&ref&&await host.refresh()&&host.scope()===scope);
  const held=await read(ref);
  check(held.ok&&held.stationary===true&&!trip&&host.scope()===scope);
  return scope;
 }
 async function submit(op,view,read){
  const action=view.actions[op];
  check(action);
  if(op==='preparePickup'){
   const scope=Object.hasOwn(view,'footing')?await confirmPosition(view.footing,read):host.scope();
   check(!trip&&scope);
   return host.withSample(()=>{
    check(!trip&&host.scope()===scope);
    return read(action);
   });
  }
  if(op==='park')return park(view,read);
  if(op!=='depart')return read(action);
  const t=enter(view,false);
  try{
   return await host.withSample(()=>{
    check(current(t)&&t.state==='boarding'&&sameSpot(view.cabin.seat,host.pose()));
    return read(action);
   });
  }finally{await reconcile(t)}
 }
 return {show,ack,submit,confirmPosition,beforeSample,active:()=>current(trip)&&trip.state==='driving'};
}
