// Isolated synthetic sector-7 counter. No production account, money or clock writes.
import {address,industries} from '../../site/city2d-jobs.js';
import {civicWorksite,scheduleIntent} from './world63-occupation-duty-scene.mjs';
import {pilotSceneMap,pilotScenePath,pilotSceneAdvance,stepMs} from './world63-occupation-pilot-scene.mjs';
import {createD1OccupationEconomy} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope} from './world63-occupation-economy-contract.mjs';
import {readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
export const scope=Object.freeze({pilotId:'trial-mfg-city1',epoch:'synthetic.pop.mfg.city1.v1',mode:'isolated-nonplayer-v1'});
export const employerId='pilot:trial-mfg-city1:mill',site={city:1,sector:7,plotId:address(1,7).id,floor:1},desk={source:'mapped-default-service-point',room:site.plotId+':1',position:[420,250]};
export const operator='local-10633-10690-0',inspector='local-10631-10691-0';
const marker="(SELECT count(*) FROM pop_pilot_meta)=1 AND EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id='trial-mfg-city1' AND epoch='synthetic.pop.mfg.city1.v1' AND mode='isolated-nonplayer-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE lower(name) IN('accounts','users','bank_accounts','society_world','society_entities','society_receipts','sessions') OR lower(name) GLOB 'pop_pilot_retail_*' OR lower(name) GLOB 'pop_pilot_cleaning_*' OR lower(name) GLOB 'pop_pilot_clinic_*' OR lower(name) GLOB 'pop_pilot_academic_*')";
const fail=reason=>({ok:false,formal:false,reason}), approved=()=>industries[7].input===8&&industries[6].input===7&&industries[7].product==='面粉'&&civicWorksite(pilotSceneMap(),site)?.room===desk.room;
export const seedAuthority=Symbol('isolated approved manufacturing bootstrap');
export async function seedUnit(db,authority){
 if(authority!==seedAuthority||!approved())return fail('not-approved');
 const r=await db.prepare("INSERT INTO pop_pilot_mfg_unit(id,supplier_stock,supplier_cash,factory_cash,buyer_cash,order_remaining) SELECT 1,2,0,64,32,1 WHERE "+marker+" ON CONFLICT(id) DO NOTHING").run();
 return {ok:!!await db.prepare('SELECT id FROM pop_pilot_mfg_unit WHERE '+marker).first(),created:r.meta.changes===1,formal:false};
}
export function manufacturingOwner(db){
 const one=(q,...a)=>db.prepare(q).bind(...a).first(), receipt=id=>one("SELECT * FROM pop_pilot_mfg_receipt WHERE request=? AND "+marker,id);
 const econ=createD1OccupationEconomy(db,{requestedScope:occupationEconomyScope,...scope,serverPrincipal:'private-mfg-owner'});
 const steps={receive:[operator,'base:0'],mill:[operator,'base:0'],inspect:[inspector,'base:2'],ship:[operator,'base:0']};
 async function view(){const unit=await one('SELECT * FROM pop_pilot_mfg_unit WHERE '+marker);return unit?{ok:true,formal:false,unit,currency:'联邦币',paidWages:0,shiftCompleted:false}:fail('wrong-realm');}
 async function perform({step,selection,requestId,batchId,...extra}){
  if(Object.keys(extra).length||!Object.hasOwn(steps,step)||steps[step][0]!==selection||![batchId,requestId].every(s=>typeof s==='string'&&/^[a-zA-Z0-9:_-]{1,65}$/.test(s)))return fail('invalid-action');
  if(!approved())return fail('missing-worksite');
  const prev=await receipt(requestId);if(prev)return prev.step===step&&prev.worker===selection&&prev.batch_id===batchId?{ok:true,replayed:true,formal:false,receipt:prev}:fail('request-conflict');
  const h=await one('SELECT * FROM pop_pilot_duty_head WHERE epoch_id=? AND '+marker,scope.epoch);
  const i=await readPilotLocalIdentity(db,{...scope,localId:selection});if(!h||!i?.ok||i.formal!==false||i.synthetic!==true||i.city!==site.city)return fail('no-admitted-identity');
  const a=await econ.readAssignmentForSubject({localId:selection,cid:i.cid,generation:i.generation,identityRevision:i.revision});
  if(!a||a.active!==true||a.formal!==false||a.sector!==7||a.roleKey!==steps[step][1]||a.employerId!==employerId||a.site?.city!==1||a.site.plotId!==site.plotId||a.site.floor!==1||a.desk?.room!==desk.room||a.desk?.source!==desk.source||String(a.desk?.position)!=='420,250')return fail('no-current-factory-job');
  const sh=scheduleIntent(a.shifts,a.shiftGroup,h.world_ms,a.calendar);if(!sh?.scheduled)return fail('off-shift');
  const u=(await view()).unit;if(!u)return fail('missing-unit');
  // Only one event writes stock + matched private cash; receipt, attendance proof, exact
  // head/economy/scene versions and ledger mutation share the same SQLite statement.
  const sr=await one('SELECT seq,body FROM pop_pilot_scene_state WHERE pilot_id=? AND epoch=? AND local_id=?',scope.pilotId,scope.epoch,selection);if(!sr)return fail('no-scene');
  const v=JSON.parse(sr.body);let walk=null;const x=v.position?.[0];
  if(step==='receive'&&x===420){
   const map=pilotSceneMap(),path=pilotScenePath(map,desk.room,1,v.position,[460,250]);
   if(!path||v.phase!=='arrived'||v.room!==desk.room||v.position[1]!==250||v.crossedDoors!==2||stepMs!==8000||!scheduleIntent(a.shifts,a.shiftGroup,h.world_ms+stepMs,a.calendar)?.scheduled)return fail('machine-unavailable');
   const {results:others}=await db.prepare('SELECT body FROM pop_pilot_scene_state WHERE pilot_id=? AND epoch=? AND local_id!=?').bind(scope.pilotId,scope.epoch,selection).all();
   const move=pilotSceneAdvance(map,{...v,segments:[path],segment:0,cursor:0,phase:'work-interior'},others.map(o=>JSON.parse(o.body)),{worldMs:h.world_ms,motionMs:h.motion_ms});
   if(move.phase!=='arrived'||String(move.position)!=='460,250'||move.walked<=v.walked)return fail('machine-path-blocked');
   // The normal scene owner consumes a three-segment home/street/work route.
   // Append the verified machine walk to the existing indoor segment, keeping
   // previous actual commute/door evidence and accumulating the true cursor.
   const last=v.segments?.[2];
   if(v.segments?.length!==3||v.segment!==2||last?.room!==v.room||String(last?.pts?.at(-1))!==String(v.position)||v.cursor!==last.distance)return fail('invalid-commute-record');
   move.segments=[...v.segments.slice(0,2),{...last,pts:[...last.pts,...path.pts.slice(1)],len:[...last.len,...path.len.slice(1).map(n=>last.distance+n)],distance:last.distance+path.distance}];
   move.segment=2;move.cursor=last.distance+move.cursor;
   move.lastReceipt=requestId;walk=JSON.stringify(move);
  }else if(x!==(selection===operator?460:420))return fail('wrong-workstation');
  const q=`INSERT INTO pop_pilot_mfg_receipt SELECT ?,?,?,?,?,?,h.world_ms,r.shift_start,r.request_id,?,?
 FROM pop_pilot_duty_head h JOIN pop_pilot_duty_receipt r ON r.epoch_id=h.epoch_id
 JOIN pop_pilot_duty_binding b ON b.epoch_id=r.epoch_id AND b.actor_index=r.actor_index AND b.cid=r.cid AND b.generation=r.generation AND b.assignment_id=r.assignment_id AND b.assignment_rev=r.assignment_rev AND b.employer_id=r.employer_id AND b.employer_rev=r.employer_rev AND b.role_key=r.role_key
 JOIN pop_pilot_scene_state s ON s.epoch=h.epoch_id AND s.pilot_id=? AND s.local_id=? AND s.cid=r.cid AND s.generation=r.generation
 WHERE `+marker+` AND h.epoch_id=? AND h.world_version=? AND h.scene_rev=? AND h.world_ms=? AND h.motion_ms=?
 AND r.kind='checkin' AND r.cid=? AND r.generation=? AND r.actor_index=? AND b.identity_rev=? AND r.assignment_id=? AND r.assignment_rev=? AND r.employer_id=? AND r.employer_rev=? AND r.role_key=? AND r.shift_start=? AND r.performed_at<=h.world_ms
 AND json_extract(s.body,'$.seq')=s.seq AND json_extract(s.body,'$.phase')='arrived' AND json_extract(s.body,'$.room')=? AND s.seq=? AND json_extract(s.body,'$.position[0]')=? AND json_extract(s.body,'$.position[1]')=250 AND json_extract(s.body,'$.crossedDoors')=2 AND json_extract(s.body,'$.assignmentId')=r.assignment_id AND json_extract(s.body,'$.assignmentRevision')=r.assignment_rev AND json_extract(s.body,'$.identityRevision')=b.identity_rev
 AND EXISTS(SELECT 1 FROM pop_pilot_economy_head WHERE pilot_id=s.pilot_id AND epoch=h.epoch_id AND revision=?) LIMIT 1`;
  let r;try{r=await db.prepare(q).bind(requestId,step,selection,i.cid,i.generation,u.rev,batchId,walk,scope.pilotId,selection,scope.epoch,h.world_version,h.scene_rev,h.world_ms,h.motion_ms,i.cid,i.generation,i.actorIndex,i.revision,a.assignmentId,a.assignmentRevision,employerId,a.employerContractRevision,a.roleKey,sh.shiftStart,desk.room,sr.seq,x,a.economyRevision).run();}catch{const won=await receipt(requestId);return won&&won.step===step&&won.worker===selection&&won.batch_id===batchId?{ok:true,replayed:true,formal:false,receipt:won}:fail('receipt-or-work-conflict');}
  return r?.meta?.changes>0?{ok:true,formal:false,replayed:false,receipt:await receipt(requestId)}:fail('no-current-desk-attendance');
 }
 return {view,perform};
}
