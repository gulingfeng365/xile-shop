// Private adapter. The map owner supplies the actual #1007 exports and
// the current, approved member/vehicle selection. No schema installation,
// new identity, position input, public mount or payment path.
import {createFamilySessionHandler,familyGatewayAuthority,familyVehiclePath} from './world63-family-mobility-gateway.mjs';
import {familyStopFields} from './world63-family-mobility-activities.mjs';
import {readFamily} from './world63-family-mobility.mjs';
import {readRegisteredVehicleKey} from './world63-registered-vehicle-key.mjs';
import {confirmFooting} from './world63-family-mobility-footing.mjs';

export const familyHandoffAuthority=Symbol('family vehicle assignment owner');
export const familyHandoffPath=familyVehiclePath+'/use';
const response=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store',
 'Vary':'Cookie, X-Xile-Map-Mode','Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff'}});
const deny=(status=409)=>response({error:status===409?'check-again':'unavailable'},status);
const match=(a,b)=>a&&Object.keys(b).every(k=>a[k]===b[k]);
const word=v=>typeof v==='string'&&v.length>0&&v.length<=128&&v.trim()===v;
const digest=async values=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
 new TextEncoder().encode(JSON.stringify(values)))),x=>x.toString(16).padStart(2,'0')).join('');
const person=m=>[m.ordinal,m.cid,m.generation,m.revision];
const player=(family,n)=>family?.members.find(m=>m.sourceKind==='player'&&m.ordinal===n);
const purposeNames=new Map([['work','通勤'],['school','上学'],['shopping','购物'],
 ['escort','接送'],['long-distance','跨城出行'],['home','回家']]);
const walking=['advance','hold','turnBack','handoff'];

function actionReference(frame,selection,op,seq,walk){
 return digest(['family-use-action-v1',frame.grant,selection.ordinal,selection.memberLabel,
  selection.activityRef,selection.expires,op,seq??null,walk?.grant??null,
  op==='grant'?familyStopFields(selection.intent):null]);
}

async function resolve(env,{pin,subject,motion,clock},selection,input){
 if(!match(selection,subject)||selection.verified!==true||selection.canUse!==true||
   selection.classification!=='private'||!word(selection.manifestId)||!word(selection.selectionId)||
   !word(selection.memberLabel)||!word(selection.activityRef)||selection.memberLabel.length>32||!Number.isSafeInteger(selection.expires))return null;
 const {manifestId,ownerOrdinal,driverOrdinal,vehicleInstanceId}=selection;
 const {uid,ordinal}=subject;
 if(ordinal!==ownerOrdinal&&ordinal!==driverOrdinal)return null;
 const db=env.XILE_DB;
 // A valid, already-issued next-sample token can use #1007's two-person
 // motion CAS. Reuse its pinned civil revisions, not a full new census
 // or a new vehicle card for every wheel movement.
 if(input&&ordinal===driverOrdinal&&word(vehicleInstanceId)){
  const row=await db.prepare(`SELECT seq,grant_request prev,json_extract(detail,'$.binding') link
   FROM world63_family_vehicle_live_v1 WHERE driver=? AND vehicle_id=? AND stage='driving'`)
   .bind(uid,vehicleInstanceId).first();
  if(row){
   const {owner,driver}=JSON.parse(row.link);
   if(owner.ordinal===ownerOrdinal&&driver.ordinal===driverOrdinal){
    const current=await bind({pin,subject,motion,clock},selection,owner,driver);
    if(current.canDrive&&current.frame.grant===row.prev&&
      input.actionRef===await actionReference(current.frame,selection,'sample',row.seq))
     return {...current,sample:row.seq};
   }
  }
 }
 const family=await readFamily(db,{...pin,manifestId});
 const owner=player(family,ownerOrdinal),driver=player(family,driverOrdinal);
 const viewer=player(family,ordinal);
 if(!owner||!driver||viewer?.sourceKey!==uid||viewer.stateHash!==subject.stateHash||
   driver.lifeState!=='active'||driver.age<18||!Number.isSafeInteger(driver.age))return null;
 if(selection.activeSelection&&(!match(owner,selection.selectedOwner)||!match(driver,selection.selectedDriver)))return null;
 const title=await readRegisteredVehicleKey(db,{ok:true,actor:{...owner,uid:owner.sourceKey},
  epoch:{id:pin.epochId,at:pin.epochAt},clock:{worldMs:pin.worldMs,paused:false},expectedVersion:pin.worldVersion});
 if(title?.tenure!=='owned'||title.vehicleInstanceId!==vehicleInstanceId)return null;
 return bind({pin,subject,motion,clock},selection,owner,driver);
}

async function bind({pin,subject,motion,clock},selection,owner,driver){
 const {manifestId,ownerOrdinal,driverOrdinal,selectionId,vehicleInstanceId,licence,intent,expires}=selection;
 const {uid,ordinal}=subject;
 // Stable through movement and world ticks. A new selection is required
 // after the trip, a change of members, sale or replacement of the vehicle.
 const grant=await digest(['family-use-v1',pin.epochId,pin.epochAt,pin.householdId,manifestId,
  subject.topologyHash,selectionId,selection.activityRef,intent?.purpose,vehicleInstanceId,person(owner),person(driver)]);
 const canDrive=match(licence,{cid:driver.cid,generation:driver.generation,worldVersion:pin.worldVersion,valid:true})&&
  Number.isSafeInteger(licence.until)&&licence.until>pin.worldMs;
 const frame={...pin,uid,manifestId,ownerOrdinal,driverOrdinal,grant,expires,tenure:'private',intent,licence,parkingCity:selection.parkingCity,
  activeSelection:selection.activeSelection,originRevision:selection.originRevision,
  map:motion.map,topologyHash:motion.topologyHash,nowMs:motion.nowMs,resolveCity:motion.resolveCity,
  clockRunning:motion.clockRunning,processedMs:motion.processedMs,processedClock:clock,
  ...(motion.staticMotionFence?{staticMotionFence:motion.staticMotionFence}:{})};
 return {frame,canDrive,ownerKey:owner.sourceKey,mine:ownerOrdinal===ordinal,atWheel:driverOrdinal===ordinal};
}

// A newly granted return journey may still have a private walking head
// from the preceding stop. Resynchronise it by its original grant; never
// treat a new approval as authority to move the person to the car.
async function previousStop(db,q,owner,vehicle){
 const row=await db.prepare(`SELECT e.grant_request prior FROM world63_family_vehicle_walk_v1 w
  JOIN world63_family_vehicle_ends_v1 e USING(driver,request)
  JOIN society_entities h ON h.kind='people' AND h.entity_id=e.owner
  WHERE w.driver=? AND e.owner=? AND e.vehicle_id=?
   AND json_extract(e.details,'$.binding.householdId')=?
   AND json_extract(e.details,'$.exit.parkingRevision')=json_extract(h.body,'$.caravan.vehicleParking.revision')
   AND json_extract(h.body,'$.caravan.vehicleInstanceId')=e.vehicle_id`)
  .bind(q.uid,owner,vehicle,q.householdId).first();
 return row?{...q,grant:row.prior}:null;
}

function permitted(phase,op,canDrive,frame){
 if(['cancel','revoke'].includes(op))return true;
 if(op==='turnBack')return phase==='entrance';
 if(!canDrive)return false;
 if(op==='grant'&&!purposeNames.has(frame.intent?.purpose))return false;
 if(op==='grant'||op==='renew')return frame.expires>frame.worldMs&&frame.expires<=frame.licence.until;
 return ['preparePickup','depart','park'].includes(op);
}

// A travel plan does not yet carry the owner's key. The signed summary
// can advertise driving only for the same live grant as the /use handler.
export async function hasFamilyDrivingGrant(env,identity,selection,drive,capability){
 if(capability!==familyHandoffAuthority||!selection?.licence||selection.driverOrdinal!==identity.subject.ordinal||
  selection.expires<=identity.subject.worldMs)return false;
 const current=await resolve(env,identity,selection,null);
 if(!current?.canDrive||!current.atWheel)return false;
 const card=await drive.familyDriveCard(env.XILE_DB,current.frame,drive.familyDriveAuthority);
 return ['offered','reserved','driving'].includes(card.phase);
}

export function createFamilyHandoff({drive,readAssignment,mapLink=false}={},capability){
 if(capability!==familyHandoffAuthority||typeof readAssignment!=='function'||
   typeof drive?.familyDriveAuthority!=='symbol'||['familyDriveCard','familyDriveCommand','resumeFamilyCabin',
    'recordFamilyMotion','familyArrival'].some(k=>typeof drive[k]!=='function'))return null;
 const auth=drive.familyDriveAuthority;
 return createFamilySessionHandler('use',async(env,identity,input)=>{
  const selection=await readAssignment(env,identity.subject);
  const current=await resolve(env,identity,selection,input);
  if(!current)return deny(404);
  const {frame:q,mine,canDrive,atWheel}=current,db=env.XILE_DB;
  if(Number.isSafeInteger(current.sample)){
   const saved=await drive.recordFamilyMotion(db,q,current.sample,auth);
   return response({ok:true,sequence:saved.sequence,next:await actionReference(q,selection,'sample',saved.sequence)});
  }
  const {phase,actions}=await drive.familyDriveCard(db,q,auth);
  const cabin=mapLink===true&&atWheel&&canDrive&&!input&&['reserved','driving'].includes(phase)?
   await drive.readFamilyCabinForMap(db,q,auth):null;
  if(cabin&&cabin.stage!==phase)return deny();
  const track=atWheel&&canDrive&&phase==='driving'?cabin??await drive.resumeFamilyCabin(db,q,auth):null;
  const walkFrame=!atWheel?null:phase==='offered'?await previousStop(db,q,current.ownerKey,selection.vehicleInstanceId):
   ['parked','entrance','returning','door'].includes(phase)?q:null;
  const walk=walkFrame?await drive.familyArrival(db,walkFrame,{op:'read'},auth):null;
  // A seated driver can continue through a narrow spot. A safe door
  // and all of the original parking checks still precede an exit.
  const available=actions.filter(op=>permitted(phase,op,canDrive,q)&&(op!=='park'||track?.hasDoor));
  if(track?.stage==='driving')available.push('sample');
  if(walk){
   available.push('hold','handoff');
   if(walk.atEntrance&&!available.includes('turnBack'))available.push('turnBack');
   if(!walk.atEntrance&&!(walk.returning&&walk.atDoor))available.push('advance');
  }
  // References express the precise choice shown to this participant.
  // They never replace authentication, a licence, a door proof or a CAS.
  const entries=await Promise.all(available.map(async op=>
   [op,await actionReference(q,selection,op,track?.sequence??walk?.sequence,walkFrame)]));
  const pickup=mapLink===true&&!walk&&entries.find(([op])=>op==='preparePickup')?.[1];
  const confirm=ref=>confirmFooting(env,identity,{kind:'door',owner:current.ownerKey,vehicle:selection.vehicleInstanceId},pickup,ref);
  if(!input){
   const labels=mine&&(available.includes('grant')||available.includes('renew'))?
    {memberLabel:selection.memberLabel,purposeLabel:purposeNames.get(q.intent?.purpose),expiryLabel:'剩余 '+Math.ceil((q.expires-q.worldMs)/1000)+' 游戏秒'}:null;
   return response({phase,labels,actions:Object.fromEntries(entries),
    ...(pickup?{footing:await confirm(null)}:{}),
    ...(cabin?{cabin:{model:cabin.model,seat:cabin.seat??null,
     journey:await digest(['family-map',q.grant,selection.vehicleInstanceId])}}:{}),
    // Coordinates only to the current driver via their own session.
    drive:track?.pose?{pose:track.pose,sequence:track.sequence}:null,
    walk:walk?{position:walk.position,sequence:walk.sequence,atDoor:walk.atDoor,atEntrance:walk.atEntrance,
     ...(mapLink===true?{journey:await digest(['family-map',walkFrame.grant,selection.vehicleInstanceId])}:{})}:null});
  }
  const op=entries.find(([,key])=>key===input.actionRef)?.[0];
  if(!op&&pickup){
   const saved=await confirm(input.actionRef);
   return saved?response(saved):deny();
  }
  if(!op||op==='sample')return deny();
  if(walking.includes(op)){
   const saved=await drive.familyArrival(db,walkFrame,{op,expected:walk.sequence},auth);
   return saved?response({ok:true}):deny();
  }
  const request=op==='grant'?q.grant:input.actionRef;
  const consent=mine&&(op==='grant'||op==='renew');
  const hold=mapLink===true&&op==='preparePickup'?identity.confirmInPlace:null;
  const saved=await drive.familyDriveCommand(db,{...q,consent,confirmAtDoor:hold},{op,request},auth);
  return saved?.ok?response({ok:true}):deny();
 },familyGatewayAuthority);
}
