// Read-only clinic / hospital portion of a district planning round.
// The health owner supplies planHealthUnit + healthPolicies, including the
// shared occupation keys and current qualification minima. No wage table,
// medical result, diagnosis, or synthetic patient is created here.
const natural=n=>Number.isSafeInteger(n)&&n>=0;
export function medicalCapacitySpec({unit:u,area,health,map,workplaces,vacancies}){
 const space=workplaces.workplaceSpace(map,u.plotId,1),clinic=u.kind==='clinic';
 if(space?.scope!=='world63-workplace-v1'||space.sector!==4||space.city!==area.city||
    (clinic?space.type!=='development'||space.name!=='社区诊所':u.kind!=='hospital'||space.type!=='district')||
    !natural(u.demand)||u.demand>area.clinicDemand||!natural(u.visitCapacity)||
    !['forms','nursingKits','labPacks','stock'].every(k=>natural(u.supplies?.[k])))return null;
 const visitor=space.stations.find(s=>s.key==='waiting'&&s.kind==='visitor');
 if(!visitor)return null;
 const plan=health.planHealthUnit({kind:u.kind,population:area.population,clinicDemand:u.demand,
  capacity:Math.min(u.visitCapacity,clinic?area.clinicVisitsDay:u.visitCapacity),workplaces:u.posts.length,
  districtVacancies:vacancies,shiftBudget:u.shiftBudget,authorizedRoleKeys:u.posts.map(p=>p.roleKey),
  roleDemand:u.roleDemand});
 if(!plan)return null;
 const policies=health.healthPolicies();
 const posts=plan.posts.filter(p=>p.approved);
 // The existing billable visit needs all eleven team duties, the waiting
 // station and its four consumables. A one-position community reception
 // can forecast a waiting desk but cannot replace that service or charge.
 const required=policies.map(p=>p.key),visitors=['waiting','child','companion','dental-wait'];
 return {posts,required,visitor,space,demand:u.demand,policyCeiling:plan.volumeCeiling,
  visitPoints:clinic?[visitor]:visitors.map(k=>space.stations.find(s=>s.key===k&&s.kind==='visitor')),
  estimate(filled,available){
   const complete=!clinic&&available&&required.every(k=>filled.has(k));
   const {forms,nursingKits,labPacks,stock}=u.supplies;
   const plannedVisits=complete?Math.min(plan.volumeCeiling,forms,nursingKits,labPacks,stock,
    ...policies.map(p=>p.volume)):0;
   return {plannedVisits,simultaneousPatients:Math.min(1,plannedVisits),
    plannedReception:available&&filled.has('extra:medical-receptionist')?Math.min(u.supplies.forms,plan.volumeCeiling):0,
    uncovered:u.demand-plannedVisits};
  }};
}
