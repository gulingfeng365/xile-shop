// Private read-only adapter to the original registered parking owner (R861+).
// A fresh committed foot head or paired registered movement is evidence only;
// ordinary browser presence and modeled household journeys are never authority.
export const registeredCommuteAuthority=Symbol('registered-commute-owner-v1');
const N=n=>Number.isSafeInteger(n)&&n>=0, T=x=>typeof x==='string'&&x.length>0&&x.length<=128, H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const parse=x=>{try{return JSON.parse(x)}catch{return null}},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),pose=p=>p&&Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y)&&Number.isFinite(p.angle);
const life=p=>p&&T(p.cid)&&N(p.generation)&&p.generation>0&&!p.suspended&&!p.deceased&&p.lifeStatus!=='deceased'&&!['dead','driving','intercept'].includes(p.incident?.stage)&&!['custody','criminalHold','sentence'].includes(p.armory?.case?.stage)&&!p.ride&&!p.tram&&!p.metro2Journey&&!p.railJourney&&!p.highwayJourney;
const title=(p,c)=>[p.cid,p.generation,c.vehicleInstanceId??null,c.plate,c.purchased,c.model,c.city];
const equalPose=(a,b)=>pose(a)&&pose(b)&&a.x===b.x&&a.y===b.y&&a.angle===b.angle;
const scope=async(uid,g,e)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(['xile-world63-visual-return:v1',e.id,e.worldMs,uid,g])))),v=>v.toString(16).padStart(2,'0')).join('');
const readSQL=`SELECT w.version,json_extract(w.body,'$.now') worldMs,p.body,
 q.room,q.x,q.y,q.vehicle,q.seen,o.detail,
 (SELECT json_object('id',request_id,'worldMs',world_ms) FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) epoch
 FROM society_world w JOIN society_entities p ON p.kind='people' AND p.entity_id=?
 LEFT JOIN society_presence q ON q.actor=p.entity_id LEFT JOIN society_outfits o ON o.actor=p.entity_id
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`;
const safeFrame=(map,q,p,e)=>map?.clockRunning===true&&map.worldVersion===q.version&&map.actorCid===p.cid&&map.actorGeneration===p.generation&&map.epochId===e.id&&map.epochAt===e.worldMs&&H(map.topologyHash)&&!!map.map;
const mapKey=m=>JSON.stringify([m.worldVersion,m.actorCid,m.actorGeneration,m.epochId,m.epochAt,m.topologyHash,m.topologyRevision,m.staticMotionFence??null]);
export function createRegisteredCommuteEvidence({readParkingCurrentMap,verifiedParkingResume,legalRegisteredPark,wall=Date.now},authority){
 if(authority!==registeredCommuteAuthority||[readParkingCurrentMap,verifiedParkingResume,legalRegisteredPark,wall].some(f=>typeof f!=='function'))throw Error('original private parking owner required');
 async function read(env,uid,expected,cap){
  if(cap!==registeredCommuteAuthority||!env?.XILE_DB?.prepare||!T(uid)||!T(expected?.cid)||!N(expected?.generation)||!T(expected?.epochId)||!N(expected?.epochAt)||!H(expected?.topologyHash))return null;
  try{
   const db=env.XILE_DB,snapshot=()=>db.prepare(readSQL).bind(uid).first(),q=await snapshot(),p=parse(q?.body),e=parse(q?.epoch),detail=parse(q?.detail),c=p?.caravan,v=c?.vehicleParking;
   if(!life(p)||p.cid!==expected.cid||p.generation!==expected.generation||!N(q?.version)||!N(q?.worldMs)||e?.id!==expected.epochId||e?.worldMs!==expected.epochAt||!c||!T(c.plate)||!N(c.purchased)||!N(c.model)||!N(c.city)||!v||!N(v.revision)||v.revision<1||!N(v.at)||v.at>q.worldMs||!pose(v.pose))return null;
   const map=await readParkingCurrentMap(env,uid,p,q.version);
   if(!safeFrame(map,q,p,e)||map.topologyHash!==expected.topologyHash)return null;
   let evidence=null;
   const base={source:'registered-vehicle-observation',complete:false,displayAuthority:false,authorizesMovement:false,authorizesAttendance:false,authorizesPayment:false,authorizesDriver:false,epochId:e.id,epochAt:e.worldMs,topologyHash:map.topologyHash,parkingRevision:v.revision};
   // Current stationary owner's foot receipt is not a walk to work or proof of
   // whole trajectory; it provides a bounded private positive point only.
   const f=v.footHead;
   if(v.status==='parked'&&f&&f.title===JSON.stringify(title(p,c))&&f.parkingRevision===v.revision&&f.epochId===e.id&&f.epochAt===e.worldMs&&f.topologyHash===map.topologyHash&&N(f.realMs)&&N(f.seq)&&T(f.receiptId)&&Array.isArray(f.position)&&f.position.length===2&&f.position.every(Number.isSafeInteger)&&wall()>=f.realMs&&wall()-f.realMs<2000){
    const receipt=await db.prepare('SELECT request_id,command,delta,version,world_ms FROM society_receipts WHERE actor=? AND request_id=?').bind(uid,f.receiptId).first(),cmd=parse(receipt?.command),spot=legalRegisteredPark(map.map,c,v.pose);
    if(receipt?.delta===0&&N(receipt.version)&&receipt.version<=q.version&&N(receipt.world_ms)&&receipt.world_ms<=q.worldMs&&cmd?.type==='vehicleParking'&&cmd.request===f.receiptId&&cmd.plate===c.plate&&cmd.purchased===c.purchased&&cmd.scope===await scope(uid,p.generation,e)&&((f.seq===0&&['park','startArrivalFoot'].includes(cmd.op))||(f.seq>0&&cmd.op==='footStep'&&cmd.expectedSeq===f.seq-1&&['north','south','east','west','hold'].includes(cmd.direction)))&&spot&&spot.kind===v.kind&&spot.key===v.key&&(f.seq===0||q.room==='street'&&q.vehicle===0&&q.x===f.position[0]&&q.y===f.position[1]&&N(q.seen)&&wall()>=q.seen&&wall()-q.seen<2000)){
      evidence={...base,kind:f.seq===0?'registered-parked-receipt':'parking-foot-receipt',footPosition:f.seq===0?null:f.position.slice(),footSeq:f.seq,receiptId:f.receiptId,receiptVersion:receipt.version,realMs:f.realMs,until:f.realMs+2000,parkedPose:{...v.pose},vehiclePose:null};
    }
   }
   const m=detail?.registeredMotion;
   if(v.status==='driving'&&!c.waterIncident&&m&&m.key===JSON.stringify([...title(p,c),v.revision])&&N(m.seen)&&N(m.stationarySince)&&m.stationarySince<=m.seen&&m.seen===q.seen&&q.room==='street'&&q.vehicle===1&&m.pose?.x===q.x&&m.pose?.y===q.y&&m.pose?.angle===detail.angle&&wall()>=m.seen&&wall()-m.seen<2000&&equalPose(verifiedParkingResume(c,{cid:p.cid,generation:p.generation},m,map.map),m.pose)){
     const pick=v.lastPickupProof;
     if(pick&&pick.epochId===e.id&&pick.epochAt===e.worldMs&&T(pick.receiptId)&&N(pick.receiptRevision)&&['server-owned-motion-receipt','server-owned-parking-foot'].includes(pick.source)){
      evidence={...base,kind:'registered-vehicle-paired-observation',footPosition:null,vehiclePose:{...m.pose},realMs:m.seen,until:m.seen+2000,pickupSource:pick.source,pickupReceipt:pick.receiptId,pickupRevision:pick.receiptRevision};
     }
   }
   if(!evidence)return null;
   const q2=await snapshot(),map2=await readParkingCurrentMap(env,uid,p,q.version);
   if(!same(q,q2)||!safeFrame(map2,q,p,e)||mapKey(map)!==mapKey(map2)||wall()>=evidence.until)return null;
   return Object.freeze(evidence)
  }catch{return null}
 }
 return {read}
}
