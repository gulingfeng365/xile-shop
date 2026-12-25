// Private minimum cleaning mechanism. There is no existing authoritative
// public cleanliness/waste ledger, so this is an explicitly approved isolated
// work order on actual built floor coordinates, never formal pollution/gear.
import {pilotSceneMap,pilotScenePath,pilotSceneAdvance,stepMs} from './world63-occupation-pilot-scene.mjs';
import {readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {createD1OccupationEconomy} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope} from './world63-occupation-economy-contract.mjs';
import {occupationRole} from './world63-occupation-roster.mjs';
import {scheduleIntent,civicWorksite} from './world63-occupation-duty-scene.mjs';

export const cleaningPilotBootstrap=Symbol('approved-private-cleaning-work-order');
export const approvedProposedCleanerRole=Object.freeze({sector:9,key:'extra:cleaner',title:'保洁员',duty:'公共区域清洁',proposed:true});
const key=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,100}$/.test(x),local=x=>typeof x==='string'&&/^local-\d{1,5}--?\d{1,5}-\d{1,3}$/.test(x),N=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const mode='isolated-nonplayer-v1',roleKey=approvedProposedCleanerRole.key,scopeOk=c=>key(c?.pilotId)&&key(c?.epoch)&&c.epoch.startsWith('synthetic.')&&c.mode===mode;
const no=code=>({ok:false,code,formal:false,clock:'private-discrete-test-clock'}),yes=x=>({ok:true,formal:false,clock:'private-discrete-test-clock',...x});
const guard="(SELECT count(*) FROM pop_pilot_meta)=1 AND EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=? AND epoch=? AND mode='isolated-nonplayer-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))";
const headKeys=['epochId','worldVersion','sceneRevision','worldMs','motionMs'];
const same=(a,b,keys)=>!!(a&&b&&keys.every(k=>a[k]===b[k]));
const desk=[420,250],patchPoint=[300,420],dropPoint=[205,245],room=city=>'district-'+city+'-9:1';
const at=(v,r,p)=>v?.room===r&&v.position?.[0]===p[0]&&v.position?.[1]===p[1];
const pair=(a,b)=>Array.isArray(a)&&a.length===2&&a[0]===b[0]&&a[1]===b[1];
function sources(db,scope){
 const base=[scope.pilotId,scope.epoch],one=(sql,...args)=>db.prepare(sql).bind(...args).first(),
 head=()=>one("SELECT epoch_id AS epochId,world_version AS worldVersion,scene_rev AS sceneRevision,world_ms AS worldMs,motion_ms AS motionMs FROM pop_pilot_duty_head WHERE epoch_id=? AND scope='private-pop-duty-d1-v1' AND "+guard,scope.epoch,...base),
 job=()=>one('SELECT * FROM pop_pilot_cleaning_job WHERE pilot_id=? AND epoch=? AND '+guard,...base,...base),
 receipt=requestId=>one('SELECT * FROM pop_pilot_cleaning_actions WHERE pilot_id=? AND epoch=? AND request_id=? AND '+guard,...base,requestId,...base);
 return {base,one,head,job,receipt};
}
export async function initializePrivateCleaningPilot(db,scope,proof,authority){
 if(authority!==cleaningPilotBootstrap||!scopeOk(scope)||proof?.source!=='approved-synthetic-cleaning-work-order'||proof.formal!==false||!key(proof.workOrder)||!key(proof.proofId)||!key(proof.employerId)||
  !proof.employerId.startsWith('pilot:')||!N(proof.city,0,62)||proof.room!==room(proof.city)||!pair(proof.patch,patchPoint)||!pair(proof.disposal,dropPoint)||
  !N(proof.dirt,1,100)||!N(proof.clothCharges,1,20)||!N(proof.bags,1,20))return no('cleaning-bootstrap-unapproved');
 try{
  const c=sources(db,scope),h=await c.head(),map=pilotSceneMap(),site=civicWorksite(map,{city:proof.city,sector:9,plotId:'district-'+proof.city+'-9',floor:1});
  if(!h||!site||site.room!==proof.room||!pilotScenePath(map,proof.room,proof.city,desk,proof.patch)||!pilotScenePath(map,proof.room,proof.city,proof.patch,proof.disposal))return no('cleaning-floor-or-path-unavailable');
  const previous=await c.job();
  if(previous)return previous.work_order===proof.workOrder&&previous.proof_id===proof.proofId&&previous.employer_id===proof.employerId?yes({replayed:true}):no('cleaning-proof-conflict');
  const row=await c.one('INSERT INTO pop_pilot_cleaning_job(pilot_id,epoch,work_order,proof_id,employer_id,city,room,patch_x,patch_y,drop_x,drop_y,dirt,cloth,bags,held,collected) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,0) RETURNING revision',
   ...c.base,proof.workOrder,proof.proofId,proof.employerId,proof.city,proof.room,...proof.patch,...proof.disposal,proof.dirt,proof.clothCharges,proof.bags);
  return row?.revision===1?yes({replayed:false}):no('cleaning-bootstrap-unavailable');
 }catch{return no('cleaning-bootstrap-unavailable')}
}
export function createPrivateCleaningOwner(db,scope){
 if(!scopeOk(scope)||!db?.prepare)throw Error('isolated cleaning scope required');
 const c=sources(db,scope),map=pilotSceneMap(),economy=createD1OccupationEconomy(db,{requestedScope:occupationEconomyScope,pilotId:scope.pilotId,epoch:scope.epoch,serverPrincipal:'private-cleaning-service',additionalRoles:[approvedProposedCleanerRole]});
 async function resolve(selection){
  if(!local(selection))return null;
  const h=await c.head();if(!h||!N(h.worldVersion,1)||!N(h.sceneRevision,1)||!N(h.worldMs)||!N(h.motionMs))return null;
  const i=await readPilotLocalIdentity(db,{...scope,localId:selection});if(!i?.ok||i.formal!==false||i.synthetic!==true)return null;
  const a=await economy.readAssignmentForSubject({localId:selection,cid:i.cid,generation:i.generation,identityRevision:i.revision});
  if(!a||a.formal!==false||a.active!==true||a.sector!==9||a.roleKey!==roleKey||!occupationRole(a,roleKey,[approvedProposedCleanerRole])||a.city!==i.city||a.site?.plotId!=='district-'+i.city+'-9'||a.site.floor!==1||a.desk?.room!==room(i.city)||!pair(a.desk.position,desk)||!N(a.employerContractRevision,1))return null;
  const row=await c.one('SELECT * FROM pop_pilot_scene_state WHERE pilot_id=? AND epoch=? AND local_id=? AND '+guard,...c.base,selection,...c.base);
  if(!row||row.cid!==i.cid||row.generation!==i.generation)return null;
  const v=JSON.parse(row.body);
  if(v.seq!==row.seq||v.room!==room(i.city)||v.identityRevision!==i.revision||v.assignmentId!==a.assignmentId||v.assignmentRevision!==a.assignmentRevision||v.employerId!==a.employerId||v.employerRevision!==a.employerContractRevision||v.roleKey!==roleKey||v.crossedDoors!==2)return null;
  const sh=scheduleIntent(a.shifts,a.shiftGroup,h.worldMs,a.calendar);if(!sh?.scheduled)return null;
  const check=await c.one("SELECT * FROM pop_pilot_duty_receipt WHERE epoch_id=? AND actor_index=? AND cid=? AND generation=? AND assignment_id=? AND assignment_rev=? AND employer_id=? AND employer_rev=? AND role_key=? AND shift_start=? AND kind='checkin' AND "+guard,scope.epoch,i.actorIndex,i.cid,i.generation,a.assignmentId,a.assignmentRevision,a.employerId,a.employerContractRevision,roleKey,sh.shiftStart,...c.base);
  if(!check||check.performed_at>h.worldMs)return null;
  const j=await c.job();if(!j||j.city!==i.city||j.employer_id!==a.employerId||j.room!==v.room||!pair([j.patch_x,j.patch_y],patchPoint)||!pair([j.drop_x,j.drop_y],dropPoint))return null;
  return same(h,await c.head(),headKeys)?{h,i,a,row,v,j,sh,check}:null;
 }
 function startPath(k,destination,phase){
  const p=pilotScenePath(map,k.v.room,k.i.city,k.v.position,destination);if(!p)return null;
  const nested={city:k.i.city,room:k.v.room,position:k.v.position.slice(),segments:[p],seq:0,segment:0,cursor:0,walked:0,waitMs:0,phase:'home-interior',crossedDoors:0,visitedRooms:[k.v.room]};
  return {...k.v,seq:k.v.seq+1,phase,cleaningJourney:nested};
 }
 function walk(k,phase,done){
  if(k.v.phase!==phase||!k.v.cleaningJourney)return null;
  const n=pilotSceneAdvance(map,k.v.cleaningJourney,[],k.h);
  return {...k.v,seq:k.v.seq+1,phase:n.phase==='arrived'?done:phase,room:n.room,position:n.position,cleaningJourney:n};
 }
 function serviceProof(k,q){
  // The actual work order has been cleaned and its generated waste physically
  // moved to the explicitly approved synthetic collection point beside the
  // actual floor's counter. Receipt matches the same admitted occupation.
  if(k.v.phase!=='disposal-ready'||!at(k.v,k.j.room,dropPoint)||k.v.cleaningJourney?.phase!=='arrived'||k.j.dirt!==0||k.j.held<=0||k.j.bags<=0||
    k.check.performed_at>k.h.worldMs)return null;
  return {ok:true,service:'cleaning',label:'清洁及废弃物交接',phase:'completed',performedAt:k.h.worldMs,scope:'isolated-cleaning-service-owner',formal:false,
   receiptId:'cleaner:'+q,workOrder:k.j.work_order,completedShift:false,payable:false,dispatchEligible:false};
 }
 const fields=(k,v=k.v,j=k.j,service=null)=>({worker:{localId:k.i.id,phase:v.phase,room:v.room,x:v.position[0],y:v.position[1],role:'保洁员',actualWorkplace:true},
  job:{workOrder:j.work_order,room:j.room,dirt:j.dirt,clothCharges:j.cloth,bags:j.bags,wasteHeld:j.held,wasteCollected:j.collected,completed:j.completed===1,patch:[j.patch_x,j.patch_y],collectionPoint:[j.drop_x,j.drop_y],collectionPointKind:'approved-synthetic-point-near-mapped-counter',ledger:'isolated-cleaning-only'},
  service:service?{label:service.label,completedShift:false,payable:false}:null});
 async function action(op,q={}){
  if(!key(q.requestId)||!local(q.selection)||Object.keys(q).some(k=>k!=='requestId'&&k!=='selection'))return no('invalid-request');
  try{
   const k=await resolve(q.selection);if(!k)return no('cleaning-worker-or-work-order-unavailable');
   const old=await c.receipt(q.requestId);
   if(old)return old.worker_id===q.selection&&old.op===op&&old.cid===k.i.cid&&old.generation===k.i.generation&&old.assignment_id===k.a.assignmentId&&old.assignment_rev===k.a.assignmentRevision?yes({replayed:true,...fields(k)}):no('request-conflict');
   if(k.j.completed)return no('cleaning-work-order-complete');
   let v=k.v,j={...k.j},step=0,service=null;
   if(op==='start'){if(v.phase!=='arrived'||!at(v,k.j.room,desk))return no('cleaning-worker-not-at-start');v=startPath(k,patchPoint,'cleaning-transit');}
   if(op==='walk'){v=walk(k,'cleaning-transit','cleaning-ready');step=stepMs;}
   if(op==='clean'){
    if(v.phase!=='cleaning-ready'||!at(v,k.j.room,patchPoint)||v.cleaningJourney?.phase!=='arrived'||j.dirt<=0||j.cloth<=0)return no('actual-cleaning-point-or-supplies-unavailable');
    const removed=Math.min(j.dirt,25);j.dirt-=removed;j.cloth--;j.held+=removed;
    v={...v,seq:v.seq+1,phase:j.dirt===0?'patch-clean':'cleaning-ready'};step=stepMs;
   }
   if(op==='return'){if(v.phase!=='patch-clean'||j.dirt!==0||j.held<=0)return no('patch-not-clean');v=startPath(k,dropPoint,'disposal-transit');}
   if(op==='return-walk'){v=walk(k,'disposal-transit','disposal-ready');step=stepMs;}
   if(op==='dispose'){service=serviceProof(k,q.requestId);if(!service)return no('actual-waste-delivery-unavailable');j.collected+=j.held;j.held=0;j.bags--;j.completed=1;v={...v,seq:v.seq+1,phase:'cleaning-complete'};}
   if(!v)return no('actual-cleaning-motion-unavailable');
   const vals=[...c.base,q.requestId,q.selection,op,k.h.worldVersion,k.h.sceneRevision,k.h.worldMs,k.h.motionMs,k.a.economyRevision,k.row.seq,k.i.actorIndex,k.i.cid,k.i.generation,k.i.revision,k.a.assignmentId,k.a.assignmentRevision,k.a.employerId,k.a.employerContractRevision,roleKey,k.sh.shiftStart,k.j.revision,k.j.work_order,k.j.proof_id,k.row.body,JSON.stringify(v),k.j.dirt,j.dirt,k.j.cloth,j.cloth,k.j.bags,j.bags,k.j.held,j.held,k.j.collected,j.collected,k.h.worldMs+step,k.h.motionMs+step,service?JSON.stringify(service):null];
   try{await c.one('INSERT INTO pop_pilot_cleaning_actions VALUES('+vals.map(()=>'?').join(',')+') RETURNING request_id',...vals)}catch{return no('cleaning-snapshot-or-receipt-conflict')}
   return yes({replayed:false,...fields(k,v,j,service)});
  }catch{return no('cleaning-owner-unavailable')}
 }
 async function view(selection){
  try{const k=await resolve(selection);if(!k)return no('cleaning-worker-unavailable');
   let service=null;
   if(k.j.completed){
    const r=await c.one("SELECT a.service FROM pop_pilot_cleaning_actions a JOIN pop_pilot_duty_receipt d ON d.epoch_id=a.epoch AND d.request_id='cleaning:'||a.request_id AND d.cid=a.cid AND d.generation=a.generation AND d.assignment_id=a.assignment_id AND d.assignment_rev=a.assignment_rev AND d.employer_id=a.employer_id AND d.employer_rev=a.employer_rev AND d.kind='service' AND d.reference_key='cleaning:'||a.work_order AND d.proof_key='cleaner:'||a.request_id AND d.performed_at=a.expected_ms WHERE a.pilot_id=? AND a.epoch=? AND a.worker_id=? AND a.op='dispose' AND a.work_order=? AND a.after_body=? AND a.after_dirt=? AND a.after_cloth=? AND a.after_bags=? AND a.after_held=? AND a.after_collected=? AND "+guard,...c.base,selection,k.j.work_order,k.row.body,k.j.dirt,k.j.cloth,k.j.bags,k.j.held,k.j.collected,...c.base);
    if(!r)return no('cleaning-service-receipt-unverified');service=JSON.parse(r.service);if(service?.ok!==true||service.service!=='cleaning'||service.completedShift!==false||service.payable!==false)return no('cleaning-service-receipt-unverified');
   }
   return same(k.h,await c.head(),headKeys)?yes(fields(k,k.v,k.j,service)):no('snapshot-changed');
  }catch{return no('cleaning-owner-unavailable')}
 }
 return Object.freeze({start:q=>action('start',q),advance:q=>action('walk',q),clean:q=>action('clean',q),startDisposal:q=>action('return',q),advanceDisposal:q=>action('return-walk',q),dispose:q=>action('dispose',q),view});
}
