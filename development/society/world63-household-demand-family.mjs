// Private owner inputs only. Map routine, shared address and a matching
// household number do not grant occupancy, kinship or access to another
// member's money. The existing housing owner and each consent are required.
import {apartment,wards} from '../../site/city2d-atlas.js';
import {blockCoords} from '../../site/city2d-grid.js';
import {residentialUnits} from '../../site/city2d-residential-units.js';
import {identity,locate,npcSceneSample} from '../../site/city2d-routine.js';
import {isWeekendAt} from '../../site/city2d-settlement-population.js';
import {address} from '../../site/city2d-jobs.js';
import {originY,width} from '../../site/city2d-region.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {blocker} from '../../site/city2d-geometry.js';
import {localDay} from '../../site/city2d-leisure.js';
import {shopDoorNotice} from '../../site/city2d-enterprise.js';
import {byDoor} from '../../site/city2d-development.js';
import {housingAccess,homeInventory,homeQuote} from './home-market.mjs';
import {quote} from './model.mjs';
import {scheduleIntent,civicWorksite} from './world63-occupation-duty-scene.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {occupationCurrency} from './world63-occupation-economy-contract.mjs';
import {populationLifecycleScope,createPopulationLifecycle,approvedLifecycleEvidence} from './world63-occupation-lifecycle.mjs';
import {observeEnterpriseLabour,enterpriseReviewScope} from './world63-occupation-market-feedback.mjs';
import {householdDemandScope,planHouseholdBaskets,natural,key} from './world63-household-demand-plan.mjs';

export const approvedHouseholdOwner=Symbol('authorized-synthetic-household-only');
export const requireHousehold=(ok,code)=>{if(!ok){const e=new Error(code);e.householdCode=code;throw e}};
const check=requireHousehold;
export const signedRoster=h=>JSON.stringify([h.id,h.revision,h.city,h.districtId,h.unit,h.ward,h.tenure,h.home,h.homeRevision,h.holder,h.capacity,
 h.members.map(m=>[m.actor,m.cid,m.generation,m.localId,m.membershipRevision]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0)]);
export const journeyBinding=(epoch,h,m)=>JSON.stringify([epoch,h.id,h.home,h.homeRevision,h.districtId,
 m.cid,m.generation,m.localId]);
const sameXY=(p,q)=>p?.length===2&&q?.length===2&&p.every((x,i)=>Number.isFinite(x)&&x===q[i]);
const explicit=v=>v?.formal===false&&v.synthetic===true;
export function verifyHouseholdProof(proof,actor,version,worldMs,authority){
 check(authority===approvedHouseholdOwner&&explicit(proof)&&proof.scope===householdDemandScope&&
  proof.source==='approved-synthetic-household'&&key(proof.epoch)&&proof.epoch.startsWith('synthetic.')&&
  proof.version===version&&proof.worldMs===worldMs&&natural(version,1)&&natural(worldMs),'authority-required');
 const {household:h,lifecycle:l}=proof;
 check(explicit(l)&&l.scope===populationLifecycleScope&&l.epoch===proof.epoch&&l.epoch===l.career?.epoch&&
  l.revision===l.career.revision&&proof.lifecycleRevision===l.revision&&
  createPopulationLifecycle(l.career,l.metadata,approvedLifecycleEvidence).ok,'population-unverified');
 const index=h?.tenure==='registered'?h.ward:h?.unit;
 check(key(h?.id)&&key(h.home)&&natural(h.revision,1)&&natural(h.city,0,62)&&key(h.districtId)&&
  h.residenceVerified===true&&natural(h.capacity,1,16)&&natural(index,0,wards.length-1)&&
  wards[index].city===h.city&&Array.isArray(h.members)&&natural(h.members.length,1,h.capacity)&&
  h.members.some(m=>m.actor===actor)&&h.members.some(m=>m.actor===h.holder),'household-or-capacity');
 for(const field of ['actor','cid','localId'])check(new Set(h.members.map(m=>m[field])).size===h.members.length,'duplicate-member');
 const roster=signedRoster(h),members=h.members.map(m=>{
  const token=m.consent;
  check(key(m.actor)&&key(m.cid)&&natural(m.generation,1)&&key(m.localId)&&token?.roster===roster&&
   token.confirmed===true&&token.actor===m.actor&&token.cid===m.cid&&token.generation===m.generation&&
   token.epoch===proof.epoch&&token.allowDemand===true&&token.shareIncome===true&&natural(token.until,worldMs+1)&&
   natural(token.protect)&&natural(token.maxDailyFood)&&typeof token.allowOwnFood==='boolean','missing-or-expired-consent');
  const record=l.metadata.find(x=>x.memberKeys?.includes(m.actor));
  const c=record&&l.career.cohorts.find(v=>v.id===record.cohortId);
  check(c&&record.membershipRevision===m.membershipRevision&&record.lastWorldMs<=worldMs&&
    c.city===h.city&&c.districtId===h.districtId,'member-moved-or-unverified');
  return {m,c,school:record.schooling,employer:l.career.employers.find(v=>v.id===c.job?.employerId)};
 });
 return {h,members,epoch:proof.epoch,lifecycleRevision:l.revision};
}

function residence(map,s,h){
 const holder=s.people[h.holder],registered=h.tenure==='registered';
 const home=registered?holder?.birthHome:housingAccess(holder);
 let a;
 if(registered){
  // A registration is neither ownership nor household consent. This branch
  // additionally requires a current, separate housing occupancy grant.
  const grant=h.occupancy;
  check(!holder?.homeTitle&&!(holder?.lease?.until>s.tick)&&home?.home===h.home&&home.city===h.city&&
   home.ward===h.ward&&/^road-[0-9]+$/.test(home.door)&&grant?.source==='approved-synthetic-occupancy'&&
   grant.current===true&&grant.revision===h.homeRevision&&natural(h.homeRevision,1)&&grant.holder===h.holder&&
   grant.home===home.home&&grant.roster===signedRoster(h)&&natural(grant.until,s.now+1),'registration-not-occupancy');
  const tile=blockCoords(Math.floor(Number(home.door.slice(5))/4));
  check(tile,'home-not-mapped');a={...tile,id:home.door};
 }else{
  check(home&&home.unit===h.unit&&home.city===h.city&&
    (holder.homeTitle||natural(home.until,s.tick+1))&&!(home.sharedUntil>s.tick)&&
    h.home===home.home&&holder.homeRevision===h.homeRevision&&natural(h.homeRevision,1),'home-changed-or-expired');
  a=apartment(home.unit);
 }
 const tile=map.at(a.i*width,originY(a.j)),lot=tile?.lots?.find(l=>l.plotId===a.id);
 const unit=lot&&[...residentialUnits(lot)].find(r=>r.home===home.home&&r.floor===home.floor&&r.room===home.room);
 const door=tile?.stops?.[a.id]?.slice(0,2);
 check(home.door===a.id&&unit&&door&&lot.address?.area?.city===h.city&&
  (!registered||lot.address.area.n===wards[h.ward].n),'home-not-mapped');
 const {occupied,demand}=homeInventory(s);
 const conflicts=q=>q&&(q.home===home.home||q.home===home.door||q.door===home.door&&!q.home);
 check((registered||occupied.has(home.unit))&&!Object.values(s.people).some(p=>
   (!registered||p!==holder)&&conflicts(p.birthHome)||p!==holder&&(conflicts(p.homeTitle)||
   p.lease?.until>s.tick&&conflicts(p.lease))),'home-occupancy-conflict');
 const rentDue=!registered&&!holder.homeTitle&&home.until<=s.tick+6;
 return {room:a.id+':1',door,id:a.id,unit:h.unit,address:unit.home,dwellings:unit.capacity,
  capacity:h.capacity,people:h.members.length,kind:registered?'registered':holder.homeTitle?'owned':'rented',
  renewalReserve:rentDue?homeQuote(h.unit,demand).rent:0};
}
function memberJob(s,member,p,worldMs){
 const {c,employer:e,m,school}=member;
 const employed=c.status.startsWith('employed:');
 const enrolled=school?.state==='enrolled';
 if(employed){
  const f=s.firms[p.firm];
  check(e?.open&&e.firmId===p.firm&&natural(p.firm)&&f?.open&&!f.sealed&&f.city===c.city&&f.sector===e.sector&&
    f.staff?.includes(m.actor)&&c.job.roleKey==='base:'+p.role&&e.districtId===c.districtId,'employment-changed');
 }else check(p.firm==null&&p.role==null&&!p.work,'employment-changed');
 const schedule=employed?e:enrolled?m.school:null;
 if(enrolled&&!employed)check(schedule?.schoolId===school.schoolId,'school-changed');
 const w=schedule&&scheduleIntent(schedule.shifts,schedule.group,worldMs,schedule.calendar);
 if(employed||enrolled)check(w,'schedule-unverified');
 const hour=npcSceneSample(worldMs).hour,rest=hour<6||hour>=22;
 let activity=rest?'rest':'at-home';
 if(w?.scheduled)activity=employed?'work':'class';
 else if(w?.intent==='go-to-work')activity=employed?'go-to-work':'go-to-school';
 else if(w?.intent==='leave')activity='leave';
 else if(!rest&&c.status==='retired')activity='retired-at-home';
 else if(c.status==='unemployed'&&hour>=9&&hour<16&&!isWeekendAt(worldMs))activity='seek-work';
 return {activity,status:enrolled&&!employed?'student':c.status,commute:w?.intent==='go-to-work',
  enrolled,employed,shiftStart:w?.shiftStart??null};
}
export function mappedHouseholdHome(map,s,h,member,home){
 const {m}=member,proof=readLocalResidentEvidence({city:h.city,localId:m.localId});
 check(proof.ok&&proof.home.plotId===home.id&&sameXY(proof.home.door,home.door)&&
   (!proof.mapIdentity.student||member.school?.state==='enrolled'),'resident-without-house');
 const start=locate(map,identity(m.localId),proof.routineProof.sampleWorldMs,[],{},false);
 check(start?.room===home.room&&sameXY(start.door,home.door),'invalid-home-routine');
 // The approved private episode starts at this existing lobby rest point.
 // A model sampled at rest is never presented as a formal current position.
 return [start.x,start.y];
}
// A delivery-board approach within 86 is not an entrance. Recheck
// the same-tile nearest-door interaction (<29) and walking rules.
function entrance(map,tile,site,door,resolve){
 const candidate=resolve?.(map,site.id),p=candidate?.point;
 check(candidate?.id===site.id&&candidate.city===site.city&&sameXY(candidate.door,door)&&
  Array.isArray(p)&&sameXY(p,p)&&map.at(...p)===tile&&!blocker('street',...p,map,true)&&
  pedestrianRoadPlace(tile,...p)!=='road','no-verified-shop-entrance');
 const distance=q=>Math.hypot(p[0]-q[0],p[1]-q[1]),d=distance(door);
 check(d<29&&Object.entries(tile.stops).every(([id,q])=>id===site.id||distance(q)>d),'different-nearest-door');
 return p.slice();
}
export function householdOutlet(map,s,h,location,epoch,version,workplaceDoorApproach){
 check(location?.city===h.city&&location.districtId===h.districtId,'outside-service-district');
 const base={...address(h.city,6),city:h.city},firmIndex=h.city*12+6;
 const site=location.door===base.id?base:byDoor.get(location.door);
 check(site?.city===h.city,'unknown-shop');
 const tile=map.at(site.i*width,originY(site.j)),lot=tile?.lots?.find(l=>l.plotId===site.id);
 const door=tile?.stops?.[site.id]?.slice(0,2);
 check(door&&lot?.use==='retail'&&!lot.closed,'shop-not-mapped');
 const common={id:site.id,room:site.id+':1',door,category:'food',key:site.id,currency:occupationCurrency};
 if(site===base){
  const firm=s.firms[firmIndex],firms=[];
  firms[firmIndex]={...firm,price:quote(firm)};
  const shop=shopDoorNotice(lot,site.id,firms);
  check(shop&&shop.index===firmIndex&&natural(shop.stock)&&natural(shop.price,1)&&natural(firm.cash),'unverified-goods');
  return {...common,kind:'shop',firmIndex,stock:shop.stock,open:shop.open,price:shop.price};
 }
 const unit=observeEnterpriseLabour(s,{scope:enterpriseReviewScope,door:site.id,epoch,version});
 const q=s.enterprises?.[site.id];
 check(unit.ok&&unit.license===1&&natural(q.stock),'unlicensed-food');
 const point=entrance(map,tile,site,door,workplaceDoorApproach);
 return {...common,point,kind:'enterprise',stock:q.stock,open:unit.open,price:unit.price,priceRevision:unit.priceRevision};
}

// A household can request an already approved game visit. A listing,
// doctor title, work schedule or forecast alone cannot activate it.
function clinicVisit(map,s,proof,records,worldMs){
 const {household:h,clinic:q}=proof;
 if(!q)return null;
 const patient=records.find(r=>r.member.actor===q.patient),doctor=records.find(r=>r.member.actor===q.doctor);
 const city=h.city,firmIndex=city*12+4,facility=s.firms[firmIndex],a=address(city,4);
 const site=civicWorksite(map,{city,sector:4,plotId:a.id,floor:1});
 const door=map.at(a.i*width,originY(a.j)).stops?.[a.id]?.slice(0,2);
 check(q.source==='approved-synthetic-clinic-visit'&&key(q.ticket)&&q.epoch===proof.epoch&&q.confirmed===true&&
  q.city===city&&q.districtId===h.districtId&&q.firm===firmIndex&&site&&door&&
  patient&&doctor&&patient!==doctor&&patient.member.cid===q.patientCid&&doctor.member.cid===q.doctorCid&&
  natural(q.start)&&natural(q.until,q.start+1)&&localDay(q.start)===localDay(q.until-1)&&
  natural(q.price,1)&&q.currency===occupationCurrency&&natural(facility.stock)&&natural(facility.cash),'unverified-clinic');
 const t=s.householdTrips?.[q.doctor],p=doctor.p;
 const staffed=doctor.role.activity==='work'&&p.firm===firmIndex&&p.role===0&&p.certificates?.[firmIndex+'-0']&&
  p.work?.done&&!p.work.maintenance&&!p.suspended&&!p.incident&&natural(p.work.last,worldMs-600000,worldMs)&&
  t?.localId===doctor.member.localId&&t.binding===journeyBinding(proof.epoch,h,doctor.member)&&t.reason==='work'&&t.phase==='at-work'&&t.worldMs<=q.start&&
  t.destination===site.plotId&&sameXY(t.door,door)&&t.motion.room===site.room&&
  sameXY(t.motion.position,[420,250])&&t.motion.crossedDoors===2;
 const status=worldMs<q.start||worldMs>=q.until?'outside-appointment':
  !facility.open||facility.sealed?'closed':!staffed?'staff-unavailable':!facility.stock?'out-of-stock':'ready';
 return {id:a.id,room:site.room,door,category:'medical',key:a.id,currency:q.currency,stock:Math.min(facility.stock,1),
  price:q.price,kind:'clinic',firmIndex,ticket:q.ticket,open:status==='ready',status};
}

export function familyFrame({map,s,actor,proof,version,clock,accounts,workplaceDoorApproach},authority){
 const {h,members,epoch,lifecycleRevision}=verifyHouseholdProof(proof,actor,version,clock.worldMs,authority);
 const home=residence(map,s,h),today=localDay(clock.worldMs);
 check(Array.isArray(proof.outlets)&&proof.outlets.length<=8,'invalid-outlets');
 const offers=proof.outlets.map(o=>householdOutlet(map,s,h,o,epoch,version,workplaceDoorApproach));
 const records=members.map((r,i)=>{
  const {m}=r,p=s.people[m.actor],a=accounts.get(m.actor),token=m.consent;
  check(p&&p.cid===m.cid&&p.generation===m.generation&&!p.deceased&&p.lifeStatus!=='deceased'&&
    p.incident?.stage!=='dead'&&natural(p.energy,0,100)&&natural(p.health??100,0,100)&&natural(p.bag?.[6]??0),'identity-changed');
  const other=housingAccess(p);
  check(m.actor===h.holder||!p.homeTitle&&(!other||other.until<=s.tick),'conflicting-residence');
  const point=mappedHouseholdHome(map,s,h,r,home),role=memberJob(s,r,p,clock.worldMs);
  check(a&&natural(a.deposit)&&natural(a.paidIncome)&&natural(a.spentToday)&&[0,1].includes(a.frozen),'financial-source-unavailable');
  const protectedFunds=token.protect+(m.actor===h.holder?home.renewalReserve:0);
  const authorized=!a.frozen&&r.c.age>=proof.lifecycle.career.workingAge;
  const food=authorized&&token.allowOwnFood?Math.max(0,token.maxDailyFood-a.spentToday):0;
  const medical=authorized&&token.allowOwnCare===true&&proof.clinic?.patient===m.actor&&
    natural(token.maxDailyCare)&&!a.clinicPaid?token.maxDailyCare:0;
  const wallet={currency:occupationCurrency,available:a.deposit,paidIncome:a.paidIncome,protected:protectedFunds,
   limit:food+medical,limits:{food,medical}};
  const meals=p.bag?.[6]??0,ate=s.householdTrips?.[m.actor]?.mealDay===today||a.purchasedToday;
  const needs={food:Number(!ate&&p.energy<85&&!meals),housing:Number(m.actor===h.holder&&home.renewalReserve>0),
   medical:Number((p.health??100)<100),transport:Number(role.commute),education:Number(role.enrolled&&p.tuitionDay!==today),
   leisure:Number(isWeekendAt(clock.worldMs)&&role.activity!=='rest'&&!role.commute)};
  return {member:m,p,account:a,role,point,meals,claim:{key:'person-'+i,count:1,wallet,needs}};
 });
 const clinic=clinicVisit(map,s,proof,records,clock.worldMs);
 if(clinic)offers.push(clinic);
 const projection=planHouseholdBaskets({claims:records.map(q=>q.claim),offers});
 const me=records.find(q=>q.member.actor===actor);
 const mine=projection.baskets.find(b=>b.key===me.claim.key);
 const order=mine.orders.find(o=>o.category==='food');
 const income=records.reduce((n,r)=>n+r.account.paidIncome,0);
 check(natural(income),'invalid-income');
 return {h,epoch,lifecycleRevision,home,today,me,offers,clinic,careApproved:mine.byNeed.medical.allocated===1,chosen:offers.find(o=>o.key===order?.offer),projection,income,
  roles:records.map(r=>r.role),mine};
}
