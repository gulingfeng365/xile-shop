// Explicitly isolated integration of the original civilian contact source.
// No public route or production binding. The only pair is supplied by an
// exact private isolated approval over a physically separate test DB.
// Neither caller nor HTTP input selects another actor, frame or damage.
import {existingWorld63} from './world63-boundary.mjs';
import {admittedWorldClock,dualPhaseV1} from './world-clock-contract.mjs';
import {civilRoadContactSourceAuthority,createCivilRoadContactSource} from './world63-civil-contact-source-candidate.mjs';
import {requirePin} from '../../site/city2d-map-contract.js';

export const isolatedCivilCoordinatorAuthority=Symbol('isolated original civilian motion coordinator');
export const isolatedCivilDbIdentity=Symbol('trusted physically isolated civil test database');
export const isolatedCivilGate='owner-approved-isolated-civil-contact-v1';
const N=(x,lo=0)=>Number.isSafeInteger(x)&&x>=lo;
const S=x=>typeof x==='string'&&x.length>0&&x.length<=160&&x.trim()===x;
const H=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
// Only the contact transaction is measured here; genuine original isolated
// movement callbacks can have legitimately committed their ordinary actions.
const no=reason=>({ok:false,reason,isolated:true,writes:0,writesScope:'civil-contact-batch-only',formalProductionWrites:0,formalMutationEligible:false});
const epochSQL="SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1";
const roleSQL=`SELECT e.body,e.revision,w.version,w.body world_body,ep.request_id epoch_id,ep.world_ms epoch_at
 FROM society_entities e JOIN users u ON u.id=e.entity_id CROSS JOIN society_world w CROSS JOIN (${epochSQL}) ep
 WHERE e.kind='people' AND e.entity_id=? AND w.singleton=1 AND json_extract(w.body,'$.format')=2 AND e.revision<=w.version`;
const validRole=(p,q)=>p&&p.cid===q.cid&&p.generation===q.generation&&!p.suspended&&!p.deceased&&!p.modelOnly&&p.formalPresence!==false&&p.lifeStatus!=='deceased'&&Number.isFinite(p.health)&&p.health>0;
const keys=(a,n)=>a&&Object.getPrototypeOf(a)===Object.prototype&&Object.keys(a).length===n.length&&n.every(k=>Object.hasOwn(a,k));
const identity=x=>keys(x,['uid','cid','generation'])&&S(x.uid)&&S(x.cid)&&N(x.generation,1);
function readApproval(env,db,pin,release,now){
 if(!N(now)||!env||env.SOCIETY!=='sandbox'||env[existingWorld63]===true||env.XILE_DB!==db||env[isolatedCivilDbIdentity]!==db||
    env.WORLD63_CIVIL_CONTACT_ISOLATED!==isolatedCivilGate)return null;
 let a;try{a=JSON.parse(env.WORLD63_CIVIL_CONTACT_ISOLATED_SCOPE)}catch{return null}
 if(!keys(a,['approvalId','driver','pedestrian','epochId','epochAt','topologyHash','releaseDigest','issuedRealMs','expiresRealMs'])||
    !S(a.approvalId)||!identity(a.driver)||!identity(a.pedestrian)||a.driver.uid===a.pedestrian.uid||
    a.driver.cid===a.pedestrian.cid||!S(a.epochId)||!N(a.epochAt,1)||
    a.topologyHash!==pin.manifestDigest||a.releaseDigest!==release||!H(release)||
    !N(a.issuedRealMs)||!N(a.expiresRealMs)||a.issuedRealMs>now||now>=a.expiresRealMs||a.expiresRealMs-a.issuedRealMs>120000)return null;
 return a;
}

// Supply the approved ISOLATED DB identity explicitly, not a Worker-wide
// default DB. readOwnerClock is the private original clock authority plus
// its own server real timestamp for each synchronized sample, never HTTP
// input. Original callbacks must execute real existing owners, not synthesize
// successful snapshots. The frame waiter is an actual owner-clock event;
// this code neither sleeps/polls nor advances the world clock.
export function createIsolatedCivilRoadCoordinator({env,isolatedDb,world,pin,activeRelease,
 readOwnerClock,awaitNextOwnerFrame,baselineOwnerActions,nextOwnerActions,serverNow=()=>Date.now()}={}){
 requirePin(pin);
 if(!isolatedDb?.prepare||!isolatedDb.batch||typeof world?.at!=='function'||
    ![activeRelease,readOwnerClock,awaitNextOwnerFrame,baselineOwnerActions,nextOwnerActions,serverNow].every(x=>typeof x==='function'))throw Error('isolated original owners required');
 async function readRole(q){
  try{
   const row=await isolatedDb.prepare(roleSQL).bind(q.uid).first(),p=JSON.parse(row?.body??'null');
   return row&&validRole(p,q)?{row,p}:null;
  }catch{return null}
 }
 let running=false;
 async function run(authority){
  if(authority!==isolatedCivilCoordinatorAuthority)return no('owner-required');
  if(running)return no('isolated-coordinator-busy');
  const approval=readApproval(env,isolatedDb,pin,activeRelease(),serverNow());
  if(!approval)return no('isolated-civil-contact-disabled');
  running=true;
  let current=null,context=null,source=null,commitAttempted=false;
  const unconfirmed=(reason,receiptSaved=null)=>({ok:false,reason,isolated:true,receiptSaved,writes:null,writesScope:'civil-contact-batch-only',formalProductionWrites:0,formalMutationEligible:false});
  const gate=()=>eq(readApproval(env,isolatedDb,pin,activeRelease(),serverNow()),approval);
  async function roles(){
   if(!gate())return null;
   const d=await readRole(approval.driver),p=await readRole(approval.pedestrian);
   return d&&p&&d.row.version===p.row.version&&d.row.epoch_id===approval.epochId&&p.row.epoch_id===approval.epochId&&
    d.row.epoch_at===approval.epochAt&&p.row.epoch_at===approval.epochAt&&d.row.world_body===p.row.world_body?{d,p}:null;
  }
  // This is the existing admitted complete physical clock, not the old
  // sample() which discards motionMs, or a wall-to-world interpolation.
  async function takeFrame(previous=null){
   const r=await roles();if(!r)return null;
   const owner=await readOwnerClock();if(!owner||!gate())return null;
   const now=serverNow(),clock=admittedWorldClock(owner.clock,{dual:true}),realMs=owner.realMs,processed=JSON.parse(r.d.row.world_body).now;
   if(clock.protocol!==dualPhaseV1||clock.paused||clock.rate!==50||!N(realMs)||!N(now)||realMs>now||now-realMs>2000||
      !N(clock.motionMs)||!N(clock.revision)||!N(clock.worldMs,approval.epochAt)||
      !N(processed,approval.epochAt)||clock.worldMs<processed)return null;
   const frame=Object.freeze({source:'internal-synchronized-ordinary-motion-frame-v1',epochId:approval.epochId,epochAt:approval.epochAt,
    topologyHash:pin.manifestDigest,releaseDigest:approval.releaseDigest,worldVersion:r.d.row.version,
    clockRevision:clock.revision,rate:clock.rate,paused:false,realMs,motionMs:clock.motionMs,worldMs:clock.worldMs});
   if(previous&&(frame.worldVersion!==previous.worldVersion||frame.clockRevision!==previous.clockRevision||
     frame.motionMs<=previous.motionMs||frame.motionMs-previous.motionMs>250||
     frame.realMs-previous.realMs!==frame.motionMs-previous.motionMs||
     frame.worldMs-previous.worldMs!==(frame.motionMs-previous.motionMs)*50))return null;
   current=frame;context=Object.freeze({frame,clock:Object.freeze({...clock}),
    driverUid:approval.driver.uid,pedestrianUid:approval.pedestrian.uid});
   return frame;
  }
  const admittedPair=async(d,p,f)=>d===approval.driver.uid&&p===approval.pedestrian.uid&&gate()&&
   f.epochId===approval.epochId&&f.epochAt===approval.epochAt&&f.topologyHash===pin.manifestDigest&&
   f.releaseDigest===approval.releaseDigest&&!!await roles()&&gate();
  try{
   const beforeFrame=await takeFrame();if(!beforeFrame)return no('original-frame-unavailable');
   source=createCivilRoadContactSource({db:isolatedDb,world,pin,activeRelease,readFrame:async()=>current,admitPair:admittedPair});
   // The privately approved baseline actions must already be legal and
   // original owners retain their own independent role/transport fences.
   // No automatically synthesized movement or original bank action.
   const baseline=await baselineOwnerActions(context);
   if(!gate()||!baseline?.pedestrianOwner||baseline.pedestrianOwner.user!==approval.pedestrian.uid)return no('isolated-original-baseline-unconfirmed');
   const before=await source.capture(approval.driver.uid,baseline.pedestrianOwner,civilRoadContactSourceAuthority);
   if(!before)return no('original-baseline-proof-unavailable');
   // The existing owner tells this private coordinator when the next
   // synchronized frame is available. No fixed timer/repeated checks.
   const nextNotice=await awaitNextOwnerFrame(context);
   if(nextNotice!==true||!gate())return no('next-owner-frame-unavailable');
   const nextFrame=await takeFrame(beforeFrame);if(!nextFrame)return no('noncontemporaneous-owner-frame');
   // Bind the exact original ordinary-foot owner's accepted path to its
   // successful private finish. In the original scene composition, supply
   // the same parsed body that createOwnerScene is processing.
   const next=await nextOwnerActions({...context,
     wrapFoot:(owner,body)=>source.wrapAcceptedFootOwner(owner,body,civilRoadContactSourceAuthority)});
   if(!gate()||!next?.pedestrianOwner||next.pedestrianOwner.user!==approval.pedestrian.uid||!next.footProof)return no('original-next-owner-action-unconfirmed');
   const after=await source.capture(approval.driver.uid,next.pedestrianOwner,civilRoadContactSourceAuthority);
   if(!after)return no('original-next-owner-proof-unavailable');
   const plan=await source.prepare(before,after,next.footProof,civilRoadContactSourceAuthority);
   if(!plan.ok)return no(plan.reason);
   const priorRoles=await roles();if(!gate()||!priorRoles)return no('isolated-role-changed');
   const batch=await source.buildCommit(plan,civilRoadContactSourceAuthority);
   if(!batch||!gate())return no('original-atomic-contact-unavailable');
   // The exact isolated gate above is trusted host configuration only. A
   // future production coordinator must carry its own durable authorization/
   // revocation fence into the SAME original atomic transaction, not assume
   // that these JS configuration checks are a production authorization.
   // Always one original D1 transaction; no split writes, no new schema,
   // no retry after an unknown write, no production DB connection here.
   let result,unknown=false;
   commitAttempted=true;
   try{result=await isolatedDb.batch(batch)}catch{unknown=true}
   const receipt=await isolatedDb.prepare('SELECT actor,request_id,command,delta,version,world_ms FROM society_receipts WHERE actor=? AND request_id=?').bind(approval.driver.uid,'civil-contact:'+plan.eventId).first();
   const proof=receipt&&receipt.actor===approval.driver.uid&&receipt.request_id==='civil-contact:'+plan.eventId&&receipt.delta===0&&
     receipt.version===nextFrame.worldVersion+1&&receipt.world_ms===nextFrame.worldMs&&eq(JSON.parse(receipt.command),{type:'civil-road-contact-v1',eventId:plan.eventId});
   if(!proof)return unconfirmed('original-contact-receipt-unconfirmed');
   const d=await readRole(approval.driver),v=await readRole(approval.pedestrian);
   if(!d||!v||d.row.version!==receipt.version||v.row.version!==receipt.version||d.row.revision!==receipt.version||v.row.revision!==receipt.version||
      d.row.world_body!==priorRoles.d.row.world_body||v.row.world_body!==priorRoles.p.row.world_body||
      d.p.caravan?.condition!==priorRoles.d.p.caravan.condition-plan.vehicleConditionLoss||
      v.p.sceneHazard?.contact?.at!==nextFrame.worldMs||v.p.health<1||
      v.p.health>priorRoles.p.p.health||d.p.wallet!==priorRoles.d.p.wallet||v.p.wallet!==priorRoles.p.p.wallet)
     return unconfirmed('original-contact-outcome-unconfirmed',true);
   if(!unknown&&(!Array.isArray(result)||result.some(x=>x.success!==true)))return unconfirmed('original-contact-outcome-unconfirmed',true);
   return Object.freeze({ok:true,isolated:true,receiptConfirmed:true,receiptVersion:receipt.version,
      eventId:plan.eventId,vehicleConditionLoss:plan.vehicleConditionLoss,injury:plan.injury,
      originalAtomicBatch:true,settlementChanged:false,formalProductionWrites:0,formalMutationEligible:false});
  }catch{return commitAttempted?unconfirmed('isolated-original-outcome-unconfirmed'):no('isolated-original-owner-unavailable')}
  finally{running=false;source=context=current=null}
 }
 return Object.freeze({run});
}
