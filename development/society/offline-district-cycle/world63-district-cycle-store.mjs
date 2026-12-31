// Dedicated local SQLite checkpoint. A single head and a one-step receipt
// keep storage bounded; the family register and the road book stay external.
import {createHash} from 'node:crypto';
import {advanceDistrictCycle,districtCycleReport} from './world63-district-cycle.mjs';

function check(ok,why){if(!ok)throw new Error('district checkpoint: '+why)}
function digest(value){
 return createHash('sha256').update(JSON.stringify(value,(_,v)=>{
  check(typeof v!=='number'||Number.isFinite(v),'nonfinite input');
  if(v&&typeof v==='object'&&!Array.isArray(v))
   return Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]]));
  return v;
 })).digest('hex');
}

export function isolatedDistrictCycle(db,initial,cross){
 districtCycleReport(initial);
 const seed=digest(initial);
 function isolated(){
  const names=db.prepare("SELECT name,type FROM main.sqlite_schema WHERE name NOT LIKE 'sqlite_%'").all();
  check(names.every(r=>r.name==='district_cycle'&&r.type==='table'),'dedicated database required');
 }
 isolated();
 db.exec(`CREATE TABLE IF NOT EXISTS main.district_cycle(
  id INTEGER PRIMARY KEY CHECK(id=1),seed TEXT NOT NULL,revision INTEGER NOT NULL,
  receipt TEXT,body TEXT NOT NULL)`);
 db.prepare('INSERT OR IGNORE INTO main.district_cycle VALUES (1,?,0,NULL,?)')
  .run(seed,JSON.stringify(initial));
 function current(){
  isolated();
  const row=db.prepare('SELECT * FROM main.district_cycle WHERE id=1').get();
  check(row?.seed===seed,'scenario changed');
  const state=JSON.parse(row.body);
  districtCycleReport(state);
  return {revision:row.revision,state,receipt:row.receipt};
 }
 function read(){
  const {revision,state}=current();
  return {revision,state};
 }
 current();
 function apply({expectedRevision,nowMs,opening}){
  const receipt=digest({expectedRevision,nowMs,opening});
  db.exec('BEGIN IMMEDIATE');
  try{
   const row=current();
   if(row.revision===expectedRevision+1&&row.receipt===receipt){
    db.exec('ROLLBACK');
    return {replay:true,revision:row.revision,report:districtCycleReport(row.state)};
   }
   check(Number.isSafeInteger(expectedRevision)&&row.revision===expectedRevision,'stale or conflicting input');
   const next=advanceDistrictCycle(row.state,{nowMs,opening},cross);
   const report=districtCycleReport(next);
   check(db.prepare('UPDATE main.district_cycle SET body=?,revision=revision+1,receipt=? WHERE id=1 AND revision=?')
    .run(JSON.stringify(next),receipt,expectedRevision).changes===1,'write conflict');
   db.exec('COMMIT');
   return {replay:false,revision:expectedRevision+1,report};
  }catch(err){db.exec('ROLLBACK');throw err}
 }
 return {read,apply};
}
