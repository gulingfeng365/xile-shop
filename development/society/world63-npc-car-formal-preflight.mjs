import {identity} from '../../site/city2d-routine.js';
import {fleet,permitted,quoteCar} from '../../site/city2d-fleet.js';

// Exact indexed entity reads, not full snapshots, live simulation, or public API.
export const npcCarFormalReadSql=`WITH epoch AS (
 SELECT request_id,version,world_ms FROM society_receipts
 WHERE actor='' AND command='initial-national-world' AND delta=0
 AND ((request_id='national-initial-world.formal.v1' AND version=1)
   OR (request_id='national-initial-world.formal.v2' AND version=2))
 ORDER BY version DESC LIMIT 1
 ), n AS (
 SELECT revision,json_extract(body,'$.funds') funds,json_extract(body,'$.cid') cid
 FROM society_entities WHERE kind='npcs' AND entity_id=? AND json_valid(body)
 ), d AS (
 SELECT revision,json_extract(body,'$.city') city,json_extract(body,'$.sector') sector,
 json_extract(body,'$.open') opened,json_extract(body,'$.sealed') sealed
 FROM society_entities WHERE kind='firms' AND entity_id=? AND json_valid(body)
 )
 SELECT e.request_id AS epoch,e.version AS epochRevision,e.world_ms AS epochTime,
 w.version AS worldRevision,json_extract(w.body,'$.format') AS worldFormat,
 n.revision AS npcRevision,typeof(n.funds)='integer' AND n.funds>=0 AS fundsValid,
 CASE WHEN typeof(n.funds)='integer' AND n.funds>=0 THEN n.funds>=? END AS coversQuote,
 n.cid,d.revision AS dealerRevision,d.city,d.sector,d.opened,d.sealed
 FROM society_world w LEFT JOIN epoch e ON 1 LEFT JOIN n ON 1 LEFT JOIN d ON 1
 WHERE w.singleton=1 AND json_valid(w.body)`;

const revision=n=>Number.isSafeInteger(n)&&n>=0;
const key=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9:_-]{0,127}$/.test(v);
const digestHex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const denied=(...missing)=>({eligible:false,missing});
const quoteTerms=q=>[q.retail,q.tax,q.insurance,q.registration,q.total].join(':');

/** Internal, read-only. Only accept a protected runtime catalog hash and protected
 * provider callbacks; none is a public HTTP field. No cash or registration data
 * returned by the diagnostic, and it never permits or settles a purchase.
 */
export async function npcCarFormalPreflight(db,{actorId,model,catalogHash,authorities}={}){
 const actor=identity(actorId);
 if(actor?.index==null||!Number.isSafeInteger(model)||!fleet[model]||!permitted(model,null,null))
  return denied('invalid-scene-worker-or-private-vehicle-model');
 if(!digestHex(catalogHash))return denied('runtime-catalog-hash');
 const amount=quoteCar(model),dealerIndex=actor.city*12+8;
 try{
  const row=await db.prepare(npcCarFormalReadSql).bind(String(actor.index),String(dealerIndex),amount.total).first();
  if(!row||row.worldFormat!==2||!revision(row.worldRevision)||!revision(row.epochTime)||
   ![1,2].includes(row.epochRevision)||!row.epoch||row.worldRevision<row.epochRevision)
   return denied('unknown-formal-world-epoch');
  if(!revision(row.npcRevision)||row.npcRevision<row.epochRevision||row.npcRevision>row.worldRevision||row.fundsValid!==1)
   return denied('missing-current-npc-funds-record');
  const result={
   epoch:row.epoch,worldRevision:row.worldRevision,city:actor.city,
   actorId,npcRevision:row.npcRevision,dealerRevision:row.dealerRevision,
   quoteRef:`vehicle-catalog:${catalogHash}:${actor.city}:${model}:${quoteTerms(amount)}`,
   coversQuote:row.coversQuote===1
  };
  const missing=[];
  if(!result.coversQuote)missing.push('funds-insufficient');
  if(!revision(row.dealerRevision)||row.dealerRevision<row.epochRevision||row.dealerRevision>row.worldRevision||
     row.city!==actor.city||row.sector!==8||row.opened!==1||row.sealed!==0)missing.push('dealer-unavailable');
  // A record containing a CID is not itself proof. The official identity bridge
  // must certify that exact value against the economic entity and world epoch.
  const proof=typeof authorities==='function'?await authorities(Object.freeze({...result,model,cid:key(row.cid)?row.cid:null})):null;
  const same=proof?.epoch===row.epoch&&proof.worldRevision===row.worldRevision&&proof.city===actor.city&&proof.model===model&&
   proof.npcRevision===row.npcRevision&&proof.dealerRevision===row.dealerRevision;
  if(!same||!key(row.cid)||proof.cid!==row.cid||proof.entityId!==String(actor.index)||!key(proof.identityRef))
   missing.push('authoritative-npc-cid-link');
  if(!same||proof.quote?.ref!==result.quoteRef||proof.quote?.total!==amount.total||
     !revision(proof.quote?.revision)||proof.quote.revision===0||proof.quote.current!==true)
   missing.push('authoritative-current-price');
  const stock=same?proof.stock:null,bay=same?proof.bay:null;
  if(!key(stock?.vehicleId)||!key(stock?.issuanceRef)||stock?.dealerEntityId!==String(dealerIndex)||stock?.available!==true)
   missing.push('dealer-real-unit-stock');
  if(!key(bay?.physicalSlot)||!key(bay?.rightRef)||bay?.ownerCid!==row.cid||!key(row.cid)||
    bay?.geometryVerified!==true||bay?.available!==true||!key(bay?.mapRevision))
   missing.push('valid-private-bay-right');
  // Official issuer lookup accepts inventory-issued ID only, never a guessed
  // plate. A registration must bind that exact immutable unit and issuance ref.
  const plate=same?proof.registration:null;
  let issued;
  if(key(stock?.vehicleId)&&key(stock?.issuanceRef)&&key(plate?.issuerRef)&&plate.vehicleId===stock.vehicleId&&
     plate.issuanceRef===stock.issuanceRef&&key(plate.plateKey)){
   try{issued=await db.prepare(`SELECT plate_key,issuance_ref,issuer_ref
    FROM formal_vehicle_registration_candidate WHERE vehicle_id=?`).bind(stock.vehicleId).first()}catch{}
  }
  if(!issued||issued.plate_key!==plate.plateKey||issued.issuance_ref!==stock.issuanceRef||issued.issuer_ref!==plate.issuerRef)
   missing.push('single-official-registration');
  if(missing.length===0){
   const head=await db.prepare('SELECT version FROM society_world WHERE singleton=1').first();
   if(head?.version!==row.worldRevision)missing.push('world-revision-changed-during-check');
  }
  return {...result,eligible:missing.length===0,missing};
 }catch{return denied('formal-read-or-provider-unavailable')}
}
