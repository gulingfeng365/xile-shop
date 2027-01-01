// Same-point confirmation for a visible, already approved action. A
// stationary step can only advance the original server-owned walking head.
// Never turn a map position, a stale view or a demand score into a new one.
import {readVerifiedFormalObserver,stepFormalPlayerMotion,formalMotionEncounterAuthority as motionOwner}
 from './world63-formal-motion-encounter.mjs';
import {chooseRegisteredDepotBay,freightPickupCounter} from '../../site/city2d-depot-bays.js';
import {vehicleDoor,clearDriveHull} from '../../site/city2d-drive-ground.js';
import {blocker} from '../../site/city2d-geometry.js';
import {models} from '../../site/city2d-vehicles.js';
import {fleet} from '../../site/city2d-fleet.js';
import {legalRegisteredPark} from './world63-vehicle-parking.mjs';

const digest=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
 new TextEncoder().encode(JSON.stringify(data)))),n=>n.toString(16).padStart(2,'0')).join('');
const sameHead=(a,b)=>a&&b&&a.uid===b.uid&&a.actorCid===b.actorCid&&a.actorGeneration===b.actorGeneration&&
 a.topologyHash===b.topologyHash&&a.epochId===b.epochId&&a.epochAt===b.epochAt&&
 a.position.every((n,i)=>n===b.position[i]);

async function near(db,world,proof,target){
 const [x,y]=proof.position;
 if(target.kind==='dealer'){
  const {city,model}=target;
  if(proof.city!==city)return false;
  const delivery=chooseRegisteredDepotBay(world,{city,model});
  const counter=freightPickupCounter(world,'district-'+city+'-8')?.point;
  return !!(delivery.ok&&Math.hypot(x-delivery.pickup.x,y-delivery.pickup.y)<=120||
   counter&&Math.hypot(x-counter[0],y-counter[1])<=120);
 }
 if(target.kind!=='door')return false;
 const row=await db.prepare("SELECT json_extract(body,'$.caravan') title FROM society_entities WHERE kind='people' AND entity_id=?")
  .bind(target.owner).first();
 const car=JSON.parse(row?.title??'null'),bay=car?.vehicleParking,p=bay?.pose;
 const dims=models[fleet[car?.model]?.[4]];
 return !!(car?.vehicleInstanceId===target.vehicle&&dims&&bay?.status==='parked'&&p&&
  legalRegisteredPark(world,car,p)?.key===bay.key&&vehicleDoor({x:p.x,y:p.y,heading:p.angle},x,y,{
   halfWidth:dims[1],walkable:(u,v)=>!blocker('street',u,v,world,true),
   clear:(u,v,a)=>clearDriveHull(world,dims,u,v,a)}));
}

async function here(db,proof){
 return db.prepare(`SELECT 1 present FROM society_presence WHERE actor=? AND room='street' AND vehicle=0 AND x=? AND y=?
  AND CAST(unixepoch('subsec')*1000 AS INTEGER) BETWEEN seen-50 AND seen+2000
  AND NOT EXISTS(SELECT 1 FROM world63_family_vehicle_live_v1 WHERE driver=?)`)
  .bind(proof.uid,...proof.position,proof.uid).first();
}

export async function confirmFooting(env,identity,target,actionRef,submitted=null){
 const {subject,motion}=identity,{uid}=subject,db=env.XILE_DB;
 if(!actionRef)return null;
 const proof=await readVerifiedFormalObserver(db,uid,motion,motionOwner,true);
 if(!proof||!await near(db,motion.map,proof,target))return null;
 const ref=await digest(['family-stationary-confirmation-v1',target.kind,actionRef,subject.householdId,subject.revision,
  proof.uid,proof.actorCid,proof.actorGeneration,proof.epochId,proof.epochAt,proof.topologyHash,proof.receiptId,proof.receiptRevision]);
 if(submitted===null)return ref;
 if(ref!==submitted||!identity.readAtConfirmation)return null;
 const q=await identity.readAtConfirmation();
 const current=q&&await readVerifiedFormalObserver(db,uid,q,motionOwner,true);
 if(!sameHead(proof,current)||proof.receiptRevision!==current.receiptRevision||proof.receiptId!==current.receiptId||
    !await here(db,proof))return null;
 const requestId=crypto.randomUUID();
 const step=await stepFormalPlayerMotion(env,uid,{requestId,expectedSeq:proof.receiptRevision,direction:'hold'},q,motionOwner);
 if(!step.ok||step.head?.lastRequest!==requestId)return null;
 const fresh=await readVerifiedFormalObserver(db,uid,q,motionOwner);
 return sameHead(fresh,proof)&&fresh.receiptRevision===proof.receiptRevision+1&&fresh.receiptId===requestId&&
  await here(db,fresh)?{ok:true,stationary:true}:null;
}
