import {verifiedVacancy} from './world63-family-mobility-rights.mjs';
import {deliverySpace} from './world63-family-mobility-lookup.mjs';
import {familyFleetSnapshot} from './world63-family-mobility-state.mjs';
import {fleetAct} from './fleet.mjs';
import {readVerifiedFormalObserver,formalMotionEncounterAuthority} from './world63-formal-motion-encounter.mjs';
import {chooseRegisteredDepotBay,freightPickupCounter} from '../../site/city2d-depot-bays.js';
// Private owner-side reducers. Never accept a household, consent, location proof,
// clock, title or balance from a public command. Commit under the caller's head CAS.
import {vehicleInstanceId} from './world63-registered-vehicle-key.mjs';
import {legalRegisteredPark,registeredParkingMotion,vehicleParkingAction,verifiedParkingResume} from './world63-vehicle-parking.mjs';
import {registeredOwner} from '../../site/city2d-registered-owner.js';
import {catalog} from '../../site/city2d-catalog.js';
import {readFamily,familyReceipt,verifiedTradeFamily} from './world63-family-mobility-roster.mjs';
export {readFamily};
import {fleet,specialPermit} from '../../site/city2d-fleet.js';
import {reduceVehicleDurability} from '../../site/city2d-vehicle-durability.js';

const check=(ok,message='家庭车辆凭证不完整')=>{if(!ok)throw Error(message)};
const same=(a,b)=>typeof a?.cid==='string'&&a.cid.length>0&&a.cid===b?.cid&&
 Number.isSafeInteger(a.generation)&&a.generation>0&&a.generation===b.generation;
const identity=m=>({cid:m.cid,generation:m.generation});
const purposes=['parking','work','school','shopping','escort','long-distance','home'];

// Same catalog policy as the independently deployable demand model. The
// seat column counts passengers, excluding the driver.
export function privatePassenger(model){
 if(!Number.isSafeInteger(model)||model<0||!fleet[model]||specialPermit(model)||fleet[model][5]<1)return false;
 const style=fleet[model][4],spec=catalog[style];
 if(!spec)return ['sedan','compact','suv','wagon','van'].includes(style);
 return spec.group>=1&&spec.group<=5&&!['taxi','hail','ranger','flat'].includes(spec.kit);
}

export function familyGarage(family,bindings,world,visibleInstances=null){
 const plates=new Set(),ids=new Set(),bays=new Set(),owners=new Set(),cars=[];
 for(const {owner,kind,caravan:c} of bindings){
  if(kind!=='private'||!family.members.some(m=>same(m,owner))||!c)continue;
  if(!privatePassenger(c.model))continue;
  const id=c.vehicleInstanceId,q=c.vehicleParking;
  const title=registeredOwner(c);
  check(title&&['own','rental'].includes(title.role),'原产权与登记用途待核验');
  check(vehicleInstanceId(id)&&!plates.has(c.plate)&&!ids.has(id)&&!owners.has(owner.cid));
  plates.add(c.plate);ids.add(id);owners.add(owner.cid);
  const verified=Number.isSafeInteger(q?.revision)&&q.revision>0&&Number.isSafeInteger(q.at)&&q.at>=0&&
   Number.isSafeInteger(q.pose?.x)&&Number.isSafeInteger(q.pose?.y)&&Number.isFinite(q.pose?.angle);
  const bay=verified&&q.status==='parked'?legalRegisteredPark(world,c,q.pose):null;
  if(bay){
   check(q.key===bay.key&&!bays.has(bay.key),'车位冲突');
   bays.add(bay.key);
  }
  cars.push({householdId:family.householdId,owner:identity(owner),id,
   tenure:title.role==='rental'?'rental':'owned',bay:bay?.key??null,
   location:bay?'parked':verified&&q.status==='driving'?'driving':'unverified'});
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
 if(purchase)check(prior===null,'须先核实本人车辆登记栏为空');
 if(!purchase){
  check(prior&&privatePassenger(prior.model)&&!prior.familyTrip&&!prior.vehicleParking?.pickup&&prior.vehicleParking?.status==='parked'&&vehicleInstanceId(prior.vehicleInstanceId));
  const role=registeredOwner(prior)?.role;
  check(role===(command.type==='returnCar'?'rental':'own'),'原产权与登记用途待核验');
  const bay=legalRegisteredPark(world,prior,prior.vehicleParking.pose);
  check(bay?.key===prior.vehicleParking.key&&(command.type==='insureCar'||bay?.kind==='depot'),'请先驾车返回车行');
 }
 if(command.type==='sellCar'){
  check(!prior.loan&&!prior.lien&&!prior.lease&&!prior.impounded&&!prior.stolen&&!prior.waterIncident?.recoveryDeparturePending,
   '车辆权属或使用受限，暂不能转让');
  check(prior.invoice&&(state.districts[prior.city].preowned?.length??0)<12,'二手库存已满或缺少原始购车记录');
 }
 if(command.type==='buyUsed'){
  const row=state.districts[command.city]?.preowned?.find(r=>r.listing===command.listing);
  check(row&&privatePassenger(row.model)&&vehicleInstanceId(row.vehicleInstanceId)&&row.condition>0&&
   !row.lien&&!row.loan&&!row.lease&&!row.impounded&&!row.stolen&&!Object.hasOwn(row,'rentedUntil')&&
   registeredOwner(row,command.city)?.role==='stock'&&row.vehicleParking?.status==='parked'&&
   legalRegisteredPark(world,{...row,city:command.city},row.vehicleParking.pose)?.key===row.vehicleParking.key,
   '须核验二手实车、原牌与原车位');
 }
 const [delta]=fleetAct(state,p,command,check,()=>{},true);
 // A completed disposal proves an empty slot. Missing legacy fields stay unknown.
 if(command.type==='sellCar'||command.type==='returnCar'){
  check(p.caravan==null);
  p.caravan=null;
 }
 if(command.type==='sellCar'){
  // Keep physical continuity through the dealer's existing used lot. Never
  // carry a prior driver's foot receipt, pickup, private trip or credentials.
  const row=state.districts[prior.city].preowned[0],{key,kind,pose,revision}=prior.vehicleParking;
  check(row.vehicleInstanceId===prior.vehicleInstanceId&&row.plate===prior.plate&&
   registeredOwner(row,prior.city)?.role==='stock');
  row.vehicleParking={status:'parked',at:state.now,key,kind,pose:{...pose},revision:revision+1};
 }
 if(purchase){
  const c=p.caravan;
  check(vehicleInstanceId(c.vehicleInstanceId)&&privatePassenger(c.model)&&
   registeredOwner(c)?.role===(command.type==='rentCar'?'rental':'own'));
  const bay=chooseRegisteredDepotBay(world,c).pickup;
  check(bay,'无可用交车点');
  const saved=c.vehicleParking;
  const pose=saved?.pose??{x:Math.round(bay.x),y:Math.round(bay.y),angle:bay.heading};
  const spot=legalRegisteredPark(world,c,pose);
  check(!Object.values(state.people).some(person=>person!==p&&person.caravan&&
   !person.caravan.vehicleParking&&person.caravan.city===c.city),'同城旧车停放位置待核验');
  check(spot?.kind==='depot'&&spot.key===bay.key);
  const stock=(state.districts[c.city].preowned??[]).map(v=>v.vehicleParking);
  const occupied=Object.values(state.people).filter(p=>p.caravan&&p.caravan!==c).map(p=>p.caravan.vehicleParking).filter(Boolean);
  for(const other of [...occupied,...stock,...peers]){
   const position=other?.pose??other;
   check(position&&other.key!==spot.key&&Math.hypot(position.x-pose.x,position.y-pose.y)>bay.length,'交车位已占用或待核验');
  }
  c.vehicleParking={...spot,pose,at:state.now,revision:(saved?.revision??0)+1,status:'parked'};
 }
 return delta;
}

const orderFields={
 registerCar:['city','model','price'],rentCar:['city','model','price'],
 buyUsed:['city','listing','price'],sellCar:['plate','minimum'],
 insureCar:['plate'],serviceCar:['plate','price'],returnCar:['plate']
};
function tradeOrder(context,input){
 const {uid,owner,request,epochId,epochAt}=context;
 const valid=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
 check(valid(uid)&&valid(request)&&valid(epochId)&&Number.isSafeInteger(epochAt)&&epochAt>0&&
  valid(owner?.cid)&&Number.isSafeInteger(owner.generation)&&owner.generation>0);
 check(input&&Object.getPrototypeOf(input)===Object.prototype&&Object.hasOwn(input,'type')&&
  typeof input.type==='string'&&Object.hasOwn(orderFields,input.type),'不支持的车行业务');
 const order={type:input.type},fields=orderFields[order.type];
 check(Object.keys(input).length===fields.length+1,'车行订单字段不符');
 for(const field of fields){
  const value=input[field];
  check(Object.hasOwn(input,field)&&(field==='plate'?valid(value):Number.isSafeInteger(value)&&value>=0),
   '车行订单字段不符');
  order[field]=value;
 }
 return {type:'familyTrade',epochId,epochAt,owner:identity(owner),order};
}
export const familyTradeAuthority=Symbol('authenticated family fleet owner');

// Only the authenticated owner host may post. The same actor and command may
// recover a receipt even after the title has been transferred or the head moved.
export async function settleFamilyTrade(db,context,command,authority){
 check(authority===familyTradeAuthority,'须由家庭车行服务核验');
 const {uid,request}=context;
 const body=tradeOrder(context,command);
 const posted=async()=>{
  const row=await db.prepare('SELECT command,version,delta FROM society_receipts WHERE actor=? AND request_id=?')
   .bind(uid,request).first();
  if(!row)return null;
  check(row.command===JSON.stringify(body),'该订单号已用于其他业务');
  return {ok:true,version:row.version,delta:row.delta,replayed:true};
 };
 const prior=await posted();
 if(prior)return prior;
 try{
  const {batch,delta,version}=await stageTrade(db,context,body);
  await db.batch(batch);
  return {ok:true,version,delta,replayed:false};
 }catch(error){
  // Another client can finish between the receipt lookup and any later read.
  const row=await posted();
  if(row)return row;
  throw error;
 }
}

// Compose private fleet changes with the existing receipt, bank and entity CAS.
// Call only inside the authenticated host after checking current clock/epoch,
// owner consent and authority. Use this variant to append host fences in one batch.
export async function prepareFamilyTrade(db,context,command,selectionFamily){
 return (await stageTrade(db,context,null,command,selectionFamily)).batch;
}
async function stageTrade(db,context,body,input,selectionFamily){
 const {uid,request,worldVersion}=context;
 check(typeof request==='string'&&request.length>0&&request.length<=128&&uid);
 const family=selectionFamily===undefined?await readFamily(db,context):verifiedTradeFamily(db,context,selectionFamily);
 check(family?.members.some(m=>m.sourceKind==='player'&&m.sourceKey===uid&&same(m,context.owner)),
  '只接受当前家庭中已绑定的玩家账户');
 body??=tradeOrder(context,input);
 const command=body.order;
 const dealers=Number.isSafeInteger(command.city)?[command.city*12+8]:[];
 const {state,write,version}=await familyFleetSnapshot(db,[uid],dealers,s=>{
  const {type,city,listing,model}=command;
  if(!['registerCar','rentCar','buyUsed'].includes(type))return {};
  const used=type==='buyUsed'?s.districts[city]?.preowned?.find(c=>c.listing===listing):null;
  const delivery=deliverySpace(context.world,city,used?.model??model,used);
  return {titles:used?[used]:[],spaces:delivery?[delivery]:[],deliveryCity:city,
   issueCity:type==='buyUsed'?undefined:city};
 });
 check(version===worldVersion&&state.now===context.worldMs,'家庭交易版本已变更');
 const payer=state.people[uid],car=payer?.caravan;
 const rights=[];
 if(context.vacancy&&payer&&!Object.hasOwn(payer,'caravan')){
  const m=family.members.find(v=>v.sourceKind==='player'&&v.sourceKey===uid);
  const row=await db.prepare("SELECT revision FROM society_entities WHERE kind='people' AND entity_id=?").bind(uid).first();
  const evidence=await verifiedVacancy(db,family,m,row?.revision);
  check(evidence&&evidence===context.vacancy);
  rights.push(evidence);
  payer.caravan=null;
 }
 const delta=familyTrade(state,{...context,family},command);
 const delivery=state.people[uid]?.caravan??car;
 const {motion,world}=context;
 let foot=null;
 if(command.type!=='insureCar'){
  check(motion&&motion.map===world&&['epochId','epochAt','worldVersion'].every(k=>motion[k]===family[k])&&
   motion.processedMs===family.worldMs&&Number.isSafeInteger(motion.worldMs)&&motion.worldMs>=family.worldMs);
  // The official motion reader uses sampled clock time. Only an already
  // committed cursor can date an asset transaction. For a clock ahead of
  // the cursor require the formal clock owner's ready contract at this head.
  const clock=context.processedClock;
  if(motion.worldMs!==family.worldMs||clock!==undefined){
   check(clock?.ok===true&&clock.source==='formal-committed-processed-clock-v1'&&
    clock.readyForActualActivities===true&&clock.paused===false&&
    ['epochId','epochAt','worldVersion'].every(k=>clock[k]===family[k])&&
    clock.processedWorldMs===family.worldMs&&clock.maxActualEventWorldMs===family.worldMs&&
    clock.authoritativeWorldMs===motion.worldMs,'处理时钟与到店凭证不符');
  }
  foot=await readVerifiedFormalObserver(db,uid,motion,formalMotionEncounterAuthority);
  const counter=freightPickupCounter(world,'district-'+delivery.city+'-8')?.point;
  const {x,y}=delivery.vehicleParking.pose;
  check(foot&&foot.city===delivery.city&&[[x,y],counter].some(p=>p&&
   Math.hypot(foot.position[0]-p[0],foot.position[1]-p[1])<=120),'请先本人到达该车行或原交车位');
  if(context.confirmAtDealer&&Date.now()-motion.nowMs>650){
   const current=await context.confirmAtDealer(foot);
   const next=current&&await readVerifiedFormalObserver(db,uid,current,formalMotionEncounterAuthority);
   check(next&&next.receiptRevision===foot.receiptRevision+1&&next.city===foot.city&&
    next.topologyHash===foot.topologyHash&&next.position.every((v,i)=>v===foot.position[i]),'交车时位置发生变化');
   foot=next;
  }
 }
 const batch=[familyReceipt(db,family,{uid,request,command:body,delta,foot,title:delivery,rights,
   streetConfirmation:context.streetConfirmation===true}),
  ...write(uid)];
 return {batch,delta,version:version+1};
}
