// Private two-person nonplayer base-map motion owner. Test clock is explicitly
// discrete and never reads browser time/position or formal clock/traffic.
// Persistent scene + receipt + duty head update are one SQL transaction trigger.
// Existing pilot identity and committed economic appointment are separately read.
import {readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {occupationEconomyScope} from './world63-occupation-economy-contract.mjs';
import {createD1OccupationEconomy} from './world63-occupation-economy-d1.mjs';
import {openD1DutyPilot,dutyD1Scope} from './world63-occupation-duty-d1.mjs';
import {multiSceneVersion,roleWorkstation,pilotServicePoint,readMultiSceneConfig} from './world63-occupation-pilot-scene-v2.mjs';
import {civicWorksite,scheduleIntent} from './world63-occupation-duty-scene.mjs';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {address} from '../../site/city2d-jobs.js';
import {identity,locate} from '../../site/city2d-routine.js';
import {blocker} from '../../site/city2d-geometry.js';
import {findFootPath} from '../../site/city2d-journey-guide.js';
import {pedestrianRoadPlace,pedestrianWalkingPenalty} from '../../site/city2d-streets.js';
import {occupiedLanding,pedestrianVehicleBlocked} from '../../site/city2d-traffic.js';
import {crossing,instruction} from '../../site/city2d-junction.js';

export const scenePilotScope='world63-pop-pilot-private-scene-v1',stepMs=8000,pace=32;
const S=(x,max=140)=>typeof x==='string'&&x.length>0&&x.length<=max,N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min;
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),xy=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isFinite);
const same=(a,b,keys)=>a&&b&&keys.every(k=>a[k]===b[k]);
const actorKeys=['localId','actorIndex','cid','generation','identityRevision','assignmentId','assignmentRevision','employerId','employerRevision','roleKey'];
const headKeys=['epochId','worldVersion','sceneRevision','worldMs','motionMs'];
const key=s=>S(s)&&/^[a-zA-Z0-9_.:-]+$/.test(s);
const selector=s=>typeof s==='string'&&/^local-\d{1,5}--?\d{1,5}-\d{1,3}$/.test(s);
const no=code=>({ok:false,code,formal:false,clock:'private-discrete-test-clock'});
const yes=r=>({ok:true,formal:false,clock:'private-discrete-test-clock',...r});
const meta="(SELECT count(*) FROM pop_pilot_meta)=1 AND EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=? AND epoch=? AND mode='isolated-nonplayer-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))";
let world;
const getMap=()=>world??=(expand(region(simulate(0)),0,()=>{}));
const sweep=(a,b)=>{const n=Math.max(1,Math.ceil(d(a,b)/2));return Array.from({length:n+1},(_,i)=>a.map((v,k)=>v+(b[k]-v)*i/n))};
function clear(map,room,city,point){
 if(!xy(point)||blocker(room,...point,map,true))return false;
 if(room!=='street')return true;
 const t=map.at(...point);return t&&(t.place?.area?.city??t.place?.city??t.urbanCity)===city&&pedestrianRoadPlace(t,...point)!=='road';
}
function path(map,room,city,a,b,other=[]){
 // Plan around the observed indoor colleagues as well as mapped obstacles.
 // This is only a route proposal; every later frame repeats collision checks.
 const bodies=other.filter(o=>o.room===room).map(o=>({x:o.position[0],y:o.position[1],c:1,s:0,halfLength:8.25,halfWidth:8.25,level:'surface',kind:'pedestrian'}));
 const ok=(x,y)=>clear(map,room,city,[x,y])&&!occupiedLanding(bodies,x,y);
 if(!ok(...a)||!ok(...b)||d(a,b)>8000)return null;
 const edge=(x,y,u,v)=>sweep([x,y],[u,v]).every(p=>ok(...p));
 let pts=edge(...a,...b)?[a,b]:[a,...(findFootPath(a,b,{width:room==='street'?map.w:840,cell:room==='street'?12:8,maxNodes:24000,passable:ok,edgePassable:edge,costAt:room==='street'?(x,y)=>pedestrianWalkingPenalty(map.at(x,y),x,y):null})??[]),b];
 pts=pts.filter((p,i,l)=>!i||d(p,l[i-1])>1e-6);
 if(pts.length>768||pts.slice(1).some((p,i)=>!edge(...pts[i],...p)))return null;
 const len=[0];for(let i=1;i<pts.length;i++)len.push(len.at(-1)+d(pts[i-1],pts[i]));
 if(len.at(-1)>12000)return null;
 return {room,pts,len,distance:len.at(-1)};
}
function at(seg,c){
 if(c>=seg.distance-1e-7)return seg.pts.at(-1).slice();
 const i=seg.len.findIndex(v=>v>=c);
 if(i<=0)return seg.pts[0];
 const a=seg.pts[i-1],b=seg.pts[i],f=(c-seg.len[i-1])/(seg.len[i]-seg.len[i-1]);return a.map((v,k)=>v+(b[k]-v)*f);
}
function motion(map,s,other,h){
 const v=structuredClone(s),dt=50;let moved=0,waited=0;
 const bodies=room=>other.filter(o=>o.room===room).map(o=>({x:o.position[0],y:o.position[1],c:1,s:0,halfLength:8.25,halfWidth:8.25,level:'surface',kind:'pedestrian'}));
 for(let ms=0;ms<stepMs;ms+=dt){
  if(v.phase==='arrived')break;
  const seg=v.segments[v.segment],end=seg.distance;
  if(v.cursor>=end-1e-7){
   if(v.segment+1===v.segments.length){v.phase='arrived';break}
   const next=v.segments[v.segment+1],p=next.pts[0];
   // Actual doorway adjacency: both stored segments were separately
   // surveyed to and from the mapped entrances. Never cross with a body.
   if(!clear(map,next.room,v.city,p)||occupiedLanding(bodies(next.room),...p)){waited+=dt;continue}
   v.segment++;v.crossedDoors++;v.visitedRooms.push(next.room);v.cursor=0;v.room=next.room;v.position=p.slice();v.phase=v.room==='street'?'street':'work-interior';continue;
  }
  const targetCursor=v.cursor+pace*dt/1000,cursor=targetCursor>=end-1e-7?end:targetCursor,endPos=at(seg,cursor),cuts=[v.cursor,...seg.len.filter(x=>x>v.cursor&&x<cursor),cursor];
  let safe=true,previous=v.position,bs=bodies(v.room);
  for(const z of cuts.slice(1)){
   const target=at(seg,z),points=sweep(previous,target);
   for(let i=1;i<points.length;i++){
    const p=points[i],q=points[i-1],dx=p[0]-q[0],dy=p[1]-q[1];
    if(!clear(map,v.room,v.city,p)||occupiedLanding(bs,...p)||pedestrianVehicleBlocked(bs,...q,...p)){safe=false;break}
    if(v.room==='street'){
     const tile=map.at(...p),node=pedestrianRoadPlace(tile,...p)==='zebra'?crossing(tile):null;
     // Private base-world traffic has no registered cars; still respect actual
     // mapped zebra/signals. Clock and axes use the game road mechanism.
     if(node&&instruction(node,h.worldMs+ms,[],[],h.motionMs+ms).lights[Math.abs(dx)>=Math.abs(dy)?1:0]!==0){safe=false;break}
    }
   }
   if(!safe)break;
   previous=target;
  }
  if(!safe){waited+=dt;continue}
  moved+=cursor-v.cursor;v.cursor=cursor;v.position=endPos.slice();
  if(v.segment===v.segments.length-1&&v.cursor>=end-1e-7)v.phase='arrived';
 }
 v.seq++;v.walked+=moved;v.waitMs+=waited;return v;
}
function safeView(s,h,changed={}){
 if(!s)return null;
 return {localId:s.localId,actorIndex:s.actorIndex,phase:s.phase,city:s.city,room:s.room,x:s.position[0],y:s.position[1],walkedMetres:s.walked/24,
  routeMetres:s.segments.reduce((a,b)=>a+b.distance,0)/24,visitedRooms:s.visitedRooms.slice(),crossedDoors:s.crossedDoors,waitMs:s.waitMs,seq:s.seq,worldMs:h.worldMs,motionMs:h.motionMs,sceneRevision:h.sceneRevision,
  formal:false,clock:'private-discrete-test-clock',navigationOnly:true,externalTrafficSimulated:false,...changed};
}
// Construct protected sources from existing pilot database, not user payload.
// Caller passes genuine gateway scope and approved economy adapter options.
export function createPilotSceneOwner(db,gatewayScope,{economyOptions={},sceneVersion='v1'}={}){
 const {pilotId,epoch}=gatewayScope??{};
 if(!key(pilotId)||!key(epoch)||!epoch.startsWith('synthetic.')||gatewayScope.mode!=='isolated-nonplayer-v1'||!db?.prepare||!db?.batch)throw Error('private pilot scope required');
 const map=getMap(),args=[pilotId,epoch],first=(sql,...v)=>db.prepare(sql).bind(...v).first(),all=async(sql,...v)=>(await db.prepare(sql).bind(...v).all()).results;
 const economy=createD1OccupationEconomy(db,{...economyOptions,requestedScope:occupationEconomyScope,pilotId,epoch,serverPrincipal:'private-pop-scene-read-owner'});
 const headRead=()=>first("SELECT epoch_id AS epochId,world_version AS worldVersion,scene_rev AS sceneRevision,world_ms AS worldMs,motion_ms AS motionMs FROM pop_pilot_duty_head WHERE epoch_id=? AND scope='private-pop-duty-d1-v1' AND "+meta,epoch,...args);
 const head=async()=>{const h=await headRead();return h&&h.epochId===epoch&&N(h.worldVersion,1)&&N(h.sceneRevision,1)&&N(h.worldMs)&&N(h.motionMs)?h:null};
 const row=local=>first('SELECT * FROM pop_pilot_scene_state WHERE pilot_id=? AND epoch=? AND local_id=? AND '+meta,...args,local,...args);
 const replay=req=>first('SELECT * FROM pop_pilot_scene_receipts WHERE pilot_id=? AND epoch=? AND request_id=? AND '+meta,...args,req,...args);
 async function resolve(local){
  if(!selector(local))return null;
  const h=await head();if(!h)return null;
  const id=await readPilotLocalIdentity(db,{pilotId,epoch,localId:local});if(!id.ok||id.formal!==false||!id.synthetic||!N(id.actorIndex,3780)||!id.cid?.startsWith('npc-pilot:'))return null;
  const rawAssignment=await economy.readAssignmentForSubject({localId:local,cid:id.cid,generation:id.generation,identityRevision:id.revision});
  if(!N(rawAssignment?.employerContractRevision,1))return null;
  const a={...rawAssignment,financialEmployerRevision:rawAssignment.employerRevision,employerRevision:rawAssignment.employerContractRevision};
  if(!a||a.formal!==false||a.active!==true||!key(a.assignmentId)||a.cid!==id.cid||a.generation!==id.generation||a.identityRevision!==id.revision||a.city!==id.city||!N(a.economyRevision,1)||!Array.isArray(a.shifts)||!N(a.shiftGroup)||!a.site||!a.desk)return null;
  const residence=readLocalResidentEvidence({city:id.city,localId:local}),site=civicWorksite(map,a.site);
  if(!residence.ok||residence.home.plotId!==id.homePlotId||!xy(residence.home.door)||!site||site.city!==id.city||site.room!==a.desk.room||a.desk.source!=='mapped-default-service-point'||a.site.floor!==1||!xy(a.desk.position)||a.desk.position[0]!==420||a.desk.position[1]!==250)return null;
  let config=null;
  if(sceneVersion===multiSceneVersion){
   config=await readMultiSceneConfig(db,gatewayScope);
   if(!config||config.employerId!==a.employerId)return null;
   const desk=roleWorkstation(map,a.site,a.roleKey);if(!desk)return null;a.desk=desk;
  }else if(sceneVersion!=='v1')return null;
  if(!same(h,await head(),headKeys))return null;
  const subject={localId:local,actorIndex:id.actorIndex,cid:id.cid,generation:id.generation,identityRevision:id.revision,assignmentId:a.assignmentId,assignmentRevision:a.assignmentRevision,employerId:a.employerId,employerRevision:a.employerRevision,roleKey:a.roleKey};
  return {h,id,a,residence,site,subject,config};
 }
 function existing(raw,k){
  if(!raw)return null;try{const v=JSON.parse(raw.body);return same(v,k.subject,actorKeys)&&(k.config?v.sceneVersion===multiSceneVersion:!v.sceneVersion)&&v.seq===raw.seq&&v.city===k.id.city&&xy(v.position)&&Array.isArray(v.segments)&&(v.segments.length===3||(k.config&&v.segments.length===1&&typeof v.serviceTask==='string'))?v:null}catch{return null}
 }
 function initial(k,observed=[]){
  const {id,a,residence,site,h,subject}=k,who=identity(id.id),rest=locate(map,who,residence.routineProof.sampleWorldMs,[],{},false);
  if(rest?.room!==residence.home.room||!xy([rest.x,rest.y]))return null;
  const homeAt=[rest.x,rest.y],exit=[420,490],addr=address(site.city,site.sector),door=map.at(addr.i*width,originY(addr.j)).stops[site.plotId]?.slice(0,2);
  if(!xy(door)||!clear(map,site.room,id.city,a.desk.position))return null;
  // V2 routes around real peers already at their posts when this commute starts.
  // Keep legacy V1 planning untouched; motion still collision-checks every frame.
  const peers=k.config?observed:[];
  const segments=[path(map,residence.home.room,id.city,homeAt,exit,peers),path(map,'street',id.city,residence.home.door,door,peers),path(map,site.room,id.city,exit,a.desk.position,peers)];
  if(segments.some(x=>!x))return null;
  return {...subject,...(k.config?{sceneVersion:multiSceneVersion}:{}),city:id.city,room:residence.home.room,position:homeAt,segments,seq:0,segment:0,cursor:0,walked:0,waitMs:0,phase:'home-interior',visitedRooms:[residence.home.room],crossedDoors:0,lastReceipt:null};
 }
 async function sceneAction(op,request={}){
  const {requestId,selection:local,task}=request;
  const startTask=op==='start-service-task',receiptOp=startTask?'advance-commute':op;
  if(Object.keys(request).some(k=>k!=='requestId'&&k!=='selection'&&!(startTask&&k==='task'))||!key(requestId)||!selector(local)||startTask&&(typeof task!=='string'||task.length>30))return no('invalid-request');
  try{
   const k=await resolve(local);if(!k)return no('identity-appointment-or-worksite-unavailable');
   const {h,subject,a}=k,sh=scheduleIntent(a.shifts,a.shiftGroup,h.worldMs,{...a.calendar,commuteMinutes:30});
   if(!sh||!['go-to-work','work'].includes(sh.intent)||startTask&&(!k.config||sh.intent!=='work'))return no('not-scheduled-for-commute');
   const past=await replay(requestId);
   if(past){
    const p=JSON.parse(past.body);return past.local_id===local&&past.op===receiptOp&&(!k.config||p.commandTag===(startTask?'task:'+task:op))&&same(p,subject,actorKeys)?yes({replayed:true,scene:safeView(p,{worldMs:past.next_ms,motionMs:past.next_motion,sceneRevision:past.expected_scene+1})}):no('request-conflict');
   }
   const raw=await row(local),current=existing(raw,k);
   if(op==='start-commute'&&raw)return no('scene-already-initialized');
   if(op==='advance-commute'&&(!current||!['home-interior','street','work-interior'].includes(current.phase)))return no('no-active-commute');
   if(op==='wait-for-shift'&&(!current||current.phase!=='arrived'||sh.scheduled||!N(sh.shiftStart)||sh.shiftStart<=h.worldMs))return no('no-early-arrival-wait');
    const others=await all('SELECT body FROM pop_pilot_scene_state WHERE pilot_id=? AND epoch=? AND local_id!=? AND '+meta,...args,local,...args);
   if(others.length>=(k.config?.capacity??2))return no('pilot-size-limit');const other=others.map(x=>JSON.parse(x.body));
  let state=op==='start-commute'?initial(k,other):current;
   if(startTask){
    const target=pilotServicePoint(map,k.a.site,k.a.roleKey,task);
    if(!target||!current||current.phase!=='arrived'||current.room!==k.site.room||d(current.position,target)<0.01)return no('unavailable-service-point');
    const onDuty=await duty(local).view(k.id.actorIndex);if(!onDuty?.confirmedOnDuty)return no('no-current-checkin');
    const p=path(map,k.site.room,k.id.city,current.position,target,other);if(!p||p.distance<=0)return no('no-service-footpath');
    state={...current,segments:[p],segment:0,cursor:0,phase:'work-interior',serviceTask:task};
   }
   if(!state)return no('no-verified-home-to-work-path');

   // The independent pilot contains no external occupants or vehicle simulation;
   // collisions with the other registered pilot actor still hold the motion.
   if(op==='wait-for-shift'&&other.some(x=>x.phase!=='arrived'))return no('other-pilot-actor-is-moving');
   const next=op==='start-commute'?state:op==='wait-for-shift'?{...state,seq:state.seq+1}:motion(map,state,other,h);
   if(op==='start-commute'&&other.some(o=>o.room===next.room&&d(o.position,next.position)<16.5))return no('home-entry-occupied');
   if(k.config)next.commandTag=startTask?'task:'+task:op;
   if(op!=='wait-for-shift')next.lastReceipt=requestId;const step=op==='start-commute'?0:op==='wait-for-shift'?Math.min(600000,sh.shiftStart-h.worldMs):stepMs;
   const vals=[pilotId,epoch,requestId,local,subject.actorIndex,subject.cid,subject.generation,subject.identityRevision,a.economyRevision,current?.seq??-1,h.worldVersion,h.sceneRevision,h.worldMs,h.motionMs,h.worldMs+step,h.motionMs+step,receiptOp,JSON.stringify(next)];
   try{await first('INSERT INTO pop_pilot_scene_receipts VALUES('+vals.map(()=>'?').join(',')+') RETURNING request_id',...vals)}
   catch{
    const won=await replay(requestId);
    if(won&&won.local_id===local&&won.op===receiptOp&&(!k.config||JSON.parse(won.body).commandTag===(startTask?'task:'+task:op))&&same(JSON.parse(won.body),subject,actorKeys))return yes({replayed:true,scene:safeView(JSON.parse(won.body),{worldMs:won.next_ms,motionMs:won.next_motion,sceneRevision:won.expected_scene+1})});
    return no('scene-authority-or-concurrency-changed');
   }
   return yes({replayed:false,scene:safeView(next,{worldMs:h.worldMs+step,motionMs:h.motionMs+step,sceneRevision:h.sceneRevision+1})});
  }catch{return no('scene-owner-unavailable')}
 }
 // Each reader rechecks persisted authority and scene, and emits only one
 // exact registered subject. #449 SQL head guard is invalidated by mutations.
 function duty(local){
  // A duty adapter belongs to just one request/one local actor. Every
  // independent reader uses this exact frame; fresh clock/head reads and the
  // D1 transaction guard still detect a source or epoch change. No frame
  // survives a new invocation, and final receipts are never cached.
  let frame;
  const readFrame=async()=>{const k=await resolve(local);if(!k)return null;
   const raw=await row(local),v=existing(raw,k);return v&&same(k.h,await head(),headKeys)?{...k,v}:null;};
  const snap=async index=>{frame??=readFrame();const k=await frame;
   return k&&(index===undefined||k.id.actorIndex===index)?k:null;};
  const clock=async()=>{const h=await head();return h&&{...h,scope:dutyD1Scope,paused:false}};
  const readers={
   readClock:clock,readHead:clock,
   readIdentity:async index=>{const q=await snap(index);return q&&{...q.id,...q.h,scope:dutyD1Scope,ok:true,blocked:[],principalKind:'npc'}},
   readAssignment:async id=>{const q=await snap(id.index);return q&&{...q.a,...q.h,id:q.id.id,cid:q.id.cid,generation:q.id.generation,revision:q.a.assignmentRevision,origin:'authorized-local-placement',scope:dutyD1Scope,confirmed:true,qualificationVerified:true,seatCommitted:true,active:true,verifiedHomeRoom:q.residence.home.room,homeCity:q.id.city,calendar:{...q.a.calendar,commuteMinutes:30}}},
   readEmployer:async employer=>{const q=await snap();return q&&q.a.employerId===employer?{...q.a,...q.h,id:employer,scope:dutyD1Scope,revision:q.a.employerRevision,open:true,placementVerified:true,roles:[q.a.roleKey]}:null},
   readPresence:async id=>{const q=await snap(id.index);return q&&{...q.h,scope:dutyD1Scope,source:'authoritative-scene',id:q.id.id,cid:q.id.cid,generation:q.id.generation,room:q.v.room,city:q.v.city,position:q.v.position,sampleWorldMs:q.h.worldMs}},
   readCheckInEvidence:async id=>{const q=await snap(id.index);if(!q||q.v.phase!=='arrived'||q.v.room!==q.site.room||!q.v.lastReceipt)return null;
    const receipt=await replay(q.v.lastReceipt);if(!receipt||receipt.op!=='advance-commute'||receipt.local_id!==local||JSON.parse(receipt.body).phase!=='arrived')return null;
    const i=scheduleIntent(q.a.shifts,q.a.shiftGroup,q.h.worldMs,q.a.calendar);if(!i?.scheduled)return null;
    const base={...q.h,id:q.id.id,cid:q.id.cid,generation:q.id.generation,scope:dutyD1Scope,assignmentId:q.a.assignmentId,assignmentRevision:q.a.assignmentRevision,room:q.v.room,city:q.v.city,position:q.v.position};
    return {...base,source:'protected-pilot-desk',employerId:q.a.employerId,employerRevision:q.a.employerRevision,shiftStart:i.shiftStart,performedAt:q.h.worldMs,proofKey:'desk:'+q.id.actorIndex+':'+i.shiftStart,movement:{...base,source:'protected-scene-motion',kind:'verified-continuous-interior-presence',receiptId:q.v.lastReceipt,noTeleport:true}};
   }
  };
  return openD1DutyPilot({authorization:dutyD1Scope,scope:dutyD1Scope,db,epochId:epoch,pilotId,map,readers,workplaceVersion:sceneVersion});
 }
 async function checkIn(request={}){
  const {selection:local,requestId}=request;
  if(Object.keys(request).some(k=>k!=='requestId'&&k!=='selection')||!selector(local)||!key(requestId))return no('invalid-request');
  try{const k=await resolve(local);if(!k)return no('identity-appointment-unavailable');
   const v=existing(await row(local),k);if(!v||v.phase!=='arrived')return no('not-at-work-desk');
   const intent=scheduleIntent(k.a.shifts,k.a.shiftGroup,k.h.worldMs,{...k.a.calendar,commuteMinutes:30});
   // Early/leave/off-shift checks must not create even an isolated duty binding.
   if(intent?.scheduled!==true)return no('not-scheduled-for-checkin');
   const adapter=duty(local),bound=await adapter.bind(k.id.actorIndex);if(!bound.ok)return bound;
   const r=await adapter.checkIn(k.id.actorIndex,requestId);if(!r.ok)return r;
   return yes({replayed:r.replayed,attendance:true,scene:safeView(v,k.h,{confirmedOnDuty:(await adapter.view(k.id.actorIndex)).confirmedOnDuty===true})});
  }catch{return no('scene-owner-unavailable')}
 }
 async function view(local){
  try{const k=await resolve(local);if(!k)return no('identity-appointment-unavailable');const s=existing(await row(local),k);if(!s)return yes({scene:null});
   const v=await duty(local).view(k.id.actorIndex),intent=scheduleIntent(k.a.shifts,k.a.shiftGroup,k.h.worldMs,{...k.a.calendar,commuteMinutes:30});
   const scheduledNow=intent?.scheduled===true,waitingForShift=s.phase==='arrived'&&!scheduledNow&&intent?.intent==='go-to-work'&&N(intent.shiftStart)&&intent.shiftStart>k.h.worldMs;
   return same(k.h,await head(),headKeys)?yes({scene:safeView(s,k.h,{confirmedOnDuty:v.confirmedOnDuty===true,waitingForShift,scheduledNow})}):no('snapshot-changed');
  }catch{return no('scene-owner-unavailable')}
 }
 return Object.freeze({startServiceTask:q=>sceneAction('start-service-task',q),startCommute:q=>sceneAction('start-commute',q),advanceCommute:q=>sceneAction('advance-commute',q),waitForShift:q=>sceneAction('wait-for-shift',q),checkIn,view,
  // No existing protected NPC teaching event owner in this pilot yet;
  // never fabricate a student, classroom service or wage receipt.
  performService:async()=>no('actual-service-owner-unavailable')});
}

export {path as pilotScenePath,motion as pilotSceneAdvance,getMap as pilotSceneMap};
