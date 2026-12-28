// Local SQLite checkpoints only. Existing v3 saves retain the original
// wallets, positions, skill requirements and backlogged needs. Never open a
// production, preview or unrelated DB as an isolated census checkpoint.
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {endianness} from 'node:os';
import {check} from './national-roster.mjs';
import {planSupply} from './national-supply.mjs';

function hash(...parts){
 const h=createHash('sha256');
 for(const p of parts)h.update(p);
 return h.digest('hex');
}
function digest(row){
 const base=[String(row.day),row.body,row.flags,row.pressure,row.cash];
 return row.extra?hash(...base,row.extra):hash(...base);
}
// Largest district state is processed independently. Position owners are
// stored by rank, so two slots cannot occupy the same post in this format.
// Largest element sizes come first, so every packed view is aligned.
// A signed serving delta is positive for recipients and negative for donors.
export const policy='c38-local-day-v9';
const jointPolicy='c38-local-day-v8';
const rolesPolicy='c38-local-day-v7';
const coverPolicy='c38-local-day-v6';
const receiptPolicy='c38-local-day-v5';
const oldPolicy='c38-local-day-v4';
function columns({population:n,households:h,jobs:r,units:u,policy:kind}){
 const entries=[[Float64Array,u,'funds'],[Uint32Array,r,'holders'],[Uint32Array,u,'revenue'],
  [Uint32Array,u,'payroll']];
 if(kind===policy||kind===jointPolicy)entries.push([Int32Array,h,'joint','receipts']);
 if([policy,jointPolicy,rolesPolicy,coverPolicy].includes(kind))entries.push([Uint32Array,r,'relief']);
 if(kind!==oldPolicy)entries.push([Uint32Array,u,'taxByUnit','receipts'],[Uint16Array,h,'benefits','receipts'],
  [Uint8Array,h,'spent','receipts'],[Uint8Array,h,'packs','receipts'],[Int8Array,h,'shared','receipts']);
 return [...entries,[Uint8Array,u,'loss'],[Uint8Array,n,'experience'],
  [Uint8Array,h,'pantry','self'],[Uint8Array,n,'events','self']];
}
function encode(result){
 const parts=[];
 for(const [Type,n,key,scope='careers'] of columns(result.report)){
  const a=(scope==='self'?result:result[scope])[key];
  check(a instanceof Type&&a.length===n,'census-state-length');
  parts.push(Buffer.from(a.buffer,a.byteOffset,a.byteLength));
 }
 return Buffer.concat(parts);
}
function decode(row,b){
 if(!row)return null;
 check(row.digest===digest(row),'census-checksum');
 const report=JSON.parse(row.body);
 check(report.day===row.day&&report.district===row.district&&row.cash.length===report.households*8&&
  row.flags.length===report.population&&row.pressure.length===report.population,'census-record');
 const out={day:row.day,digest:row.digest,report,flags:row.flags,pressure:row.pressure,
  cash:new Float64Array(row.cash.buffer,row.cash.byteOffset,report.households)};
 if(!row.extra){
  check(!report.policy,'missing-careers');
  return out;
 }
 check([oldPolicy,receiptPolicy,coverPolicy,rolesPolicy,jointPolicy,policy].includes(report.policy)&&report.jobs===b.capacity&&report.units===b.units&&
  report.population===b.flags.length&&report.households===b.families.length-1,'census-careers');
 out.careers={};
 if(report.policy!==oldPolicy)out.receipts={};
 let offset=row.extra.byteOffset;
 for(const [Type,n,key,scope='careers'] of columns(report)){
  const a=new Type(row.extra.buffer,offset,n);
  (scope==='self'?out:out[scope])[key]=a;
  offset+=a.byteLength;
 }
 check(offset===row.extra.byteOffset+row.extra.byteLength,'census-trailing-data');
 return out;
}

export function censusStore(file,layout,markets,industries,{readOnly=false}={}){
 check(endianness()==='LE','unsupported-byte-order');
 const identity=[JSON.stringify(layout),JSON.stringify(markets),JSON.stringify(industries)];
 const recent=[policy,jointPolicy,rolesPolicy];
 const current=recent.map(key=>hash(key,...identity));
 // Older checkpoints keep both their actual rank/role mapping and their
 // original pay grades on every subsequent restart, including partial days.
 const earlier=[...recent.map(key=>hash(key,'keep-pre-v7-roles',...identity)),
  ...[coverPolicy,receiptPolicy,oldPolicy].map(key=>hash(key,...identity))];
 const legacy=hash('c38-local-day-v3',...identity);
 const compatible=[...current,...earlier,legacy];
 let versions=current,dayOnly=false;
 const validPlan=p=>p&&versions.some(v=>p.digest===hash(v,String(p.day),p.body));
 check(typeof readOnly==='boolean','invalid-read-mode');
 const db=new DatabaseSync(file,{readOnly});
 function transaction(fn,write=true){
  db.exec(write?'BEGIN IMMEDIATE':'BEGIN');
  try{const result=fn();db.exec('COMMIT');return result}
  catch(e){db.exec('ROLLBACK');throw e}
 }
 try{
  db.exec('PRAGMA busy_timeout=5000;PRAGMA trusted_schema=OFF');
  transaction(()=>{
   const names=db.prepare("SELECT name,type FROM sqlite_master WHERE type IN ('table','trigger','view')").all();
   check(names.every(r=>r.type==='table'&&['local_census_version','local_census_day','local_census_careers','local_census_supply'].includes(r.name)),
    'isolated-census-database-required');
   if(names.length){
    const found=db.prepare('SELECT version FROM local_census_version WHERE id=1').get()?.version;
    check(compatible.includes(found),'different-census-layout');
    dayOnly=readOnly&&found===legacy&&names.length===2&&names.some(r=>r.name==='local_census_day');
    if(!current.includes(found))versions=earlier;
   }
   if(readOnly){
    check(names.length===4||dayOnly,'readable-census-checkpoint-required');
    return;
   }
   db.exec(`CREATE TABLE IF NOT EXISTS local_census_version(id INTEGER PRIMARY KEY CHECK(id=1),version TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS local_census_day(district TEXT PRIMARY KEY,day INTEGER NOT NULL,
     body TEXT NOT NULL,flags BLOB NOT NULL,pressure BLOB NOT NULL,cash BLOB NOT NULL,digest TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS local_census_careers(district TEXT PRIMARY KEY,extra BLOB NOT NULL);
    CREATE TABLE IF NOT EXISTS local_census_supply(id INTEGER PRIMARY KEY CHECK(id=1),day INTEGER NOT NULL,
     body TEXT NOT NULL,digest TEXT NOT NULL);`);
   db.prepare('INSERT OR IGNORE INTO local_census_version VALUES(1,?)').run(versions[0]);
  },!readOnly);
  const changes=db.prepare('PRAGMA data_version');
  const revision=()=>changes.get().data_version;
  const row=db.prepare(dayOnly?'SELECT *,NULL AS extra FROM local_census_day WHERE district=?':
   'SELECT d.*,c.extra FROM local_census_day d LEFT JOIN local_census_careers c USING(district) WHERE d.district=?');
  const save=!readOnly&&db.prepare(`INSERT INTO local_census_day VALUES(?,?,?,?,?,?,?)
   ON CONFLICT(district) DO UPDATE SET day=excluded.day,body=excluded.body,flags=excluded.flags,
    pressure=excluded.pressure,cash=excluded.cash,digest=excluded.digest
   WHERE local_census_day.day=excluded.day-1 AND local_census_day.digest=?`);
  const update=!readOnly&&db.prepare('INSERT INTO local_census_careers VALUES(?,?) ON CONFLICT(district) DO UPDATE SET extra=excluded.extra');
  const readPlan=dayOnly?{get:()=>undefined}:db.prepare('SELECT * FROM local_census_supply WHERE id=1');
  const savePlan=!readOnly&&db.prepare(`INSERT INTO local_census_supply VALUES(1,?,?,?)
   ON CONFLICT(id) DO UPDATE SET day=excluded.day,body=excluded.body,digest=excluded.digest`);
  function read(d,b){return decode(row.get(d.district),b)}
  function commit(d,old,result,plan){
   check(!readOnly,'read-only-census');
   const {report,flags,pressure}=result;
   const {day,district}=report;
   const body=JSON.stringify(report),cash=Buffer.from(result.cash.buffer,result.cash.byteOffset,result.cash.byteLength);
   const extra=encode(result);
   const checksum=digest({day,body,flags,pressure,cash,extra});
   transaction(()=>{
    const live=readPlan.get();
    check(district===d.district&&report.day===(old?.day??0)+1&&report.supplyDigest===plan.digest&&
     live?.day===day&&live.digest===plan.digest&&validPlan(live),'stale-dispatch');
    const got=save.run(district,day,body,flags,pressure,cash,checksum,old?.digest??'');
    check(got.changes===1,'stale-census-head');
    update.run(district,extra);
   });
  }
  function heads(){
   return new Map(db.prepare('SELECT district,day,digest FROM local_census_day').all().map(r=>[r.district,r]));
  }
  function prepare(day){
   check(!readOnly,'read-only-census');
   return transaction(()=>{
    const ids=heads(),complete=layout.every(d=>ids.get(d.district)?.day===day);
    check(ids.size===layout.filter(d=>ids.has(d.district)).length&&layout.every(d=>[day-1,day].includes(ids.get(d.district)?.day??0)),'out-of-sequence-day');
    const prior=readPlan.get();
    // Do not silently skip corrupt completed districts on a retry. A
    // checkpoint with a current-day receipt must retain its original plan.
    if(prior)check(validPlan(prior)&&[day-1,day].includes(prior.day),'supply-checksum');
    for(const d of layout){
     if(ids.get(d.district)?.day!==day)continue;
     const saved=row.get(d.district);
     check(saved.digest===digest(saved),'census-checksum');
     const r=JSON.parse(saved.body);
     check(r.day===day&&r.district===d.district&&r.population===d.population,'census-scope');
     if(r.policy)check(prior?.day===day&&r.supplyDigest===prior.digest,'missing-supply-plan');
    }
    if(complete)return {complete:true};
    let plan;
    if(prior?.day===day){
     plan={...JSON.parse(prior.body),digest:prior.digest};
    }else{
     const before=[],source={};
     for(const d of layout){
      const record=row.get(d.district);
      if(!record){check(day===1,'missing-prior-head');continue}
      check(record.digest===digest(record),'supply-source-checksum');
      if(record.day===day){
       check(!record.extra,'missing-supply-plan');
       continue;
      }
      const previousDay=JSON.parse(record.body);
      check(previousDay.district===d.district&&previousDay.day===day-1&&previousDay.population===d.population,
       'supply-source-scope');
      if(previousDay.policy)check(prior?.day===day-1&&previousDay.supplyDigest===prior.digest,'missing-supply-plan');
      source[d.district]=record.digest;
      before.push(previousDay);
     }
     // On a partially executed legacy day there is no complete set of
     // yesterday's inventories. Resume without inventing an export.
     const transfers=before.length===layout.length?planSupply(before):[];
     const body=JSON.stringify({source,transfers}),digestId=hash(versions[0],String(day),body);
     savePlan.run(day,body,digestId);

     plan={source,transfers,digest:digestId};
    }
    const accepted=versions===earlier?[...versions,legacy]:versions;
    const migrate=db.prepare('UPDATE local_census_version SET version=? WHERE id=1 AND version IN ('+
     accepted.map(()=>'?').join(',')+')');
    check(migrate.run(versions[0],...accepted).changes===1,'changed-census-version');
    const moves=new Map(layout.map(d=>[d.district,{received:0,sent:0,freightPaid:0,freightEarned:0}]));
    for(const {from,to,meals,price} of plan.transfers){
     moves.get(from).sent+=meals;
     moves.get(to).received+=meals;
     moves.get(from).freightEarned+=price;
     moves.get(to).freightPaid+=price;
    }
    for(const [district,h] of ids)if(h.day!==day)check(plan.source[district]===h.digest,'changed-supply-head');
    return {...plan,moves,ids};
   });
  }
  function reports(day){
   return transaction(()=>{
    const out=[];
    for(const d of layout){
     const state=row.get(d.district);
     if(state?.day!==day)continue;
     check(state.digest===digest(state),'census-checksum');
     const r=JSON.parse(state.body);
     check(r.district===d.district&&r.population===d.population&&r.day===day,'census-scope');
     out.push(r);
    }
    const plan=readPlan.get();
    if(plan?.day!==day){
     check(!out.some(r=>r.policy)||plan?.day===day+1&&validPlan(plan),'missing-supply-plan');
     return {reports:out,transfers:[]};
    }
    check(validPlan(plan)&&
     out.every(r=>!r.policy||r.supplyDigest===plan.digest),'census-dispatch');
    return {reports:out,transfers:JSON.parse(plan.body).transfers};
   },false);
  }
  return {read,commit,prepare,reports,revision,legacyRoles:versions===earlier,close:()=>db.close()};
 }catch(e){db.close();throw e}
}
