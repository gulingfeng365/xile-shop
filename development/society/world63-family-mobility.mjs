import {readState,writeState} from './storage.mjs';
import {fleetAct} from './fleet.mjs';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
// Private owner-side reducers. Never accept a household, consent, location proof,
// clock, title or balance from a public command. Commit under the caller's head CAS.
import {vehicleInstanceId} from './world63-registered-vehicle-key.mjs';
import {legalRegisteredPark,registeredParkingMotion,vehicleParkingAction,verifiedParkingResume} from './world63-vehicle-parking.mjs';
import {fleet,parseFleetPlate,specialPermit} from '../../site/city2d-fleet.js';
import {reduceVehicleDurability} from '../../site/city2d-vehicle-durability.js';

const check=(ok,message='家庭车辆凭证不完整')=>{if(!ok)throw Error(message)};
const same=(a,b)=>typeof a?.cid==='string'&&a.cid.length>0&&a.cid===b?.cid&&
 Number.isSafeInteger(a.generation)&&a.generation>0&&a.generation===b.generation;
const identity=m=>({cid:m.cid,generation:m.generation});
const purposes=['work','school','shopping','escort','long-distance','home'];

// Bounded lookup through receipt ordinals, never scan the national roster.
// Fail closed on family changes until a fresh authoritative roster is available.
export async function readFamily(db,{epochId,epochAt,worldVersion,householdId,manifestId}){
 const {results}=await db.prepare(`SELECT h.member_count n,p.cid,p.ordinal,p.generation,
    json_extract(p.current_json,'$.age') age,json_extract(p.current_json,'$.lifeState') lifeState
  FROM world63_c38_initial_household_receipt_v1 h
  JOIN society_world w ON w.singleton=1 AND w.version=? AND h.world_version<=w.version
  JOIN json_each(h.members_json) m
  JOIN society_pop_members p ON p.epoch_id=h.epoch_id AND p.epoch_at=h.epoch_at
    AND p.ordinal=json_extract(m.value,'$.ordinal') AND p.cid=json_extract(m.value,'$.cid')
    AND p.generation=json_extract(m.value,'$.generation') AND p.world_version<=w.version
  JOIN world63_c38_alias_index a ON a.manifest_id=h.manifest_id AND a.formal_ordinal=p.ordinal
    AND a.formal_cid=p.cid AND a.generation=p.generation
  WHERE h.epoch_id=? AND h.epoch_at=? AND h.household_id=? AND h.manifest_id=?
    AND p.source_kind='generated-npc' AND json_extract(p.current_json,'$.household')=h.household_id
    AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations r WHERE r.manifest_id=h.manifest_id)
  ORDER BY p.ordinal LIMIT 5`).bind(worldVersion,epochId,epochAt,householdId,manifestId).all();
 if(!results.length||results.length!==results[0].n||new Set(results.map(r=>r.cid)).size!==results.length)return null;
 return {householdId,epochId,epochAt,worldVersion,members:results};
}

export function familyGarage(family,bindings,world,visibleInstances=null){
 const plates=new Set(),ids=new Set(),bays=new Set(),owners=new Set(),cars=[];
 for(const {owner,kind,caravan:c} of bindings){
  if(kind!=='private'||!family.members.some(m=>same(m,owner))||!c)continue;
  if(!Number.isSafeInteger(c.model)||!fleet[c.model]||specialPermit(c.model)||fleet[c.model][5]<2)continue;
  const id=c.vehicleInstanceId,q=c.vehicleParking;
  check(vehicleInstanceId(id)&&!plates.has(c.plate)&&Number.isSafeInteger(c.city)&&parseFleetPlate(c.plate)?.city===c.city&&!ids.has(id)&&!owners.has(owner.cid));
  plates.add(c.plate);ids.add(id);owners.add(owner.cid);
  const bay=q?.status==='parked'?legalRegisteredPark(world,c,q.pose):null;
  if(bay){
   check(q.key===bay.key&&!bays.has(bay.key),'车位冲突');
   bays.add(bay.key);
  }
  cars.push({householdId:family.householdId,owner:identity(owner),id,
   tenure:Object.hasOwn(c,'rentedUntil')?'rental':'owned',bay:bay?.key??null,
   location:bay?'parked':q?.status==='driving'?'driving':'unverified'});
 }
 return {cars,registered:cars.filter(c=>c.tenure==='owned').length,
  parked:bays.size,mapVehicles:visibleInstances instanceof Set?cars.filter(c=>visibleInstances.has(c.id)).length:null};
}

export function travelOptions(available,canDrive){
 return [...(canDrive?['car']:[]),...['walk','cycle','bus','taxi'].filter(k=>available.includes(k))];
}

// Returns the next private title, never a replacement actor or a second title.
// Driver identity binds the one-time foot proof and all subsequent heartbeats.
export function familyTrip(frame,op){
 const {family,owner,driver,uid,caravan:car,world,now,spot,people,peers,activity}=frame;
 const member=family.members.find(m=>same(m,driver));
 const id=car.vehicleInstanceId;
 const holders=Object.values(people).filter(p=>p.caravan?.vehicleInstanceId===id);
 check(holders.length===1&&same(holders[0],owner)&&holders[0].caravan===car);
 check(spot.parkingContext?.epochId===family.epochId&&spot.parkingContext.epochAt===family.epochAt);
 if(spot.footAuthority)check(['epochId','epochAt','topologyHash'].every(k=>spot.footAuthority[k]===spot.parkingContext[k]));
 const [entry]=familyGarage(family,[frame],world).cars;
 check(entry?.tenure==='owned'&&member?.lifeState==='active'&&Number.isSafeInteger(member.age)&&member.age>=18);
 check(frame.licensed===true&&!driver.suspended&&!driver.incident&&!driver.ride&&!driver.highwayJourney&&
  !driver.railJourney&&!driver.metro2Journey&&!driver.tram&&uid&&same(people[uid],driver));
 check(same(owner,driver)||frame.grants?.some(g=>same(g.driver,driver)&&same(g.owner,owner)&&
  g.householdId===family.householdId&&g.vehicleInstanceId===id&&g.expires>now));
 const carCopy=structuredClone(car),trip=carCopy.familyTrip;
 const q=carCopy.vehicleParking;
 check(q&&Number.isSafeInteger(now)&&now>=q.at&&car.condition>0&&car.insuredUntil>now);
 if(op==='preparePickup'){
  check(entry.bay&&(!trip||q.pickup?.expiresAtReal<spot.serverNow)&&purposes.includes(activity?.purpose)&&activity.destinationBay&&activity.destinationBay!==entry.bay);
  check(!q.pickup||q.pickup.expiresAtReal<spot.serverNow,'车辆正由其他成员提取');
  check(!Object.values(people).some(p=>p.caravan?.familyTrip&&(p.caravan.vehicleParking?.pickup?.expiresAtReal??Infinity)>=spot.serverNow&&same(p.caravan.familyTrip.driver,driver)));
  carCopy.familyTrip={driver:identity(driver),householdId:family.householdId,origin:entry.bay,
   purpose:activity.purpose,destinationBay:activity.destinationBay,motion:null};
 }else{
  check(trip&&same(trip.driver,driver)&&trip.householdId===family.householdId);
 }
 if(op==='motion'){
  check(q.status==='driving'&&spot.seen>(trip.motion?.seen??-1));
  const next=registeredParkingMotion(carCopy,driver,trip.motion,{...spot,worldMs:now},world);
  check(next?.seen===spot.seen,'未通过连续驾驶核验');
  trip.motion=next;
  return carCopy;
 }
 check(['preparePickup','depart','park'].includes(op));
 const actor={...driver,caravan:carCopy};
 const action={op,plate:car.plate,purchased:car.purchased,request:frame.request};
 if(op==='depart')action.pickupId=frame.pickupId;
 // Include the borrower's own parked car in the overlap test as well.
 const others=Object.create(null);
 for(const [key,p] of Object.entries(people)){
  if(!same(p,owner))others[key===uid?'parked:'+key:key]=p;
 }
 vehicleParkingAction({now,people:others,firms:{}},uid,actor,action,
  {...spot,registeredMotion:trip?.motion},peers,check,world);
 if(op==='park'){
  carCopy.lastFamilyTrip={purpose:trip.purpose,at:now,arrived:carCopy.vehicleParking.key===trip.destinationBay};
  delete carCopy.familyTrip;
 }
 return carCopy;
}

export function resumeFamilyTrip(car,driver,world){
 const t=car.familyTrip;
 return t&&same(t.driver,driver)?verifiedParkingResume(car,driver,t.motion,world):null;
}

export function familyImpact(car,impact){
 const {durability}=reduceVehicleDurability({durability:car.condition},impact);
 return {...car,condition:durability};
}

// Run on a disposable write snapshot. The caller batches the returned delta in
// society_receipts with writeState. Exceptions invalidate the whole snapshot.
export function familyTrade(state,{family,uid,owner,kind,world,peers},command){
 const p=state.people[uid],prior=p?.caravan;
 check(kind==='private'&&p&&same(p,owner)&&family.members.some(m=>same(m,p)&&m.lifeState==='active'&&m.age>=18));
 check(!p.ride&&!p.incident&&!p.suspended&&!p.highwayJourney&&!p.railJourney&&!p.metro2Journey&&!p.tram);
 const purchase=['registerCar','rentCar','buyUsed'].includes(command.type);
 check(purchase||['serviceCar','insureCar','returnCar','sellCar'].includes(command.type));
 if(!purchase){
  check(prior&&!prior.familyTrip&&prior.vehicleParking?.status==='parked'&&vehicleInstanceId(prior.vehicleInstanceId));
  const bay=legalRegisteredPark(world,prior,prior.vehicleParking.pose);
  check(bay?.key===prior.vehicleParking.key&&bay?.kind==='depot','请先驾车返回车行');
 }
 if(command.type==='buyUsed'){
  const row=state.districts[command.city]?.preowned?.find(r=>r.listing===command.listing);
  check(row&&vehicleInstanceId(row.vehicleInstanceId)&&row.condition>0,'须核验二手实车与状态');
 }
 const [delta]=fleetAct(state,p,command,check,()=>{},true);
 if(purchase){
  const c=p.caravan;
  check(vehicleInstanceId(c.vehicleInstanceId)&&!specialPermit(c.model)&&fleet[c.model][5]>=2);
  const bay=chooseRegisteredDepotBay(world,c).pickup;
  check(bay,'无可用交车点');
  const pose={x:Math.round(bay.x),y:Math.round(bay.y),angle:bay.heading};
  const spot=legalRegisteredPark(world,c,pose);
  check(!Object.values(state.people).some(person=>person!==p&&person.caravan&&
   !person.caravan.vehicleParking&&person.caravan.city===c.city),'同城旧车停放位置待核验');
  check(spot?.kind==='depot'&&spot.key===bay.key);
  for(const other of [...Object.values(state.people).map(v=>v.caravan?.vehicleParking),...peers]){
   if(!other)continue;
   check(other.key!==spot.key&&other.pose&&Math.hypot(other.pose.x-pose.x,other.pose.y-pose.y)>bay.length,'交车位已占用');
  }
  c.vehicleParking={...spot,pose,at:state.now,revision:1,status:'parked'};
 }
 return delta;
}

// Compose private fleet changes with the existing receipt, bank and entity CAS.
// Call only inside the authenticated host after checking current clock/epoch,
// owner consent and authority. This module exposes no route or direct commit.
export async function prepareFamilyTrade(db,context,command){
 const {uid,request,worldVersion}=context;
 check(typeof request==='string'&&request.length>0&&request.length<=128&&uid);
 const family=await readFamily(db,context);
 check(family);
 const {state,previous,version}=await readState(db);
 check(version===worldVersion&&state.now===context.worldMs,'家庭交易版本已变更');
 const delta=familyTrade(state,{...context,family},command);
 return [db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
  .bind(uid,request,JSON.stringify(command),delta,version+1,state.now),
  ...writeState(db,state,version+1,previous)];
}
