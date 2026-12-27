// Private dealer adapter. No public endpoint, automatic retirement, residual
// value, player transfer, new identity generator or migration runner.
import {deliverySpace} from './world63-family-mobility-lookup.mjs';
import {familyFleetSnapshot} from './world63-family-mobility-state.mjs';
import {familyGarage,familyTrade,familyImpact,privatePassenger} from './world63-family-mobility.mjs';
import {readFamily,familyReceipt} from './world63-family-mobility-roster.mjs';
import {readVerifiedFormalObserver,formalMotionEncounterAuthority} from './world63-formal-motion-encounter.mjs';
import {parseFleetPlate,quoteCar} from '../../site/city2d-fleet.js';
import {vehicleConditionTier} from '../../site/city2d-vehicle-durability.js';
import {vehicleInstanceId} from './world63-registered-vehicle-key.mjs';
import {inCustody} from '../../site/city2d-law.js';
import {wetVehicle} from './world63-vehicle-water.mjs';

export const familyLifecycleAuthority=Symbol('family vehicle lifecycle owner');
const ledger='world63_family_vehicle_dispositions_v1';
const check=(valid,message='需重新核验车辆处置授权')=>{if(!valid)throw Error(message)};
const positive=n=>Number.isSafeInteger(n)&&n>0;
const key=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=128;
const condition=n=>Number.isInteger(n)&&n>=0&&n<=100;
const same=(a,b,fields)=>a&&b&&fields.every(k=>Object.hasOwn(a,k)&&a[k]===b[k]);
const one=(db,sql,...a)=>db.prepare(sql).bind(...a).first();
const pins=['epochId','epochAt','worldVersion','worldMs','householdId','uid','cid','generation',
 'vehicleInstanceId','city','plate','purchased','model','condition','parkingRevision','bay','operation','request','ticket'];
const restoreGuard=event=>`CREATE TRIGGER world63_family_retired_${event.toLowerCase()}_v1
 BEFORE ${event} ON society_entities WHEN NEW.kind='people' AND json_type(NEW.body,'$.caravan')='object'
 BEGIN SELECT RAISE(ABORT,'retired_family_vehicle') WHERE EXISTS(
  SELECT 1 FROM ${ledger} t WHERE t.operation IN ('scrap','replace') AND
  t.vehicle_id=json_extract(NEW.body,'$.caravan.vehicleInstanceId'))
  OR EXISTS(SELECT 1 FROM ${ledger} t WHERE t.operation IN ('scrap','replace')
   AND t.plate=json_extract(NEW.body,'$.caravan.plate'));
 END`;
// Additive candidate, for reviewed installation only. Trigger scope is the
// existing epoch's plate namespace. Retain the history when disabling service.
export const familyLifecycleSchema=Object.freeze([
 `CREATE TABLE ${ledger}(
  ticket TEXT PRIMARY KEY NOT NULL, actor TEXT NOT NULL, request TEXT NOT NULL, operation TEXT NOT NULL
   CHECK(operation IN ('inspection','scrap','replace')), vehicle_id TEXT NOT NULL, plate TEXT NOT NULL,
  world_version INTEGER NOT NULL, world_ms INTEGER NOT NULL, detail TEXT NOT NULL CHECK(json_valid(detail)),
  UNIQUE(actor,request),FOREIGN KEY(actor,request) REFERENCES society_receipts(actor,request_id))`,
 `CREATE UNIQUE INDEX world63_family_final_instance_v1 ON ${ledger}(vehicle_id) WHERE operation IN ('scrap','replace')`,
 `CREATE UNIQUE INDEX world63_family_final_plate_v1 ON ${ledger}(plate) WHERE operation IN ('scrap','replace')`,
 `CREATE TRIGGER world63_family_disposition_guard_v1 BEFORE INSERT ON ${ledger}
  BEGIN SELECT RAISE(ABORT,'duplicate_family_disposition') WHERE
   EXISTS(SELECT 1 FROM ${ledger} WHERE ticket=NEW.ticket OR (actor=NEW.actor AND request=NEW.request))
   OR EXISTS(SELECT 1 FROM ${ledger} WHERE operation IN ('scrap','replace') AND vehicle_id=NEW.vehicle_id)
   OR EXISTS(SELECT 1 FROM ${ledger} WHERE operation IN ('scrap','replace') AND plate=NEW.plate);
   SELECT RAISE(ABORT,'family_disposition_conflict') WHERE NOT EXISTS(
   SELECT 1 FROM society_receipts r JOIN society_world w ON w.singleton=1 AND w.version+1=r.version
   JOIN society_entities e ON e.kind='people' AND e.entity_id=r.actor AND e.revision<=w.version
   WHERE r.actor=NEW.actor AND r.request_id=NEW.request AND r.version=NEW.world_version
   AND r.world_ms=NEW.world_ms AND json_extract(w.body,'$.now')=r.world_ms
   AND json_extract(r.command,'$.type')='familyLifecycle' AND json_extract(r.command,'$.op')=NEW.operation
   AND json_extract(r.command,'$.ticket')=NEW.ticket AND (CASE WHEN NEW.operation='replace' THEN
   r.delta<0 AND r.delta=-json_extract(NEW.detail,'$.replacement.cost') ELSE r.delta=0 END)
   AND json_extract(e.body,'$.caravan.vehicleInstanceId')=NEW.vehicle_id
   AND json_extract(e.body,'$.caravan.plate')=NEW.plate AND json_type(e.body,'$.caravan.rentedUntil') IS NULL
   AND json_extract(e.body,'$.caravan.vehicleParking.status')='parked'
   AND json_extract(e.body,'$.caravan.vehicleParking.key')=json_extract(NEW.detail,'$.bay')
   AND json_extract(e.body,'$.caravan.vehicleParking.revision')=json_extract(NEW.detail,'$.parkingRevision')
   AND json_extract(e.body,'$.caravan.condition')=json_extract(NEW.detail,'$.priorCondition'));
  END`,
 ...['UPDATE','DELETE'].map(event=>`CREATE TRIGGER world63_family_disposition_no_${event.toLowerCase()}_v1
   BEFORE ${event} ON ${ledger} BEGIN SELECT RAISE(ABORT,'immutable_family_disposition'); END`),
 restoreGuard('INSERT'),restoreGuard('UPDATE')
]);

// Information only. A damaged car or an unpopular ownership class never
// implies forfeiture. The dealer still rechecks its live charge and stock.
export function familyMaintenance(car,now){
 if(!privatePassenger(car?.model)||!vehicleInstanceId(car.vehicleInstanceId)||!condition(car.condition)||
   !positive(now)||!Number.isSafeInteger(car.purchased)||car.purchased<0||car.purchased>now)return null;
 const rental=Object.hasOwn(car,'rentedUntil'),quote=quoteCar(car.model);
 return {condition:vehicleConditionTier(car.condition),ageMs:now-car.purchased,
  serviceQuote:rental||car.condition===100?null:quote.service,
  insuranceDue:!rental&&positive(car.insuredUntil)?car.insuredUntil<=now:null,
  returnDue:rental&&positive(car.rentedUntil)?car.rentedUntil<=now:null,
  canDrive:car.condition>0&&!wetVehicle(car)&&!car.waterIncident?.recoveryDeparturePending&&
   (rental?car.rentedUntil:car.insuredUntil)>now,
  writes:0};
}

function verifiedHolder(state,family,q){
 const p=state.people[q.uid],c=p?.caravan;
 const m=family.members.find(m=>m.sourceKind==='player'&&m.sourceKey===q.uid);
 check(m&&m.lifeState==='active'&&Number.isInteger(m.age)&&m.age>=18&&same(m,p,['cid','generation'])&&
  !p.suspended&&!p.incident&&!p.ride&&!p.work&&!p.tram&&!p.highwayJourney&&!p.railJourney&&!p.metro2Journey&&
  !inCustody(p.armory?.case)&&!p.deceased&&p.lifeStatus!=='deceased','需当前在场的合法车主');
 check(q.kind==='private'&&c&&familyMaintenance(c,state.now)&&!Object.hasOwn(c,'rentedUntil')&&
  !c.familyTrip&&!c.vehicleParking?.pickup&&!wetVehicle(c)&&!c.waterIncident?.recoveryDeparturePending&&
  !c.loan&&!c.lien&&!c.lease&&!c.stolen&&!c.impounded,'在用、租用或权利受限车辆不可处置');
 const [entry]=familyGarage(family,[{kind:q.kind,owner:m,caravan:c}],q.world).cars;
 check(entry?.bay&&c.vehicleParking.kind==='depot'&&entry.bay.startsWith('depot:')&&
  c.vehicleParking.at<=state.now,'请先到原车行合法停稳');
 const other=x=>x&&x!==c&&(x.vehicleInstanceId===entry.id||x.plate===c.plate||x.vehicleParking?.key===entry.bay);
 check(!Object.values(state.people).some(v=>other(v.caravan))&&
  !state.districts.some(d=>d.preowned?.some(other)),'产权或停车位置冲突');
 return {p,c,m};
}

async function posted(db,uid,body){
 const result=await one(db,`SELECT d.operation,d.world_version,d.ticket,r.command,r.delta FROM ${ledger} d
  JOIN society_receipts r ON r.actor=d.actor AND r.request_id=d.request
  WHERE d.actor=? AND d.request=?`,uid,body.request);
 if(!result)return null;
 check(result.command===JSON.stringify(body)&&result.operation===body.op&&result.ticket===body.ticket,'处置订单已使用');
 return {ok:true,replayed:true,version:result.world_version,delta:result.delta};
}

// The host reads its already issued, single-use dealer ticket independently.
// No consent, price, asset, licence, value or impact is trusted from a command.
export function createFamilyLifecycle({readTicket}={},authority){
 if(authority!==familyLifecycleAuthority||typeof readTicket!=='function')return null;
 return async function settle(db,q,command,token){
  check(token===familyLifecycleAuthority&&key(q?.uid)&&key(q.ticket)&&q.world?.at&&Array.isArray(q.peers));
  const {op,request}=command??{};
  check(['inspection','replace','scrap'].includes(op)&&key(request)&&Object.keys(command).every(k=>['op','request'].includes(k)));
  const body={type:'familyLifecycle',op,request,ticket:q.ticket};
  const prior=await posted(db,q.uid,body);
  if(prior)return prior;
  try{
   const family=await readFamily(db,q);
   check(family);
   check(q.motion?.map===q.world&&same(q.motion,q,['epochId','epochAt','worldVersion','worldMs']));
   const foot=await readVerifiedFormalObserver(db,q.uid,q.motion,formalMotionEncounterAuthority);
   let proof;
   const {state,version,write}=await familyFleetSnapshot(db,[q.uid],[],async current=>{
    const {c,m}=verifiedHolder(current,family,q);
    const {pose}=c.vehicleParking;
    check(foot&&foot.actorCid===m.cid&&foot.actorGeneration===m.generation&&foot.city===c.city&&
     Math.hypot(foot.position[0]-pose.x,foot.position[1]-pose.y)<=120,'请由车主本人到交车位核验');
    proof=await readTicket(db,{uid:q.uid,ticket:q.ticket});
    const spaces=[c.vehicleParking];
    if(op!=='replace')return {spaces};
    const next=deliverySpace(q.world,c.city,proof?.replacement?.model);
    check(next,'待核验换车交付位置');
    spaces.push(next);
    return {spaces,issueCity:c.city,deliveryCity:c.city};
   });
   check(version===q.worldVersion&&state.now===q.worldMs);
   // Check the old title and bay again with the actual conflicting
   // positions, identifiers and plates loaded at this same version.
   const {p,c,m}=verifiedHolder(state,family,q);
   const {key:bay,revision:parkingRevision}=c.vehicleParking;
   const expected={epochId:q.epochId,epochAt:q.epochAt,worldVersion:version,worldMs:state.now,
    householdId:family.householdId,uid:q.uid,cid:m.cid,generation:m.generation,operation:op,
    vehicleInstanceId:c.vehicleInstanceId,plate:c.plate,purchased:c.purchased,model:c.model,city:c.city,
    condition:c.condition,parkingRevision,bay,request,ticket:q.ticket};
   check(proof?.verified===true&&proof.classification==='private'&&same(proof,expected,pins)&&
    positive(proof.validUntil)&&proof.validUntil>state.now);
   const detail={bay,parkingRevision,priorCondition:c.condition,model:c.model,city:c.city,purchased:c.purchased,
    epochId:q.epochId,epochAt:q.epochAt};
   let delta=0;
   if(op==='inspection'){
    const {impact}=proof;
    check(proof.incidentVerified===true&&Number.isFinite(impact?.speed)&&impact.speed>0&&
     Number.isFinite(impact.severity)&&impact.severity>0&&impact.severity<=4);
    // The canonical parking validator requires integer condition. Preserve
    // sub-point wear within the same service cycle.
    const carry=Number.isFinite(c.inspectionWear)&&c.inspectionWear>=0&&c.inspectionWear<1&&
     c.condition===c.inspectedCondition?c.inspectionWear:0;
    const damage=familyImpact({...c,condition:c.condition-carry},impact);
    c.condition=detail.condition=Math.ceil(damage.condition);
    c.inspectedCondition=c.condition;
    c.inspectionWear=c.condition-damage.condition;
   }else{
    check(proof.ownerConfirmed===true&&proof.unencumbered===true&&proof.disposalAccepted===true&&
     proof.confirmedNoCompensation===true,'需车主明确同意、权利核验及车行实车接收');
    const district=state.districts[c.city],dealer=state.firms[c.city*12+8];
    check(dealer?.open&&!dealer.sealed&&district&&Number.isSafeInteger(district.licenses??0));
    const serial=parseFleetPlate(c.plate);
    check(serial?.city===c.city&&positive(serial.number));
    district.licenses=Math.max(district.licenses??0,serial.number);
    // Nothing is committed until the optional replacement has its own
    // verified, vacant delivery bay and the original bank accepts the cost.
    delete p.caravan;
    if(op==='replace'){
     const r=proof.replacement;
     check(r&&privatePassenger(r.model)&&r.city===c.city&&r.price===quoteCar(r.model).total,
      '新车价格、车型或交车城市已变化');
     delta=familyTrade(state,{family,uid:q.uid,owner:m,kind:'private',world:q.world,peers:q.peers},
      {type:'registerCar',city:r.city,model:r.model,price:r.price});
     const next=p.caravan;
     check(vehicleInstanceId(next.vehicleInstanceId)&&next.vehicleInstanceId!==c.vehicleInstanceId&&
      next.plate!==c.plate&&delta===-r.price&&next.vehicleParking.status==='parked');
     detail.replacement={id:next.vehicleInstanceId,plate:next.plate,model:next.model,bay:next.vehicleParking.key,cost:-delta};
    }else check(proof.replacement==null);
   }
   const receipt=familyReceipt(db,family,{uid:q.uid,request,command:body,delta,foot,title:p.caravan??c});
   const archive=db.prepare(`INSERT INTO ${ledger}
    (ticket,actor,request,operation,vehicle_id,plate,world_version,world_ms,detail)
    VALUES(?,?,?,?,?,?,?,?,?)`).bind(q.ticket,q.uid,request,op,c.vehicleInstanceId,c.plate,
     version+1,state.now,JSON.stringify(detail));
   await db.batch([receipt,archive,...write(q.uid)]);
   return {ok:true,replayed:false,version:version+1,delta};
  }catch(error){
   const result=await posted(db,q.uid,body);
   if(result)return result;
   throw error;
  }
 };
}
