// Deterministic operator-only preparation of a private manufacturing seed.
// No remote access. Assemble and validate on fresh disposable SQLite first.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {initializeManufacturing} from './world63-pop-manufacturing-bootstrap.mjs';
import {scope,seedAuthority,operator,inspector,employerId,site} from './world63-pop-manufacturing-pilot.mjs';
const sha=s=>createHash('sha256').update(JSON.stringify(s)).digest('hex');
const base=['world63-occupation-pilot-identity-d1.sql','world63-occupation-economy-pilot.sql','world63-occupation-duty-d1.sql','world63-occupation-pilot-scene.sql','world63-pop-manufacturing-schema.sql'];
const schemaMeta='CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL)';
const tableOrder=['pop_pilot_meta','pop_pilot_identity_proofs','pop_pilot_identity_records','pop_pilot_identity_receipts','pop_pilot_economy_head','pop_pilot_duty_head','pop_pilot_mfg_unit'];
const guarded='pop_pilot_mfg_bootstrap_guard';
export function splitSql(s){
 const p=spawnSync('python3',['-c','import sys,sqlite3,json\ns=sys.stdin.read();start=0;r=[]\nfor i,c in enumerate(s):\n if c==";" and sqlite3.complete_statement(s[start:i+1]):\n  r.append(s[start:i+1].strip());start=i+1\nprint(json.dumps(r))'],{input:s,encoding:'utf8'});if(p.status!==0)throw Error('SQL statement splitting failed');return JSON.parse(p.stdout)
}
function localD1(s){
 const stmt=(q,p=[])=>{const z=s.prepare(q),a=/\?\d+/.test(q)?[Object.fromEntries(p.map((v,i)=>[String(i+1),v]))]:p,
 run=()=>({success:true,meta:{changes:Number(z.run(...a).changes)}}),all=()=>({success:true,results:z.all(...a)});
 return {bind:(...v)=>stmt(q,v),run,all,first:()=>z.get(...a)??null,apply:()=>z.columns().length?all():run()}};
 return {prepare:q=>stmt(q),batch:async b=>{s.exec('BEGIN IMMEDIATE');try{const r=b.map(x=>x.apply());s.exec('COMMIT');return r}catch(e){s.exec('ROLLBACK');throw e}}};
}
const jsonRows=r=>JSON.parse(JSON.stringify(r));
const sortRows=rows=>jsonRows(rows).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
export async function prepareManufacturingSeed(){
 const s=new DatabaseSync(':memory:');s.exec('PRAGMA foreign_keys=ON');
 try{
  const schema=[schemaMeta,...base.flatMap(n=>splitSql(readFileSync(new URL('./'+n,import.meta.url),'utf8')))];
  for(const q of schema)s.exec(q);
  s.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').run(scope.pilotId,scope.epoch,scope.mode);
  const seed=await initializeManufacturing(localD1(s),seedAuthority);if(!seed.ok)throw Error('unable to generate exact production-free seed: '+JSON.stringify(seed));
  const names=s.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map(r=>r.name);
  const rows=Object.fromEntries(names.map(n=>[n,sortRows(s.prepare('SELECT * FROM '+n).all())]));
  const registered=rows.pop_pilot_identity_records;
  if(registered.length!==2||new Set(registered.map(r=>r.cid)).size!==2||registered.some(r=>r.formal!==0||r.generation!==1)||!registered.every(r=>[operator,inspector].includes(r.local_id)))throw Error('seed identity mismatch');
  const economy=JSON.parse(rows.pop_pilot_economy_head[0].body),unit=rows.pop_pilot_mfg_unit[0],duty=rows.pop_pilot_duty_head[0];
  if(economy.assignments.length||economy.shifts.length||economy.members.length!==2||economy.wallets.some(w=>w.balance!==0)||economy.employers.length!==1||economy.employers[0].id!==employerId||economy.employers[0].balance!==60||unit.factory_cash!==64||unit.supplier_stock!==2||unit.buyer_cash!==32||unit.order_remaining!==1||unit.rev||unit.flour||unit.cost||unit.revenue||rows.pop_pilot_duty_receipt.length||rows.pop_pilot_scene_receipts.length||rows.pop_pilot_mfg_receipt.length||duty.world_version!==1)throw Error('bootstrap must not invent employment, duty, work or finance');
  const guardSchemas=[
   'CREATE TABLE '+guarded+'(id INTEGER PRIMARY KEY CHECK(id IN (1,2)))',
   "CREATE TRIGGER pop_mfg_bootstrap_start BEFORE INSERT ON "+guarded+" WHEN NEW.id=1 BEGIN SELECT CASE WHEN EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view') AND lower(name) NOT LIKE 'sqlite_%' AND lower(name) NOT IN ('"+guarded+"','_cf_kv','_cf_metadata')) THEN RAISE(ABORT,'manufacturing D1 must be freshly isolated and empty') END; END;",
   // Final counts inside the same atomic batch. Expected-value rows are checked
   // after commit as an independent native read; no ordinary remote D1 direct SQL.
   'CREATE TRIGGER pop_mfg_bootstrap_end BEFORE INSERT ON '+guarded+' WHEN NEW.id=2 BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM '+guarded+' WHERE id=1) OR '+names.map(n=>'(SELECT count(*) FROM '+n+')!='+rows[n].length).join(' OR ')+" THEN RAISE(ABORT,'manufacturing incomplete bootstrap') END; END;"
  ];
  const statements=[...guardSchemas.slice(0,2).map(sql=>({sql,args:[]})),{sql:'INSERT INTO '+guarded+' VALUES(1)',args:[]},...schema.map(sql=>({sql,args:[]}))];
  for(const n of tableOrder)for(const r of rows[n])statements.push({sql:'INSERT INTO '+n+'('+Object.keys(r).join(',')+') VALUES('+Object.keys(r).map(()=>'?').join(',')+')',args:Object.values(r)});
  statements.push({sql:guardSchemas[2],args:[]},{sql:'INSERT INTO '+guarded+' VALUES(2)',args:[]});
  const checks=Object.fromEntries(names.map(n=>[n,{rows:rows[n].length,sha256:sha(rows[n])}]));
  checks[guarded]={rows:2,sha256:sha([{id:1},{id:2}])};
  return {schema:'world63-pop-manufacturing-initial-v1',...scope,formal:false,site,approvedActorCount:2,initialAssignments:0,initialWorkReceipts:0,initialWages:0,statements,checks,sha256:sha(statements),checksSha256:sha(checks)};
 }finally{s.close()}
}
export async function verifyManufacturingSeed(db,capture){
 if(capture.formal!==false||capture.pilotId!==scope.pilotId||capture.epoch!==scope.epoch||capture.sha256!==sha(capture.statements)||capture.checksSha256!==sha(capture.checks))return {ok:false,reason:'invalid-capture'};
 // Do not read arbitrary or existing production bodies.
 const q=await db.prepare("SELECT name FROM sqlite_master WHERE type IN ('table','view') AND lower(name) NOT LIKE 'sqlite_%' AND lower(name) NOT IN ('_cf_kv','_cf_metadata')").all();
 const names=q.results.map(r=>r.name),allowedViews=['pop_pilot_identity_attested','pop_pilot_identity_employable'];
 if(names.some(n=>!Object.hasOwn(capture.checks,n)&&!allowedViews.includes(n))||[...Object.keys(capture.checks),...allowedViews].some(n=>!names.includes(n)))return {ok:false,reason:'wrong-db-schema'};
 const observed={};
 for(const [n,expected] of Object.entries(capture.checks)){
  // Bound query size. Initial fixture has <=2 rows per table.
  const result=await db.prepare('SELECT * FROM '+n+' LIMIT '+(expected.rows+1)).all(),rows=sortRows(result.results);
  observed[n]={rows:rows.length,sha256:sha(rows)};
  if(observed[n].rows!==expected.rows||observed[n].sha256!==expected.sha256)return {ok:false,reason:'initial-state-mismatch:'+n};
 }
 return {ok:true,formal:false,seedHash:capture.sha256,checksSha256:sha(observed),checkedTables:Object.keys(observed).length};
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){
 const c=await prepareManufacturingSeed();if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(c));
 console.log(JSON.stringify({scope,statements:c.statements.length,seedHash:c.sha256,checksSha256:c.checksSha256,checkedTables:Object.keys(c.checks).length}));
}
