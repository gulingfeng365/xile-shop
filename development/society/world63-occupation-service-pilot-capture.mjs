// Operator capture, LOCAL SQLite only. Does not accept a path, remote DB or
// credential. Generates immutable initial row statements and hashes for review;
// replay on a second disposable SQLite must match every table before export.
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {prepareServicePilot,bootstrapApprovedOccupationServicePilot,approvedServicePilotBootstrap} from './world63-occupation-service-pilot-bootstrap.mjs';
const schemas=kind=>['world63-occupation-pilot-identity-d1.sql','world63-occupation-economy-pilot.sql','world63-occupation-duty-d1.sql','world63-occupation-pilot-scene.sql','world63-occupation-'+kind+'-pilot.sql'];
const markerSql='CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL CHECK(mode=\'isolated-nonplayer-v1\'))';
const sha=x=>createHash('sha256').update(x).digest('hex');
const order=(a,b)=>a<b?-1:a>b?1:0;
const stableRows=rows=>rows.map(r=>JSON.stringify(r)).sort(order).join('\n');
const own=(o,k)=>Object.hasOwn(o,k);
const dbAdapter=s=>{
 const build=(sql,args=[])=>{
  const p=/\?\d+/.test(sql)?[Object.fromEntries(args.map((v,i)=>[String(i+1),v]))]:args;
  const run=()=>({success:true,meta:{changes:s.prepare(sql).run(...p).changes}}),all=()=>({success:true,results:s.prepare(sql).all(...p)});
  return {bind:(...v)=>build(sql,v),first:async()=>s.prepare(sql).get(...p)??null,run:async()=>run(),all:async()=>all(),apply:()=>/^\s*(SELECT|WITH)\b/i.test(sql)||/\bRETURNING\b/i.test(sql)?all():run()};
 };
 return {prepare:q=>build(q),batch:async qs=>{s.exec('BEGIN IMMEDIATE');try{const r=qs.map(q=>q.apply());s.exec('COMMIT');return r}catch(e){s.exec('ROLLBACK');throw e}}};
};
function open(files){
 const s=new DatabaseSync(':memory:');s.exec('PRAGMA foreign_keys=ON;'+markerSql+';');for(const {text} of files)s.exec(text);return s;
}
function stats(s){
 const tables=s.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all();
 return Object.fromEntries(tables.map(t=>{const rows=s.prepare('SELECT * FROM '+t.name).all();return [t.name,{rows:rows.length,sha256:sha(stableRows(rows))}]}));
}
const sqlIdentifier=s=>{if(!/^[A-Za-z_][A-Za-z0-9_]*$/.test(s))throw Error('unsafe capture identifier');return s};
function inserts(table,rows){return rows.map(row=>({sql:'INSERT INTO '+sqlIdentifier(table)+'('+Object.keys(row).map(sqlIdentifier).join(',')+') VALUES('+Object.keys(row).map(()=>'?').join(',')+')',values:Object.values(row)}))}
export async function captureOccupationServiceInitial(kind){
 const m=prepareServicePilot(kind);if(!m.ok)throw Error(m.reason);
 const files=schemas(kind).map(name=>({name,text:readFileSync(new URL('./'+name,import.meta.url),'utf8')}));
 const initial=open(files),replay=open(files);
 try{
  initial.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').run(m.pilotId,m.epoch,m.scope.mode);
  // Explicit synthetic capture approval only on disposable memory DB. This
  // does NOT authorize using these statements on any bound remote database.
  const approved=await bootstrapApprovedOccupationServicePilot(dbAdapter(initial),kind,{approved:true,kind,proofId:'offline-operator-capture',...m.scope,selection:m.selection},approvedServicePilotBootstrap);
  if(!approved.ok)throw Error(approved.reason);
  const before=stats(initial),steps=[];
  const copy=table=>steps.push(...inserts(table,initial.prepare('SELECT * FROM '+table).all()));
  for(const t of ['pop_pilot_meta','pop_pilot_identity_proofs','pop_pilot_identity_records','pop_pilot_identity_receipts','pop_pilot_economy_head'])copy(t);
  // Replay the pre-service seed head. Domain seed triggers perform the same
  // one revision increment, producing the captured final initial head.
  steps.push(...inserts('pop_pilot_duty_head',[{epoch_id:m.epoch,scope:'private-pop-duty-d1-v1',world_version:1,scene_rev:1,world_ms:m.initialClock,motion_ms:0}]));
  if(kind==='clinic'){copy('pop_pilot_clinic_unit');copy('pop_pilot_clinic_patient')}else copy('pop_pilot_cleaning_job');
  for(const q of steps)replay.prepare(q.sql).run(...q.values);
  const after=stats(replay);
  if(JSON.stringify(before)!==JSON.stringify(after))throw Error('initial replay mismatch');
  for(const table of ['pop_pilot_economy_receipts','pop_pilot_duty_binding','pop_pilot_duty_receipt','pop_pilot_scene_state','pop_pilot_scene_receipts',kind==='clinic'?'pop_pilot_clinic_actions':'pop_pilot_cleaning_actions'])if(before[table]?.rows!==0)throw Error('nonzero initial receipt');
  const e=JSON.parse(replay.prepare('SELECT body FROM pop_pilot_economy_head').get().body);
  if(e.assignments?.length!==0||e.shifts?.length!==0)throw Error('pre-seeded appointment or wage');
  return {schema:1,kind,formal:false,scope:m.scope,selection:m.selection,initialClock:m.initialClock,initialClockLocal:'07:30 UTC+08',mode:'offline-verified-operator-capture-no-remote-authorization',
   schemaOrder:[{name:'shared-meta',sha256:sha(markerSql+';')},...files.map(f=>({name:'development/society/'+f.name,sha256:sha(f.text)}))],
   markerSql,initialStatements:steps,initialTables:after,aggregateSha256:sha(JSON.stringify(after)),initialHead:replay.prepare('SELECT * FROM pop_pilot_duty_head').get(),
   bindingConfiguration:{active:'WORLD63_POP_SERVICE_ACTIVE',id:'WORLD63_POP_SERVICE_ID',epoch:'WORLD63_POP_SERVICE_EPOCH',uid:'WORLD63_POP_SERVICE_UID',database:'POP_SERVICE_PILOT_DB',strictlyDifferentFrom:['XILE_DB','POP_PILOT_DB'],route:'/api/world/world63/pop-service-pilot'},
   seededEmployment:0,seededAttendance:0,seededService:0,formalDatabaseTouched:false};
 }finally{initial.close();replay.close()}
}
if(process.argv[1]&&process.argv[1].endsWith('world63-occupation-service-pilot-capture.mjs')){
 const kind=process.argv[2];
 process.stdout.write(JSON.stringify(await captureOccupationServiceInitial(kind),null,2)+'\n');
}
