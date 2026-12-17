import {apartment,wards} from '../../site/city2d-atlas.js';
import {shiftMs} from '../../site/city2d-jobs.js';

const natural=n=>Number.isSafeInteger(n)&&n>=0;
const scope=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const instance=id=>typeof id==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id);
const nonempty=s=>typeof s==='string'&&s.length>0;
const acquisition=s=>typeof s==='string'&&/^world63-furniture:[A-Za-z0-9:_-]{1,100}$/.test(s);
const exact=(a,b)=>a?.unit===b?.unit&&a?.city===b?.city&&a?.until===b?.until;
const valid=lease=>natural(lease?.unit)&&!!wards[lease.unit]&&apartment(lease.unit).city===lease.city&&natural(lease.until);
const room=lease=>apartment(lease.unit).id+':1';
const failure=code=>({ok:false,code});

// Domain planner, not a public command or an entitlement source. The caller
// must derive actor/tick/from/to and obtainable asset rows from the same
// authenticated server snapshot. No client layout, SKU counts, painting, or
// interaction coordinates can prove an individual item was purchased/placed.
// The purchase planner's id/owner/sku/kind/acquisition/placement are reused;
// private storage adds version and status to each retrieved item.
// The old rental must have actually ended and the new rental already exist;
// this planner never opens/cancels a lease, issues assets, or transfers money.
export function planHomeMoveStow({state,actor,from,to,assets}={}){
 const tick=state?.tick, current=state?.people?.[actor]?.lease;
 if(!nonempty(actor)||!Object.hasOwn(state?.people??{},actor)||!natural(tick)||
    !valid(from?.lease)||!valid(to?.lease)||!scope(from?.scope)||!scope(to?.scope)||
    !exact(current,to.lease)||from.scope===to.scope||from.lease.until>=to.lease.until||
    to.lease.until<=tick)return failure('rental-not-verifiable');
 if(from.lease.until>tick)return failure('source-lease-still-active');
 // Stock source must distinguish an absent provider from an empty list.
 if(!Array.isArray(assets))return failure('furniture-register-unavailable');
 const seen=new Set(),stow=[];
 for(const row of assets){
  if(!instance(row?.id)||seen.has(row.id)||row.owner!==actor||
     !nonempty(row.kind)||!nonempty(row.sku)||!acquisition(row.acquisition)||!natural(row.version)||
     !['owned','sold'].includes(row.status))return failure('furniture-register-invalid');
  seen.add(row.id);
  const place=row.placement;
  if(place===null)continue; // Already stowed, or sold; never mint on replay.
  if(row.status!=='owned'||!scope(place?.leaseScope)||!nonempty(place?.unit))
   return failure('furniture-register-invalid');
  if(place.leaseScope!==from.scope)continue;
  if(place.unit!==room(from.lease))return failure('source-room-mismatch');
  // Compare the previous registry revision AND previous placement when
  // committing each move, once, alongside the same rental/owner authority.
  stow.push({id:row.id,version:row.version,acquisition:row.acquisition,expected:{...place},placement:null})
 }
 stow.sort((a,b)=>a.id.localeCompare(b.id));
 return {ok:true,source:room(from.lease),target:room(to.lease),stow};
}

// Private server-only provenance adapter. The receipt ID comes from a stored
// ownership/location record, not a request. It reconstructs an old lease in
// the current world epoch; it does not identify or migrate past lives.
export async function readHomeMoveLeaseReceipt(db,{actor,receiptId,version,processedMs}={}){
 if(!nonempty(actor)||!nonempty(receiptId)||receiptId.length>128||!natural(version)||!natural(processedMs))return null;
 try{
  const row=await db.prepare(`WITH epoch AS (
    SELECT version,world_ms FROM society_receipts
    WHERE actor='' AND delta=0 AND command='initial-national-world' AND
      ((request_id='national-initial-world.formal.v1' AND version=1) OR
       (request_id='national-initial-world.formal.v2' AND version=2))
    ORDER BY version DESC LIMIT 1
   )
   SELECT r.command,r.world_ms FROM society_receipts r JOIN epoch e
    ON r.version>e.version AND r.world_ms>=e.world_ms
    WHERE r.actor=? AND r.request_id=? AND r.version<=? AND r.world_ms<=? AND r.delta=-60`)
   .bind(actor,receiptId,version,processedMs).first();
  if(!row||!natural(row.world_ms))return null;
  const command=JSON.parse(row.command);
  if(command?.type!=='lease'||command.request!==receiptId||!natural(command.unit)||!wards[command.unit])return null;
  const {city}=apartment(command.unit);
  return {city,unit:command.unit,until:Math.floor(row.world_ms/shiftMs)+42}
 }catch{return null}
}
