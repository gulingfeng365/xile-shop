// node tools/national-expanded-check.mjs [report.json] [index directory]
// No test site can accept a person or change the real game clock.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {developmentOutput} from './national-output.mjs';
process.env.CITY_NATIONAL='1';
const {default:snapshot}=await import('./national-snapshot.mjs');
const {servicePack}=await import('./national-service-pack.mjs');
const {finishServices}=await import('../development/society/national-life/service-cycle.js');
const {startNation,advanceNation,reportFor}=await import('../development/society/national-life/city2d-national-life.js');
const {stepServices}=await import('../development/society/national-life/city2d-national-services.js');
const dir=process.argv[3]??'development/society/national-life/index';
const data={...snapshot,serviceStock:servicePack(snapshot,dir)};
const sum=(a,get=x=>x)=>a.reduce((n,x)=>n+get(x),0);
const zero=startNation(data);
const first=advanceNation(zero);
const all=finishServices(first);
assert.equal(finishServices(all),all);
assert.equal(finishServices(all,13),all);
assert.equal(all.day,1);
assert.deepEqual(all.expanded.totals,first.mapped.totals);
assert.ok(first.serviceBuild.builtOn.every(x=>x===null));
for(const city of [-1,.1,63,'0'])assert.throws(()=>finishServices(first,city));
const partial=finishServices(first,0),a=advanceNation(partial),b=advanceNation(first);
assert.deepEqual(a.mapped,b.mapped);
assert.deepEqual(a.planned,b.planned);
assert.equal(a.expanded.cities[0].waitingSchool,0);
assert.equal(a.expanded.cities[0].previousWaitingMedical,first.mapped.cities[0].waitingMedical);
assert.deepEqual(a.expanded.cities.slice(1),b.mapped.cities.slice(1));
assert.ok(a.expanded.facilities.every(f=>f.source!=='initial-service'||f.city===0));
assert.equal(finishServices(a).serviceBuild.builtOn[0],1);
assert.deepEqual(finishServices(a).serviceBuild.builtOn.slice(1),Array(62).fill(2));
assert.deepEqual(reportFor(a,0,'expanded').services,a.expanded.cities[0]);
assert.deepEqual(advanceNation(JSON.parse(JSON.stringify(partial))).expanded,a.expanded);
const params={day:1,scenario:'expanded',districts:first.districts,extensions:partial.serviceBuild.cities[0]};
const f=params.extensions[0];
for(const item of [{...f,city:1},{...f,source:'verified'},f])
 assert.throws(()=>stepServices({...params,extensions:[f,item]}));
assert.throws(()=>stepServices({...params,scenario:'mapped'}));
assert.throws(()=>stepServices({...params,scenario:'planned'}));
const verified=advanceNation(all,{},{verifiedOnly:true});
assert.equal(verified.expanded.totals.medicalCapacity+verified.expanded.totals.schoolCapacity,0);
assert.equal(verified.expanded.facilities.length,630);
const initial=advanceNation(finishServices(zero));
assert.equal(initial.expanded.totals.waitingSchool+initial.expanded.totals.waitingMedical,0);
const stopped=advanceNation(initial,{schoolPct:0,clinicPct:0});
assert.equal(stopped.expanded.totals.treated+stopped.expanded.totals.enrolled,0);
const reopened=advanceNation(stopped,{schoolPct:300,clinicPct:300});
for(const f of reopened.expanded.facilities)if(f.source==='initial-service')assert.equal(f.capacity,f.designCapacity);
const hospital=first.mapped.facilities.find(f=>f.kind==='medical');
const trial=advanceNation(all,{},{trial:{id:hospital.id,capacity:80,stock:3}});
for(const s of [trial.mapped,trial.expanded]){
 const exercised=s.facilities.find(f=>f.id===hospital.id);
 assert.ok(exercised.used<=3&&exercised.stockRemaining===3-exercised.used);
}
const report={serviceSha:data.serviceStock.sha256,formal:false,writes:0,...data.serviceStock.totals,
  population:25000000,builtOn:1,firstDayWithoutBacklog:null,days:[]};
let state=all,totalDemand=first.mapped.totals.medicalDemand,totalTreated=first.mapped.totals.treated;
function sample(){
 const {schoolDemand,enrolled,waitingSchool,medicalDemand,treated,waitingMedical,oldestWaitDays}=state.expanded.totals;
 const fromQueue=sum(state.expanded.districts,r=>r.visits.fromQueue);
 report.days.push({day:state.day,schoolDemand,enrolled,waitingSchool,medicalDemand,treated,fromQueue,waitingMedical,
  oldestWaitDays,mapOnlyWaitingMedical:state.mapped.totals.waitingMedical,mapOnlyWaitingSchool:state.mapped.totals.waitingSchool});
}
sample();
for(let day=2;day<=365;day++){
 const prior=state;
 state=advanceNation(state);
 const {totals:t,districts,facilities}=state.expanded;
 assert.equal(t.schoolDemand,3434040);
 assert.equal(t.waitingSchool,0);
 assert.equal(t.medicalCapacity,63*60+report.clinicVisits);
 assert.equal(t.schoolCapacity,567*850+report.schoolSeats);
 assert.equal(t.verifiedMedicalCapacity+t.verifiedSchoolCapacity,0);
 assert.equal(t.previousWaitingMedical,prior.expanded.totals.waitingMedical);
 totalDemand+=t.medicalDemand;totalTreated+=t.treated;
 assert.equal(totalDemand-totalTreated,t.waitingMedical);
 if(t.waitingMedical===0)report.firstDayWithoutBacklog??=day;
 if(report.firstDayWithoutBacklog!==null)assert.equal(t.waitingMedical,0);
 const sites=new Map(facilities.map(f=>[f.id,f])),counts=new Map(),waits=new Map();
 assert.equal(sites.size,report.schools+report.clinics+630);
 for(const r of districts){
   const v=r.visits;
   assert.equal(sum(v.byAge),r.treated);
   assert.equal(sum(v.placements,p=>p.treated),r.treated);
   assert.equal(sum(v.placements,p=>p.fromQueue),v.fromQueue);
   assert.equal(sum(r.pending),r.waitingMedical);
   assert.equal(r.previousWaitingMedical+r.medicalDemand,r.treated+r.waitingMedical);
   for(const p of v.placements){
     const s=sites.get(p.id);
     assert.equal(s.kind,'medical');
     assert.equal(s.city,r.city);
     assert.ok(Number.isFinite(p.distanceKm)&&p.distanceKm>=0);
     assert.equal(p.treated,p.sameDay+p.fromQueue);
     counts.set(p.id,(counts.get(p.id)??0)+p.treated);
     waits.set(p.id,(waits.get(p.id)??0)+p.waitDays);
   }
   for(const g of r.stages){
     assert.equal(g.demand,sum(g.placements,p=>p.students));
     assert.equal(g.queue.length,0);
     if(day>2)assert.equal(g.retained,g.enrolled);
     for(const p of g.placements){
       const s=sites.get(p.id);
       assert.equal(s.city,r.city);
       assert.equal(s.stage,g.stage);
       assert.ok(Number.isFinite(p.distanceKm));
       counts.set(p.id,(counts.get(p.id)??0)+p.students);
     }
   }
 }
 for(const f of facilities){
   assert.equal(f.used,counts.get(f.id)??0);
   assert.ok(f.used>=0&&f.used<=f.capacity);
   if(f.kind==='medical')assert.equal(f.waitDays,waits.get(f.id)??0);
 }
 for(const c of state.expanded.cities){
   const fromQueue=sum(facilities.filter(f=>f.kind==='medical'&&f.city===c.city),f=>f.fromQueue);
   assert.equal(fromQueue,Math.min(c.previousWaitingMedical,c.treated));
 }
 if([2,3,7,11,12,30,90,180,365].includes(day)||day===report.firstDayWithoutBacklog)sample();
}
assert.equal(report.firstDayWithoutBacklog,12);
assert.equal(totalDemand,totalTreated);
Object.assign(report,{totalDemand,totalTreated});
if(process.argv[2])writeFileSync(developmentOutput(process.argv[2]),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({...report,days:[report.days[0],report.days.at(-1)]}));
