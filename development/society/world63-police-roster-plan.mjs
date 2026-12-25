import {markets} from '../../site/city2d-employment.js';
import {towns} from '../../site/city2d-jobs.js';
import {identity} from '../../site/city2d-routine.js';
export const scope='isolated-police-roster-v1';
const day=86400000,shift=8*3600000;
const mod=(n,d)=>((n%d)+d)%d;
// Game-design planning parameters, not empirical policing ratios. Existing
// labor-market counts are analytical capacity, never registered characters.
export function policeCapacityPlan({per100k=200,minimumDistrict=10}={}){
 if(!Number.isSafeInteger(per100k)||per100k<1||per100k>1000||!Number.isSafeInteger(minimumDistrict)||minimumDistrict<0||minimumDistrict>100)throw new TypeError('invalid isolated planning parameters');
 if(!markets.some(r=>r.sector===1))throw new Error('national population model unavailable');
 const cities=towns.map((name,city)=>{
  const districts=markets.filter(r=>r.city===city&&r.sector===1).map(r=>({
   id:r.id,name:r.name,population:r.population,modeledPublicSafetyJobs:r.slots,modeledPublicSafetyWorkers:r.workers,
   target:Math.min(r.slots,r.workers,Math.max(minimumDistrict,Math.ceil(r.population*per100k/100000)))
  }));
  const sum=k=>districts.reduce((n,d)=>n+d[k],0),target=sum('target');
  // Budget room for the existing five fixed roles. Their actual appointments
  // are not assumed, replicated, or assigned to a guessed district.
  const reservedExistingFixed=5;
  return {city,name,districts,population:sum('population'),modeledPublicSafetyJobs:sum('modeledPublicSafetyJobs'),modeledPublicSafetyWorkers:sum('modeledPublicSafetyWorkers'),target,reservedExistingFixed,maximumAdditional:Math.max(0,target-reservedExistingFixed)};
 });
 return {scope,per100k,minimumDistrict,cities,totalPopulation:cities.reduce((n,q)=>n+q.population,0),target:cities.reduce((n,q)=>n+q.target,0),newRosterRecords:0,formal:false};
}
export function policeShiftWindow(group,worldMs){
 if(![0,1,2].includes(group)||!Number.isSafeInteger(worldMs)||worldMs<0)return null;
 const localMs=mod(worldMs+28800000,day),offset=mod(localMs-group*shift,day);
 return {group,status:offset<shift?'scheduled-duty':'scheduled-rest',onDuty:offset<shift,localHour:Math.floor(localMs/3600000),formalPresence:false,dispatchEligible:false};
}
// A roster enrollment can only consume a real pre-existing identity and
// an explicit employment authorization from the provided identity owner.
// No generation of residents or reassignment of a different occupation.
function membership(readIdentity,id,record){
 const p=identity(id),a=readIdentity?.(id);
 if(!p||!id.startsWith('local-')||p.student||p.visitor||p.occasional||!a||a.scope!==scope||a.kind!=='npc'||a.id!==id||
  a.existing!==true||a.city!==p.city||a.city!==record.city||a.districtId!==record.districtId||a.approved!==true||a.assignment!=='police'||
  !Number.isSafeInteger(a.generation)||a.generation<1||!Number.isSafeInteger(a.revision)||a.revision<1||
  a.generation!==record.generation||a.revision!==record.revision)return null;
 return {id,city:a.city,districtId:a.districtId,generation:a.generation,revision:a.revision};
}
export function isolatedPoliceRoster(db,{requestedScope,readIdentity,plan=policeCapacityPlan()}={}){
 if(requestedScope!==scope||plan.scope!==scope||plan.formal!==false||typeof readIdentity!=='function')throw new Error('explicit isolated roster and identity authority required');
 const tables=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all();
 if(tables.some(t=>t.name!=='isolated_police_roster'))throw new Error('not a dedicated isolated database');
 db.exec("CREATE TABLE IF NOT EXISTS isolated_police_roster(id TEXT PRIMARY KEY,city INTEGER NOT NULL,district_id TEXT NOT NULL,generation INTEGER NOT NULL,revision INTEGER NOT NULL,shift_group INTEGER NOT NULL CHECK(shift_group BETWEEN 0 AND 2)); CREATE INDEX IF NOT EXISTS isolated_police_group ON isolated_police_roster(city,district_id,shift_group);");
 const lookup=id=>db.prepare("SELECT id,city,district_id AS districtId,generation,revision,shift_group AS shiftGroup FROM isolated_police_roster WHERE id=?").get(id);
 return {
  enroll(record){
   if(!record||typeof record.id!=='string')return null;
   const verified=membership(readIdentity,record.id,record);
   const city=verified&&plan.cities[verified.city],district=city?.districts.find(d=>d.id===verified.districtId);
   if(!city||!district)return null;
   db.exec('BEGIN IMMEDIATE');
   try{
    if(lookup(verified.id)||db.prepare("SELECT count(*) n FROM isolated_police_roster WHERE city=?").get(city.city).n>=city.maximumAdditional||
     db.prepare("SELECT count(*) n FROM isolated_police_roster WHERE district_id=?").get(district.id).n>=district.target){db.exec('ROLLBACK');return null}
    const counts=[0,0,0];
    for(const r of db.prepare("SELECT shift_group,count(*) n FROM isolated_police_roster WHERE district_id=? GROUP BY shift_group").all(district.id))counts[r.shift_group]=r.n;
    const group=counts.indexOf(Math.min(...counts));
    db.prepare("INSERT INTO isolated_police_roster VALUES(?,?,?,?,?,?)").run(verified.id,verified.city,verified.districtId,verified.generation,verified.revision,group);
    db.exec('COMMIT');return {...verified,shiftGroup:group,formal:false};
   }catch(e){db.exec('ROLLBACK');throw e}
  },
  // Only materialize a bounded subset in the relevant district, not a city
  // or country-wide render. These are shift labels, never position proofs.
  district(districtId,worldMs,{limit=24,offset=0}={}){
   if(typeof districtId!=='string'||!Number.isSafeInteger(limit)||limit<1||limit>48||!Number.isSafeInteger(offset)||offset<0)return [];
   const list=db.prepare("SELECT id,city,district_id AS districtId,generation,revision,shift_group AS shiftGroup FROM isolated_police_roster WHERE district_id=? ORDER BY id LIMIT ? OFFSET ?").all(districtId,limit,offset);
   return list.map(q=>({...q,shift:membership(readIdentity,q.id,q)?policeShiftWindow(q.shiftGroup,worldMs):null,formal:false}));
  },
  // Actual assignment and scene occupancy are not established by this plan.
  // A future approved adapter must bind the same identity, live clock and
  // station/scene receipts to the separate authoritative movement owner.
  get:lookup
 };
}
