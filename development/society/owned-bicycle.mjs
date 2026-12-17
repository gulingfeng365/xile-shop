// This contract is injected by a trusted seller/authority, not by requests.
// No SKU, rack or price is installed by this module. No payment is performed.
import {cycleCanMount,cycleCanDismount} from '../../site/city2d-two-wheel.js';

const natural=n=>Number.isSafeInteger(n)&&n>=0;
const error=code=>({ok:false,code});
const short=(s,max=128)=>typeof s==='string'&&s.length>0&&s.length<=max;
const rowFor=(db,uid,id,contract)=>db.prepare(
 'SELECT * FROM world63_bicycle_titles WHERE asset_id=? AND uid=? AND contract_version=? AND kind=\'bike\''
).bind(id,uid,contract.version).first();
function validContract(c){
 return c?.approved===true&&c.mode==='bike'&&short(c.sku)&&short(c.version)&&c.racks instanceof Map;
}
function rackFor(c,key){
 const r=c.racks.get(key);
 return r?.certified===true&&r.id===key&&[r.x,r.y,r.heading].every(Number.isFinite)&&
  natural(r.x)&&natural(r.y)?r:null
}
const leaseFor=(r,asset)=>({kind:'bike',asset,revision:r.revision,leaseId:r.lease_id,
 generation:r.lease_generation});

// Private seller fulfillment, not a player-facing mint endpoint. A positive,
// settled existing checkout, this exact paid SKU and a physical unoccupied
// dedicated rack are all required. The website still owns checkout/payment.
export async function registerPurchasedBicycle(db,{uid,orderLineId,unitIndex,rackId},contract){
 if(!validContract(contract))return error('contract-unavailable');
 if(!short(uid)||!short(orderLineId)||!natural(unitIndex)||unitIndex>19||!rackFor(contract,rackId))
  return error('invalid-registration');
 const id=crypto.randomUUID();
 const assigned=await db.prepare(`INSERT INTO world63_bicycle_titles
  (asset_id,uid,order_line_id,unit_index,contract_version,kind,rack_id)
  SELECT ?,o.user_id,i.id,?,?,'bike',? FROM order_items i JOIN orders o ON o.id=i.order_id
   WHERE i.id=? AND o.user_id=? AND i.product_id=? AND i.quantity>? AND i.quantity BETWEEN 1 AND 20
    AND i.unit_price>0 AND i.subtotal=i.unit_price*i.quantity AND o.total>=i.subtotal
    AND (
      EXISTS(SELECT 1 FROM wallet_ledger l WHERE l.user_id=o.user_id AND l.kind='purchase'
        AND l.reference_id=o.id AND l.amount=-o.total)
      OR EXISTS(SELECT 1 FROM bank_debit_purchases b WHERE b.user_id=o.user_id AND b.order_id=o.id AND b.amount=o.total)
      OR EXISTS(SELECT 1 FROM bank_credit_events b WHERE b.user_id=o.user_id AND b.event_key=o.id
        AND b.kind='purchase' AND b.amount=o.total)
    )
  ON CONFLICT DO NOTHING RETURNING asset_id`).bind(
   id,unitIndex,contract.version,rackId,orderLineId,uid,contract.sku,unitIndex).first();
 if(assigned)return {ok:true,asset:id,replay:false};
 const prior=await db.prepare(`SELECT asset_id,rack_id FROM world63_bicycle_titles
  WHERE order_line_id=? AND unit_index=? AND uid=? AND contract_version=?`)
  .bind(orderLineId,unitIndex,uid,contract.version).first();
 return prior?.rack_id===rackId?{ok:true,asset:prior.asset_id,replay:true}:error('no-settled-title-or-rack');
}

export async function readOwnedBicycles(db,uid,actor,contract){
 if(!validContract(contract)||!short(uid)||actor?.uid!==uid||!natural(actor.generation)||actor.generation===0)
  return error('not-admitted');
 const rows=await db.prepare(`SELECT asset_id,rack_id,revision,lease_id,lease_generation,lease_session
  FROM world63_bicycle_titles WHERE uid=? AND contract_version=? AND kind='bike' ORDER BY asset_id LIMIT 31`)
  .bind(uid,contract.version).all();
 return {ok:true,titles:rows.results.slice(0,30).flatMap(r=>{
  const bay=rackFor(contract,r.rack_id);
  if(!bay)return [];
  // The lease is only reissued to the same active session and character.
  // Other sessions see a busy title, not another rider's lease or location.
  if(r.lease_id!=null)return [{asset:r.asset_id,kind:'bike',state:'mounted',
    ...(r.lease_generation===actor.generation&&r.lease_session===actor.sessionScope?
       {lease:leaseFor(r,r.asset_id)}:{})}];
  return [{asset:r.asset_id,kind:'bike',state:'parked',revision:r.revision,
   pickup:{rack:r.rack_id,x:bay.x,y:bay.y,heading:bay.heading}}]
 })};
}

function accepts(actor,uid){
 return actor?.uid===uid&&short(actor.sessionScope)&&natural(actor.generation)&&actor.generation>0&&
  natural(actor.worldMs)&&actor.paused===false&&!actor.restricted&&actor.room==='street'&&
  [actor.x,actor.y].every(Number.isFinite);
}
function validAuthority(adapter){
 // The real motion owner must atomically compare its persisted motion key,
 // session/role and state version before executing the SQL mutation; a local
 // camera bookmark or realtime presence snapshot cannot implement this fence.
 return typeof adapter?.snapshot==='function'&&typeof adapter?.fencedMutation==='function'&&
  typeof adapter?.geometry==='function';
}
export async function beginOwnedBicycle(db,{uid,sessionScope,asset,revision},contract,motion){
 if(!validContract(contract)||!validAuthority(motion))return error('pickup-authority-unavailable');
 if(!short(uid)||!short(sessionScope)||!short(asset)||!natural(revision))return error('invalid-request');
 const row=await rowFor(db,uid,asset,contract);
 const bay=row&&rackFor(contract,row.rack_id);
 if(!bay)return error('title-unavailable');
 const actor=await motion.snapshot(uid,sessionScope);
 if(!accepts(actor,uid)||actor.sessionScope!==sessionScope)return error('pickup-authority-unavailable');
 if(row.lease_id!=null&&row.lease_generation===actor.generation&&row.lease_session===sessionScope&&
    row.revision===revision+1&&actor.ownedBikeLease===row.lease_id){
  const stillAtRack=actor.motion==='bike'&&actor.speed===0&&actor.x===bay.x&&actor.y===bay.y&&actor.heading===bay.heading;
  return {ok:true,replay:true,lease:leaseFor(row,asset),
   ...(stillAtRack?{pickup:{x:bay.x,y:bay.y,heading:bay.heading}}:{})}
 }
 if(row.revision!==revision||row.lease_id!==null||actor.ownedBikeLease||actor.motion!=='stationary'||
    !cycleCanMount({id:'bike',x:bay.x,y:bay.y,heading:bay.heading},actor,motion.geometry(bay)))
  return error('not-at-pickup-or-busy');
 const lease=crypto.randomUUID();
 const commit=db.prepare(`UPDATE world63_bicycle_titles
  SET lease_id=?,lease_generation=?,lease_session=?,revision=revision+1
  WHERE asset_id=? AND uid=? AND revision=? AND lease_id IS NULL AND
   NOT EXISTS(SELECT 1 FROM world63_bicycle_titles WHERE uid=? AND lease_id IS NOT NULL)
  RETURNING *`).bind(lease,actor.generation,sessionScope,asset,uid,revision,uid);
 const updated=await motion.fencedMutation({actor,statement:commit,nextLease:lease});
 return updated?{ok:true,replay:false,lease:leaseFor(updated,asset),
  pickup:{x:bay.x,y:bay.y,heading:bay.heading}}:error('stale-motion-or-title');
}

export async function returnOwnedBicycle(db,{uid,sessionScope,asset,leaseId,revision},contract,motion){
 if(!validContract(contract)||!validAuthority(motion))return error('pickup-authority-unavailable');
 if(!short(uid)||!short(sessionScope)||!short(asset)||!short(leaseId)||!natural(revision))return error('invalid-request');
 const row=await rowFor(db,uid,asset,contract);
 const bay=row&&rackFor(contract,row.rack_id);
 if(!bay||row.revision!==revision||row.lease_id!==leaseId||row.lease_session!==sessionScope)return error('lease-unavailable');
 const actor=await motion.snapshot(uid,sessionScope);
 if(!accepts(actor,uid)||actor.sessionScope!==sessionScope||actor.generation!==row.lease_generation||
    actor.ownedBikeLease!==leaseId||actor.motion!=='bike'||
    Math.hypot(bay.x-actor.x,bay.y-actor.y)>3||!Number.isFinite(actor.speed)||actor.speed!==0||
    !Number.isFinite(actor.heading)||Math.abs(Math.atan2(Math.sin(actor.heading-bay.heading),Math.cos(actor.heading-bay.heading)))>.07||
    !cycleCanDismount({id:'bike',x:actor.x,y:actor.y,heading:actor.heading,speed:actor.speed},motion.geometry(bay)))
  return error('return-to-rack-and-stop');
 const change=db.prepare(`UPDATE world63_bicycle_titles
  SET lease_id=NULL,lease_generation=NULL,lease_session=NULL,revision=revision+1
  WHERE asset_id=? AND uid=? AND revision=? AND lease_id=? AND lease_session=? RETURNING *`)
  .bind(asset,uid,revision,leaseId,sessionScope);
 const updated=await motion.fencedMutation({actor,statement:change,nextLease:null});
 return updated?{ok:true,asset,replay:false}:{ok:false,code:'stale-motion-or-title'};
}
