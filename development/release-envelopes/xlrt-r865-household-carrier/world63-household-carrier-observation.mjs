// Private household/carrier observation. Deliberately no grant, movement,
// rendering authority or payment. Existing readFamily binds genuine C38
// membership and original parking owner binds actual immutable proof.
import {readFamily,sameFamilySnapshot} from './world63-family-mobility-roster.mjs';
import {registeredCommuteAuthority} from './world63-registered-commute-evidence.mjs';
export const householdCarrierObservationAuthority=Symbol('household-carrier-observation-v1');
const num=n=>Number.isSafeInteger(n)&&n>=0, id=s=>typeof s==='string'&&s.length>0&&s.length<=128,hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isSafeInteger);
const pose=p=>p&&Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y)&&Number.isFinite(p.angle);
const kinds=['registered-parked-receipt','parking-foot-receipt','registered-vehicle-paired-observation'];
function member(q,f){const matches=f?.members?.filter(m=>m.sourceKind==='player'&&m.sourceKey===q.uid&&m.cid===q.cid&&m.generation===q.generation&&m.ordinal===q.ordinal&&m.revision===q.memberRevision&&m.stateHash===q.memberStateHash&&m.lifeState==='active');return matches?.length===1?matches[0]:null}
function valid(e,q,now){if(!e||e.source!=='registered-vehicle-observation'||!kinds.includes(e.kind)||e.complete!==false||e.displayAuthority!==false||e.authorizesMovement!==false||e.authorizesAttendance!==false||e.authorizesPayment!==false||e.authorizesDriver!==false||e.epochId!==q.epochId||e.epochAt!==q.epochAt||e.topologyHash!==q.topologyHash||!num(e.parkingRevision)||e.parkingRevision<1||!num(e.realMs)||e.realMs>now||e.until!==e.realMs+2000||e.until<=now)return false;
 if(e.kind==='registered-vehicle-paired-observation')return e.footPosition===null&&pose(e.vehiclePose)&&id(e.pickupReceipt)&&num(e.pickupRevision)&&['server-owned-motion-receipt','server-owned-parking-foot'].includes(e.pickupSource);
 return pose(e.parkedPose)&&e.vehiclePose===null&&id(e.receiptId)&&num(e.footSeq)&&num(e.receiptVersion)&&e.receiptVersion<=q.worldVersion&&(e.kind==='registered-parked-receipt'?e.footSeq===0&&e.footPosition===null:e.footSeq>0&&point(e.footPosition))}
export function createHouseholdCarrierObservation({registeredOwner,readExclusiveCarrier,wall=Date.now},authority){
 if(authority!==householdCarrierObservationAuthority||typeof registeredOwner?.read!=='function'||typeof readExclusiveCarrier!=='function'||typeof wall!=='function')throw Error('private actual carrier evidence required');
 async function observe(env,q,cap){
  if(cap!==householdCarrierObservationAuthority||!env?.XILE_DB?.prepare||!id(q?.uid)||!id(q.cid)||!num(q.generation)||q.generation<1||!num(q.ordinal)||q.ordinal<1||!num(q.memberRevision)||!hex(q.memberStateHash)||!id(q.epochId)||!num(q.epochAt)||!id(q.householdId)||!id(q.manifestId)||!num(q.worldVersion)||!num(q.worldMs)||!hex(q.topologyHash))return null;
  try{const db=env.XILE_DB,first=await readFamily(db,q),m=member(q,first);if(!m)return null;
   // A separate exclusive bus/rail carrier owner must explicitly deny
   // ownership; unknown is not a negative. Do not render a frozen foot head.
   if(await readExclusiveCarrier(db,q)!==false)return null;
   const scope={cid:q.cid,generation:q.generation,epochId:q.epochId,epochAt:q.epochAt,topologyHash:q.topologyHash},e=await registeredOwner.read(env,q.uid,scope,registeredCommuteAuthority);
   if(!valid(e,q,wall()))return null;
   const [again,v]=await Promise.all([readFamily(db,q),registeredOwner.read(env,q.uid,scope,registeredCommuteAuthority)]);
   if(!member(q,again)||!sameFamilySnapshot(db,first,again)||!same(e,v)||!valid(v,q,wall())||await readExclusiveCarrier(db,q)!==false||wall()>=e.until)return null;
   // All identity/household details stay private in the owning service.
   // Typed partial only, not proof that household members rode or moved.
   return Object.freeze({source:'registered-household-carrier-observation',originalSource:e.source,kind:e.kind,complete:false,displayAuthority:false,mayTransition:false,authorizesMovement:false,authorizesAttendance:false,authorizesPayment:false,authorizesDriver:false,epochId:e.epochId,epochAt:e.epochAt,topologyHash:e.topologyHash,parkingRevision:e.parkingRevision,observedAt:e.realMs,until:e.until,carrierPose:e.vehiclePose??e.parkedPose??null,footPosition:e.footPosition??null});
  }catch{return null}
 }
 return Object.freeze({observe});
}
