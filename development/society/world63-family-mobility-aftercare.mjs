// Only an actual NPC seller/owner and an independent shop's matching
// mandate can enter this adapter. Never infer a disposition from demand.
import {familyTrade,privatePassenger} from './world63-family-mobility.mjs';
import {readFamily,sameFamilySnapshot,familyCivilFence} from './world63-family-mobility-roster.mjs';
import {readFormalNpcPrincipal,formalNpcEconomyPrincipalAuthority} from './world63-formal-npc-economy-principal.mjs';
import {createNationalVehicleRegister} from './world63-family-vehicle-feed-national.mjs';
import {familyVehicleReadAuthority} from './world63-family-vehicle-feed-core.mjs';
import {familyFleetSnapshot} from './world63-family-mobility-state.mjs';
import {clearVehicleBays} from './world63-family-mobility-bay-fence.mjs';
import {deliverySpace} from './world63-family-mobility-lookup.mjs';
import {writeState} from './storage.mjs';
import {npcScene,walkable} from './world63-family-mobility-npc-walk.mjs';
import {legalRegisteredPark} from './world63-vehicle-parking.mjs';
import {wetVehicle} from './world63-vehicle-water.mjs';
import {staticMotionContextFence} from './world63-static-motion-release-adapter.mjs';
import {care,closed} from './world63-family-mobility-aftercare-schema.mjs';
import {routes,crossings,cancellations} from './world63-family-mobility-npc-road-schema.mjs';
import {dealerNotes} from './world63-family-mobility-credit-schema.mjs';

export const familyCareOffice=Symbol('NPC owner mandate for one vehicle');
export const familyShopOffice=Symbol('verified shop or insurer counterparty');
const command={sellCar:'npc-vehicle-sell',serviceCar:'npc-vehicle-service',insureCar:'npc-vehicle-insure'};
const fields=['operation','vehicleId','plate','model','city','parkingRevision','bay','condition','amount','until'];
const subject=['epochId','epochAt','manifestId','ordinal','cid','generation','householdId','sourceKind'];
const need=(v,msg='原车、在场、报价或车主授权已变更')=>{if(!v)throw Error(msg)};
const code=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9:_-]{0,95}$/.test(x);
const same=(a,b,keys)=>a&&b&&keys.every(k=>a[k]===b[k]);
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const digest=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
 new TextEncoder().encode(JSON.stringify(data)))),n=>n.toString(16).padStart(2,'0')).join('');
const read=(db,sql,...a)=>db.prepare(sql).bind(...a).first();

// Hold only the established pedestrian point at the physical depot. The
// hold and payment share one batch, so even a late refusal leaves no step.
async function arrival(db,q,car,request){
 const scene=await npcScene(db,{...q,nowMs:Date.now()});
 const [x,y]=scene.position,p=car.vehicleParking;
 need(scene.seq>0&&p.kind==='depot'&&walkable(q.map,x,y)&&Math.hypot(x-p.pose.x,y-p.pose.y)<=120);
 const values=[q.epochId,q.epochAt,'generated-npc',String(q.ordinal),q.cid,q.generation,request,scene.seq,
  'hold',q.worldVersion,q.worldMs,Date.now(),q.topologyHash,x,y,x,y,'direction:hold'];
 const hash=await digest(['care-hold',...values]);
 return {hash,write:db.prepare('INSERT INTO world63_formal_motion_receipts VALUES('+values.map(()=>'?').join(',')+',?)')
  .bind(...values,hash)};
}

async function ownerState(db,q,proof){
 const {ordinal,manifestId,world}=q;
 const [family,v,titles]=await Promise.all([readFamily(db,q),readFormalNpcPrincipal(db,q,formalNpcEconomyPrincipalAuthority),
  createNationalVehicleRegister({manifestId,world},familyVehicleReadAuthority).readRegistry({XILE_DB:db},q)]);
 need(family&&sameFamilySnapshot(db,q.eventFamily,family)&&family.members.every(m=>m.sourceKind==='generated-npc')&&
  v.ok&&v.nativeMarketAccount&&same(q,v,['worldVersion','worldMs','cid','generation','memberRevision'])&&
  v.memberHash===q.stateHash&&v.current.attendance?.duty!=='on-duty'&&titles?.completeTitleRead);
 const m=family.members.find(x=>x.ordinal===ordinal);
 const car=v.actor.caravan,p=car?.vehicleParking;
 need(m&&car&&car.vehicleInstanceId===proof.vehicleId&&car.plate===proof.plate&&car.city===proof.city&&
  car.model===proof.model&&car.condition===proof.condition&&privatePassenger(car.model)&&car.invoice&&
  p?.status==='parked'&&p.key===proof.bay&&p.revision===proof.parkingRevision&&!p.pickup&&
  !car.familyTrip&&!wetVehicle(car)&&!car.waterIncident?.recoveryDeparturePending&&!car.stolen&&!car.impounded&&
  titles.garage.cars.some(c=>c.id===car.vehicleInstanceId&&c.tenure==='owned'&&same(c.owner,m,['cid','generation']))&&
  legalRegisteredPark(world,car,p.pose)?.key===p.key);
 return {family,m,v,car,p};
}

function mutate(q,proof,s,state){
 const {car,m,v,family}=s;
 const {operation:type,amount}=proof;
 const uid=v.principalKey;
 need(!state.people[uid]);
 state.people[uid]={...v.actor,cid:m.cid,generation:m.generation,caravan:structuredClone(car)};
 const input={type,plate:car.plate};
 if(type==='sellCar')input.minimum=amount;
 if(type==='serviceCar')input.price=amount;
 const delta=familyTrade(state,{...q,owner:m,family,uid,kind:'private'},input);
 const next=state.people[uid].caravan,stock=state.districts[car.city].preowned;
 need(delta===(type==='sellCar'?amount:-amount)&&nat(v.deposit+delta)&&v.deposit+delta>=proof.protectedReserve);
 if(type==='sellCar'){
  const lot=stock[0];
  need(next===null&&lot.vehicleInstanceId===car.vehicleInstanceId&&lot.plate===car.plate&&
   lot.vehicleParking.key===car.vehicleParking.key&&nat(lot.listing)&&lot.listing>0&&
   stock.filter(c=>c.listing===lot.listing).length===1&&nat(state.districts[car.city].dealer));
 }else need(next.vehicleInstanceId===car.vehicleInstanceId&&next.plate===car.plate&&
  (type==='serviceCar'?next.condition===100:nat(next.insuredUntil)&&next.insuredUntil>state.now&&nat(state.treasury)));
 return {delta,listing:type==='sellCar'?stock[0].listing:null,insured:type==='insureCar'?next.insuredUntil:null};
}

async function transfer(db,q,proof,signature,current){
 const {family,m,v,car,p}=await ownerState(db,q,proof);
 const {city,operation,receipt,quote,protectedReserve}=proof;
 const sell=operation==='sellCar',repair=operation==='serviceCar',physical=operation!=='insureCar';
 const who=v.principalKey,id=car.vehicleInstanceId,dealer=city*12+8,shop=city*12+7;
 const space=deliverySpace(q.map,city,car.model,car);
 need(space&&(!physical||space.key===p.key&&p.kind==='depot'));
 const selection=()=>({titles:[car],spaces:physical?[space]:[]});
 const {state,version}=await familyFleetSnapshot(db,[who],physical?[dealer,shop]:[],selection);
 need(version===q.worldVersion&&state.now===q.worldMs);
 if(physical){
  need(state.firms[dealer]?.open&&!state.firms[dealer].sealed);
  const near=c=>{
   const point=c?.vehicleParking?.pose;
   return c?.vehicleInstanceId===id||c?.plate===car.plate||point&&Math.hypot(p.pose.x-point.x,p.pose.y-point.y)<=space.radius;
  };
  need(!Object.values(state.people).some(a=>near(a.caravan))&&!state.districts.some(d=>d.preowned?.some(near)),
   '车行原车位被占用');
 }
 const priorShop=repair?JSON.stringify(state.firms[shop]):null;
 const result=mutate(q,proof,{car,m,v,family},state);
 const {delta,listing,insured}=result;
 const workshop=state.firms[shop];
 if(repair)need(nat(workshop.cash)&&nat(workshop.stock));
 const request='family-care-'+signature;
 const civil=familyCivilFence(db,family),topology=staticMotionContextFence(q)??{sql:'1',bind:[]};
 const clear=physical?clearVehicleBays(q,[space],id):{sql:'1',bind:[]};
 need(await current(),'办理期间世界时钟或清单已变更');
 const hold=physical?await arrival(db,q,car,request):null;
 const vals=[who,request,receipt,quote,command[operation],signature,id,car.plate,city,car.condition,p.key,
  p.revision,v.actorRevision,version,q.worldMs,v.deposit,delta,protectedReserve,insured,hold?.hash??null];
 const authorize=db.prepare(`INSERT INTO ${care} VALUES(CASE WHEN (${civil.sql}) AND (${topology.sql}) AND (${clear.sql})
  AND EXISTS(SELECT 1 FROM society_npc_economic_principals WHERE principal_key=? AND actor_revision=? AND actor_json=?)
  AND NOT EXISTS(SELECT 1 FROM ${routes} j WHERE j.actor=? AND j.parking_revision=? AND j.vehicle_id=? AND j.until_ms>?
   AND NOT EXISTS(SELECT 1 FROM ${cancellations} n WHERE n.route=j.route)
   AND NOT EXISTS(SELECT 1 FROM ${crossings} t WHERE t.route=j.route AND t.phase='park'))
  AND NOT EXISTS(SELECT 1 FROM ${dealerNotes} WHERE actor=? AND closed_ms IS NULL AND (? OR reserve>?))
  THEN ? END,${vals.slice(1).map(()=>'?').join(',')})`).bind(...civil.bind,...topology.bind,...clear.bind,
   who,v.actorRevision,v.actorRaw,who,p.revision,id,q.worldMs,who,sell?1:0,v.deposit+delta,...vals);
 const receiptWrite=db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
  .bind(who,request,command[operation],delta,version+1,q.worldMs);
 const batch=[authorize,...(hold?[hold.write]:[]),receiptWrite];
 const changes=[];
 if(repair){
  const body=JSON.stringify(workshop);
  batch.push(db.prepare("UPDATE society_entities SET body=?,revision=? WHERE kind='firms' AND entity_id=? AND body=? AND revision<=?")
   .bind(body,version+1,String(shop),priorShop,version));
  changes.push({sql:"EXISTS(SELECT 1 FROM society_entities WHERE kind='firms' AND entity_id=? AND revision=w.version AND body=?)",
   args:[String(shop),body]});
 }
 // No projection of a bystander or login actor may be persisted.
 batch.push(...writeState(db,{...state,people:{},firms:[]},version+1));
 const district=state.districts[city];
 if(sell)changes.push({sql:`json_type(p.actor_json,'$.caravan')='null'
    AND json_extract(w.body,?)=? AND json_extract(w.body,?)=?`,
  args:[`$.districts[${city}].dealer`,district.dealer,`$.districts[${city}].preowned[0]`,JSON.stringify(district.preowned[0])]});
 else changes.push({sql:`json_extract(p.actor_json,'$.caravan.vehicleInstanceId')=?
    AND json_extract(p.actor_json,'$.caravan.plate')=? AND json_extract(p.actor_json,'$.caravan.vehicleParking.key')=?
    AND json_extract(p.actor_json,'$.caravan.condition')=? AND json_extract(p.actor_json,'$.caravan.insuredUntil')=?`,
  args:[id,car.plate,p.key,repair?100:car.condition,insured??car.insuredUntil]});
 batch.push(db.prepare(`INSERT INTO ${closed} VALUES(?,?,(
  SELECT w.version FROM society_world w JOIN society_npc_economic_principals p ON p.principal_key=?
  JOIN bank_accounts b ON b.npc_principal_key=p.principal_key AND b.user_id IS NULL
  JOIN society_receipts r ON r.actor=p.principal_key AND r.request_id=? AND r.version=w.version
  WHERE w.singleton=1 AND w.version=? AND json_extract(w.body,'$.treasury')=? AND r.delta=?
   AND p.actor_revision=? AND b.deposit=? AND b.frozen=0 AND ${changes.map(x=>'('+x.sql+')').join(' AND ')}),?)`)
  .bind(who,request,who,request,version+1,state.treasury,delta,v.actorRevision+1,v.deposit+delta,
   ...changes.flatMap(x=>x.args),listing));
 await db.batch(batch);
}

export async function settleNpcCare(db,q,proof,shop,ownerAuthority,shopAuthority,current){
 need(ownerAuthority===familyCareOffice&&shopAuthority===familyShopOffice&&q.sourceKind==='generated-npc'&&
  proof?.verified===true&&proof.consent===true&&proof.budgetApproved===true&&shop?.verified===true&&shop.accepted===true&&
  code(proof.receipt)&&code(proof.quote)&&shop.receipt===proof.quote&&shop.mandate===proof.receipt&&
  Object.hasOwn(command,proof.operation)&&nat(proof.protectedReserve)&&nat(proof.amount)&&proof.amount>0&&
  nat(proof.until)&&same(q,proof,subject)&&same(q,shop,subject)&&same(proof,shop,fields));
 const signature=await digest(['care-v1',...subject.map(k=>q[k]),proof.receipt,proof.quote,
  ...fields.map(k=>proof[k]),proof.protectedReserve]);
 const replay=()=>read(db,`SELECT a.version FROM ${care} c JOIN ${closed} a USING(actor,request_id)
  JOIN society_receipts r USING(actor,request_id) WHERE c.mandate=? AND c.signature=? AND r.version=a.version
   AND r.command=c.command AND r.delta=c.delta`,proof.receipt,signature);
 if(await replay())return {replayed:true};
 try{
  need(proof.until>q.worldMs&&same(proof,q,['worldVersion','worldMs','stateHash','topologyHash'])&&
   same(shop,q,['worldVersion','worldMs','stateHash','topologyHash']));
  await transfer(db,q,proof,signature,current);
  return {replayed:false};
 }catch(error){
  if(await replay())return {replayed:true};
  throw error;
 }
}
