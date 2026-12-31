// Daily projection over complete district cohorts. Counts only, never identities,
// official admissions, stock changes, academic records, payments or world time.
import {placeStudents,placeVisits} from './service-placements.js';
import {national} from '../../../site/city2d-grid.js';
import {schools as mapSchools} from '../../../site/city2d-schools.js';
import {address as mapAddress, cities} from '../../../site/city2d-jobs.js';
import {territories} from '../../../site/city2d-territories.js';

const bands = ['age0to5','age6to11','age12to14','age15to17','age18to22','age23to64','age65plus'];
const visitsPerThousand = [15,6,6,6,8,8,22]; // simulation parameters, not diagnoses
// Upper bound on one uncongested model day, accounting for the existing
// fractional carry in each age band. Construction uses the same rates.
export function peakDailyVisits(age){
  return bands.reduce((n,b,i)=>n+Math.ceil(check(age[b],b)*visitsPerThousand[i]/1000),0);
}
const districtInfo = new Map(territories.filter(t => t.tier === 'district').map(t => [t.id,t]));
const stages = [0,1,2];
const sum = (xs, get = x => x) => xs.reduce((n,x) => n + get(x),0);

function check(value, label, max = 25000000) {
  if (!Number.isSafeInteger(value) || value < 0 || value > max) throw RangeError(label);
  return value;
}

// Largest remainders in stable district/stage order. Also used to allocate
// service fairly within a single arrival day without skipping earlier days.
function split(n, weights) {
  const total = sum(weights);
  if (!n) return weights.map(() => 0);
  if (!total) return split(n, weights.map(() => 1));
  const shares = weights.map(w => Math.floor(n * w / total));
  const rest = n - sum(shares);
  if (rest) {
    const order = weights.map((w,i) => ({i, fraction:n*w % total}));
    order.sort((a,b) => b.fraction - a.fraction);
    for (let j=0;j<rest;j++) shares[order[j].i]++;
  }
  return shares;
}

// An isolated one-day capacity exercise. Never accept a verified flag or
// combine a user adjustment with an authoritative venue snapshot.
export function serviceTrial(value) {
  if (!value || typeof value!=='object' || typeof value.id!=='string' || !value.id ||
      value.id.length>96 || Object.keys(value).some(k=>!['id','capacity','stock'].includes(k)))
    throw Error('无效的网点推演设置');
  check(value.capacity,'无效的网点容量');
  const trial={id:value.id,capacity:value.capacity};
  if (Object.hasOwn(value,'stock'))trial.stock=check(value.stock,'无效的门诊物资');
  return trial;
}

function venues(rows, {day, scenario, snapshots, verifiedOnly, capacityPct, schoolPct, schools, address, trial, extensions}) {
  if (!Array.isArray(extensions)||(extensions.length&&scenario!=='expanded'))throw Error('未选择补建情景');
  if (trial!==null) {
    if (scenario==='planned'||verifiedOnly||snapshots.length)throw Error('网点推演和已核验容量不可混用');
    trial=serviceTrial(trial);
  }
  let applied=false;
  if (scenario === 'planned') {
    if (snapshots.length || verifiedOnly) throw Error('planned and mapped capacities are exclusive');
    return rows.flatMap(r => {
      const f = r.facilities;
      // regions.json includes the service hub allowance already. Do not add
      // hospitals, colleges, shared facilities or mapped buildings a second time.
      const seats = r.schoolSeats ?? (check(f.school,'schools') + check(r.sharedSchools,'shared schools')) * 850;
      const visits = r.clinicVisitsDay ?? (check(f.clinic,'clinics') + check(r.sharedClinics,'shared clinics')) * 60;
      const planned = (kind, capacity, pct) => ({
        id:'plan/' + r.district + '/' + kind, city:r.city, district:r.district, serviceHub:r.serviceHub,
        name:districtInfo.get(r.district).name + (kind === 'school' ? '规划学位' : '规划门诊'),
        kind, source:'planned', capacity:Math.floor(check(capacity,kind)*pct/100), used:0
      });
      return [planned('school',seats,schoolPct),planned('medical',visits,capacityPct)];
    });
  }
  if (!national) throw Error('mapped venues require national mode');
  const supplied = new Map();
  for (const s of snapshots) {
    if (s.day !== day || s.verified !== true || typeof s.open !== 'boolean' || supplied.has(s.id) ||
        (s.sealed !== undefined && typeof s.sealed !== 'boolean')) throw Error('invalid or duplicate venue snapshot');
    supplied.set(s.id,s);
  }
  const ids = new Set(), result = [];
  function mapped({id, name, i, j}, city, stage) {
    if (!id || ids.has(id) || !Number.isInteger(i) || !Number.isInteger(j)) throw Error('invalid mapped venue');
    ids.add(id);
    const medical = stage === undefined;
    const row = {id,name,i,j,city,kind:medical ? 'medical' : 'school',used:0};
    if (!medical) row.stage = stage;
    const s = supplied.get(id);
    if (s) {
      // Trusted caller verifies the source. A complete daily venue limit is
      // already net of staffing and hours; medical service also consumes stock.
      const limit = check(s.capacity,'capacity');
      const available = medical ? Math.min(limit,check(s.stock,'stock')) : limit;
      row.source = 'verified';
      row.open = s.open && !s.sealed;
      if (medical) {
        row.stock = s.stock;
        row.visitLimit = limit;
      }
      row.capacity = s.open && !s.sealed ? available : 0;
      supplied.delete(id);
    } else if (trial && trial.id===id) {
      if (medical!==Object.hasOwn(trial,'stock'))throw Error('门诊推演须提供物资，学校只填学位');
      row.source='trial';
      row.open=trial.capacity>0;
      row.capacity=trial.capacity;
      if (medical) {
        row.stock=trial.stock;
        row.visitLimit=trial.capacity;
        row.capacity=Math.min(trial.capacity,trial.stock);
      }
      applied=true;
    } else if (verifiedOnly) {
      row.source = 'unverified';
      row.capacity = 0;
    } else {
      row.source = 'modeled';
      row.capacity = Math.floor((medical ? 60*capacityPct : 850*schoolPct)/100);
    }
    result.push(row);
  }
  const active = new Set(rows.map(r => r.city));
  for (const s of schools) if (active.has(s.city) && stages.includes(s.stage)) mapped(s,s.city,s.stage);
  for (const city of active) mapped(address(city,4),city);
  if (supplied.size) throw Error('snapshot outside mapped venues');
  if (trial&&!applied)throw Error('推演网点未在本次地图范围内');
  // New map sites are estimates. Never grant them the authority of a
  // verified venue or count an extra seat above their building limits.
  if(extensions.length){
    const districts=new Map(rows.map(r=>[r.district,r.city]));
    for(const f of extensions){
      const {id,name,city,district,kind,stage,i,j,source,capacity}=f;
      const medical=kind==='medical';
      if(!active.has(city)||districts.get(district)!==city||ids.has(id)||!/^road-\d+$/.test(id)||
        source!=='initial-service'||f.formal!==false||!Number.isInteger(i)||!Number.isInteger(j)||
        (medical?stage!==undefined:kind!=='school'||!stages.includes(stage)))throw Error('补建网点无效');
      ids.add(id);
      if(verifiedOnly)continue;
      const pct=Math.min(100,medical?capacityPct:schoolPct);
      result.push({id,name,city,district,kind,i,j,source,designCapacity:capacity,used:0,
        ...(medical?{}:{stage}),capacity:Math.floor(check(capacity,'补建容量')*pct/100)});
    }
  }
  return result;
}

// Each batch is [arrival day, counts by age]. Copy only queue spines and
// partially served heads. A saved previous day remains safe to replay.
function serve(queues, capacity, apply) {
  if (!queues.some(q => q.length) || capacity <= 0) return;
  const head = queues.map(() => 0);
  while (capacity > 0) {
    const first = queues.map((q,i) => q[head[i]]);
    const since = Math.min(...first.map(b => b?.[0] ?? Infinity));
    if (!Number.isFinite(since)) break;
    const weights = first.map(b => b?.[0] === since ? sum(b[1]) : 0);
    const take = Math.min(capacity,sum(weights));
    const shares = split(take,weights);
    for (let i=0;i<queues.length;i++) {
      if (!shares[i]) continue;
      const counts = first[i][1];
      const served = split(shares[i],counts);
      if (shares[i] === weights[i]) head[i]++;
      else queues[i][head[i]] = [since,counts.map((n,k) => n-served[k])];
      apply(i,shares[i],served,since);
    }
    capacity -= take;
  }
  for (let i=0;i<queues.length;i++) if (head[i]) queues[i].splice(0,head[i]);
}

function districtRow(d, old, day) {
  const {district, city, population, age} = d;
  if (!Number.isInteger(city) || !districtInfo.has(district) || districtInfo.get(district).parentId !== cities[city]?.id)
    throw Error('district/city mismatch');
  if (d.center!=null && (!Array.isArray(d.center)||d.center.length!==2||!d.center.every(Number.isFinite)))
    throw Error('invalid district centre');
  const center=d.center?.slice()??null;
  const counts = bands.map(b => check(age[b],b));
  if (sum(counts) !== check(population,'population')) throw Error('population imbalance');
  if (old && (city !== old.city || counts.some((n,i) => n !== old.counts[i])))
    throw Error('reset required on change of population');
  const classes = stages.map(stage => {
    const demand = counts[stage+1];
    const prior = old?.stages[stage];
    const enrolled = prior?.enrolled ?? 0;
    return {stage,demand,enrolled,placements:prior?.placements??[],queue:prior ? prior.queue.slice() : demand ? [[day,[demand]]] : []};
  });

  // Only residents not already queued can request care. Fractional incidence
  // carries forward per age and district so small groups are not rounded away.
  const pending = old?.pending.slice() ?? bands.map(() => 0);
  const remainders = old?.remainders.slice() ?? bands.map(() => 0);
  const incoming = counts.map((n,i) => {
    const amount = check(n-pending[i],'eligible population')*visitsPerThousand[i] + remainders[i];
    remainders[i] = amount % 1000;
    return Math.floor(amount/1000);
  });
  const queue = old?.queue.slice() ?? [];
  const medicalDemand = sum(incoming);
  if (medicalDemand) queue.push([day,incoming]);
  for (let i=0;i<bands.length;i++) pending[i] += incoming[i];
  const visits={byAge:bands.map(()=>0),sameDay:0,waitDays:0};
  return {city,district,center,population,counts,visits,stages:classes,queue,pending,remainders,medicalDemand,
    previousWaitingMedical:old?.waitingMedical ?? 0,treated:0,verifiedSchoolCapacity:0,verifiedMedicalCapacity:0};
}

function handlePool(rows, sites, day, planned) {
  const byStage = stages.map(k => sites.filter(f => f.stage === k));
  const plan = sites.find(f => f.kind === 'school');
  const limits = planned ? split(plan.capacity,stages.map(k => rows[0].stages[k].demand)) :
    byStage.map(list => sum(list,f => f.capacity));
  for (const k of stages) {
    if (!planned) {
      placeStudents(rows,byStage[k],k,day,split,serve);
      continue;
    }
    const classes = rows.map(r => r.stages[k]);
    const current = sum(classes,c => c.enrolled);
    // Existing seats persist. On closure, displaced pupils join the tail.
    if (current > limits[k]) {
      const lost = split(current-limits[k],classes.map(c => c.enrolled));
      classes.forEach((c,i) => {
        c.enrolled -= lost[i];
        if (lost[i]) c.queue.push([day,[lost[i]]]);
      });
    }
    serve(classes.map(c => c.queue),limits[k]-current,(i,n) => { classes[i].enrolled += n; });
    const spare = split(limits[k]-sum(classes,c => c.enrolled),classes.map(c => c.demand));
    classes.forEach((c,i) => {
      c.waiting = c.demand-c.enrolled;
      c.capacity = c.enrolled+spare[i];
    });
  }
  if (planned) plan.used = sum(rows[0].stages,c => c.enrolled);
  const clinics = sites.filter(f => f.kind === 'medical');
  const visits = sum(clinics,f => f.capacity);
  const batches=rows.map(()=>[]);
  serve(rows.map(r => r.queue),visits,(i,n,served,since) => {
    const row = rows[i];
    row.treated += n;
    if(!planned)batches[i].push({day:since,count:n});
    if (since === day) row.visits.sameDay += n;
    row.visits.waitDays += (day-since)*n;
    served.forEach((value,k) => { row.pending[k] -= value; row.visits.byAge[k] += value; });
  });
  // District figures add up to the city pool. Attribute used visits first,
  // then share any unused capacity by population.
  const spare = split(visits-sum(rows,r => r.treated),rows.map(r => r.population));
  rows.forEach((r,i) => { r.medicalCapacity = r.treated+spare[i]; });
  if (!planned) placeVisits(rows,clinics,day,split,spare,batches);
  else {
    clinics[0].used=rows[0].treated;
    rows[0].visits.fromQueue=rows[0].treated-rows[0].visits.sameDay;
  }
  for (const r of rows) {
    r.schoolDemand = sum(r.stages,c => c.demand);
    r.schoolCapacity = sum(r.stages,c => c.capacity);
    r.enrolled = sum(r.stages,c => c.enrolled);
    r.waitingSchool = r.schoolDemand-r.enrolled;
    r.oldestSchoolWaitDays = Math.max(...r.stages.map(c => day-(c.queue[0]?.[0] ?? day)));
    r.waitingMedical = sum(r.pending);
    r.oldestWaitDays = day-(r.queue[0]?.[0] ?? day);
  }
}

function aggregate(rows) {
  const result = {};
  for (const key of ['population','schoolDemand','schoolCapacity','verifiedSchoolCapacity','enrolled','waitingSchool',
    'previousWaitingMedical','medicalDemand','medicalCapacity','verifiedMedicalCapacity','treated','waitingMedical'])
    result[key] = sum(rows,r => r[key]);
  for (const key of ['oldestWaitDays','oldestSchoolWaitDays']) result[key] = Math.max(...rows.map(r => r[key]));
  result.stages = stages.map(stage => {
    const s = {stage};
    for (const k of ['demand','capacity','enrolled','waiting']) s[k] = sum(rows,r => r.stages[stage][k]);
    return s;
  });
  return result;
}

/**
 * One consecutive model day for a fixed population. Pass the whole previous
 * result, including compact FIFO state. A same-day retry returns that result.
 * Mapped scenario pools within each city; planned pools within each district.
 * A snapshot is {id,day,verified:true,open,capacity,stock?,sealed?}; stock is
 * required for medical venues. Percentages adjust only nonverified estimates.
 */
export function stepServices({day,districts,scenario='mapped',snapshots=[],verifiedOnly=false,
  capacityPct=100,schoolPct=100,schools=mapSchools,address=mapAddress,trial=null,extensions=[]},previous) {
  check(day,'day',Number.MAX_SAFE_INTEGER);
  check(capacityPct,'capacityPct',500);
  check(schoolPct,'schoolPct',500);
  if (!['mapped','planned','expanded'].includes(scenario) || (previous && previous.scenario !== scenario))
    throw Error('invalid scenario or scenario change without reset');
  if (previous?.day === day) return previous;
  if (previous && previous.day+1 !== day) throw Error('expected next day');
  const input = districts.slice().sort((a,b) => a.city-b.city || (a.district < b.district ? -1 : a.district > b.district ? 1 : 0));
  const old = new Map(previous?.districts.map(r => [r.district,r]));
  if (!input.length || new Set(input.map(d => d.district)).size !== input.length ||
      (previous && (old.size !== input.length || input.some(d => !old.has(d.district)))))
    throw Error('missing or duplicate districts');
  const rows = input.map(d => districtRow(d,old.get(d.district),day));
  const facilities = venues(input,{day,scenario,snapshots,verifiedOnly,capacityPct,schoolPct,schools,address,trial,extensions});
  const cityRows = [], residents = new Map(), locations = new Map();
  for (const r of rows) {
    if (!residents.has(r.city)) {
      residents.set(r.city,[]);
      locations.set(r.city,[]);
    }
    residents.get(r.city).push(r);
  }
  for (const f of facilities) locations.get(f.city).push(f);
  for (const [city,part] of residents) {
    const sites = locations.get(city);
    if (scenario === 'planned') {
      for (const r of part) handlePool([r],sites.filter(f => f.district === r.district),day,true);
    } else handlePool(part,sites,day,false);
    cityRows.push({city,...aggregate(part)});
  }
  return {day,scenario,capacityPct,schoolPct,verifiedOnly,formal:false,totals:aggregate(cityRows),
    cities:cityRows,districts:rows,facilities};
}
