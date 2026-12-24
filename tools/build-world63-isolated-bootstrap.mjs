// Offline-only initializer for two NEW dedicated QA databases. No network,
// production reads, account passwords, or login codes are used/generated.
// This script exports SQL for separately approved D1 initialization; never
// supply an existing public database, and never import either bundle there.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {initializePausedNationalWorld} from '../development/society/fresh-national-world.mjs';
import {readState,writeState} from '../development/society/storage.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {readMunicipalRoadGround} from '../development/society/world63-municipal-road-ground.mjs';
import {declaredIsolatedRoster} from '../development/society/world63-exclusive-isolated-owner.mjs';
import {call as enrollBirth} from './enroll348.mjs';
import {createHash} from 'node:crypto';

const repoPath=p=>new URL('../'+p,import.meta.url);
const migrationFiles=['database/schema.sql','database/migrations/youdan-bank.sql','database/migrations/city2d-society.sql',
 'database/migrations/account-tools.sql','development/society/world63-bus-motion.sql',
 'development/society/world63-exclusive-isolated-motion.sql','development/society/world63-isolated-login.sql'];
const registryFile='development/society/world63-isolated-scene-registry.sql';
const natural=n=>Number.isSafeInteger(n)&&n>=0;
// Explicit isolated identities; do not accept a formal UID or a password.
const privateId=s=>typeof s==='string'&&/^qa-isolated-[a-z0-9-]{4,80}$/.test(s);
const fail=reason=>{throw Error(reason)};
const sha=s=>createHash('sha256').update(s).digest('hex');
const quote=s=>'\"'+s.replaceAll('\"','\"\"')+'\"';
const sqlValue=x=>x===null?'NULL':typeof x==='number'&&Number.isFinite(x)?String(x):
 typeof x==='string'?"'"+x.replaceAll("'","''")+"'":fail('unsupported database value');

export function fixtureDB(db){
 return {prepare(sql){
  const stmt=db.prepare(sql);
  function bind(...args){return {first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)}),run:()=>stmt.run(...args)}}
  return {...bind(),bind}
 },batch(items){
  db.exec('BEGIN IMMEDIATE');
  try{const results=items.map(s=>s.run());db.exec('COMMIT');return results}catch(e){db.exec('ROLLBACK');throw e}
 }}
}
const cleanPreflight=`SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table'
 AND name NOT LIKE 'sqlite_%' AND name NOT IN ('_cf_KV','d1_migrations'))
 THEN 1 ELSE json('REFUSE: destination is not a new dedicated database') END AS empty_database;`;
function exportSQL(db,scope){
 // Data copied ONLY from newly generated in-memory DB. Restore seed rows
 // before installing triggers, otherwise replaying derived receipts would
 // re-run historical side effects. FK/unique validation still applies.
 const objects=db.prepare("SELECT type,name,tbl_name,sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY rowid").all();
 const tables=objects.filter(o=>o.type==='table'),rest=objects.filter(o=>o.type!=='table');
 let lines=['-- Dedicated '+scope+' database only; no formal data.',cleanPreflight];
 lines.push("CREATE TABLE isolated_bootstrap_marker(singleton INTEGER PRIMARY KEY CHECK(singleton=1), scope TEXT NOT NULL) STRICT;",
  "INSERT INTO isolated_bootstrap_marker VALUES(1,"+sqlValue(scope)+");");
 for(const t of tables)lines.push(t.sql+';');
 for(const t of tables){
  const cols=db.prepare('PRAGMA table_info('+quote(t.name)+')').all().map(c=>c.name);
  const prefix='INSERT INTO '+quote(t.name)+'('+cols.map(quote).join(',')+') VALUES ';
  const rows=db.prepare('SELECT * FROM '+quote(t.name)).all();
  for(const r of rows)lines.push(prefix+'('+cols.map(c=>sqlValue(r[c])).join(',')+');')
 }
 for(const obj of rest)lines.push(obj.sql+';');
 return lines.join('\n')+'\n'
}
function verify(db,registry,config){
 const {uid,cid,domain}=config;
 if(db.prepare('SELECT count(*) n FROM users').get().n!==1||
    db.prepare("SELECT count(*) n FROM society_entities WHERE kind='people'").get().n!==1||
    db.prepare('SELECT count(*) n FROM sessions').get().n!==0||
    db.prepare('SELECT count(*) n FROM isolated_login_grants').get().n!==0||
    db.prepare('SELECT count(*) n FROM shop_admins').get().n!==0||
    db.prepare('SELECT count(*) n FROM world63_bus_motion').get().n!==0||
    db.prepare('SELECT count(*) n FROM world63_confirmed_bus_rides').get().n!==0)return fail('not an empty single-role admission');
 const marker=db.prepare('SELECT domain,uid,cid,generation FROM isolated_motion_identity').get();
 if(marker?.domain!==domain||marker.uid!==uid||marker.cid!==cid||marker.generation!==1)return fail('bad isolated marker');
 const head=db.prepare('SELECT version,json_extract(body,\'$.format\') format FROM society_world').get();
 const origin=db.prepare('SELECT uid,cid,world_epoch,registration,x,y,revision FROM world63_birth_motion_origin').get();
 const actor=db.prepare("SELECT body,revision FROM society_entities WHERE kind='people' AND entity_id=?").get(uid);
 const body=JSON.parse(actor.body);
 if(head.format!==2||!origin||origin.uid!==uid||origin.cid!==cid||origin.revision!==actor.revision||
    body.cid!==cid||body.generation!==1||body.health!==100||body.vitals?.natural!==30||
    body.birthHome?.x!==origin.x||body.birthHome?.y!==origin.y||body.birthHome?.registration!==origin.registration||
    body.birthInvite)return fail('invalid existing birth proof');
 const n=db.prepare("SELECT count(*) n FROM society_entities WHERE kind='firms'").get().n;
 if(n!==756)return fail('invalid national firms');
 if(db.prepare('PRAGMA foreign_key_check').all().length||registry.prepare('PRAGMA foreign_key_check').all().length)return fail('broken references');
 const m=registry.prepare('SELECT domain,roster FROM isolated_scene_manifest').get(),r=JSON.parse(m.roster);
 if(m.domain!==domain||r.filter(x=>x.kind==='vehicle').length!==5||r.filter(x=>x.kind==='seat').length!==180||
  r.filter(x=>x.kind==='person').length!==1||registry.prepare('SELECT frame FROM isolated_scene_head').get().frame!==null)
   return fail('invalid exclusive roster');
 return {worldVersion:head.version,worldEpoch:origin.world_epoch,x:origin.x,y:origin.y,vehicles:5,seats:180,people:1,
   firms:n,npcs:db.prepare("SELECT count(*) n FROM society_entities WHERE kind='npcs'").get().n}
}
export async function buildIsolatedBootstrap(config){
 if(!privateId(config?.domain)||!privateId(config.uid)||!privateId(config.cid)||
   new Set([config.domain,config.uid,config.cid]).size!==3||!natural(config.worldMs)||!natural(config.revision)||
   !['string'].includes(typeof config.createdAt)||!Number.isFinite(Date.parse(config.createdAt))||
   Date.parse(config.createdAt)<Date.parse('2026-12-22T00:00:00Z'))return fail('explicit isolated identity and birth time required');
 const db=new DatabaseSync(':memory:'),registry=new DatabaseSync(':memory:');
 try{
  for(const p of migrationFiles)db.exec(readFileSync(repoPath(p),'utf8'));
  // Exact table interface required by the existing birth registrar. No
  // unrelated profile or public-account service is installed.
  db.exec(`CREATE TABLE xile_character_stats_v1(user_id TEXT PRIMARY KEY REFERENCES users(id),
   fitness INTEGER NOT NULL,agility INTEGER NOT NULL,learning INTEGER NOT NULL,craft INTEGER NOT NULL,
   social INTEGER NOT NULL,presence INTEGER NOT NULL,revision INTEGER NOT NULL,updated_at TEXT NOT NULL)`);
  registry.exec(readFileSync(repoPath(registryFile),'utf8'));
  const {uid,cid,domain,worldMs,revision,createdAt}=config;
  // No password assigned. Public authentication must never be mounted in
  // this database. Operator-issued #365 grants are the sole login path.
  db.prepare('INSERT INTO users VALUES(?,?,?,?,0,?)').run(uid,uid,'!disabled-isolated-login!','!disabled-isolated-login!',createdAt);
  db.prepare('INSERT INTO bank_accounts VALUES(?,0,?,0,?)').run(uid,'isolated-unissued:'+uid,createdAt);
  db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(uid,JSON.stringify(newBlankPlayer()));
  // Fake clock is a local *bootstrap fixture only*. Neither this script nor
  // returned SQL changes the shared production clock. Operator chooses a
  // seed time <= current shared authoritative world time at activation.
  const clock={worldMs,paused:true,rate:0,revision},XILE_DB=fixtureDB(db);
  const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
    XILE_DB,WORLD_CLOCK:{fetch:()=>Response.json(clock)}};
  const seed=await initializePausedNationalWorld(env,{worldMs,revision});if(!seed.ok)return fail(seed.reason);
  const {state,version,previous}=await readState(XILE_DB);
  Object.assign(state.people[uid],{cid,generation:1,health:100,vitals:{natural:30}});
  await XILE_DB.batch(writeState(XILE_DB,state,version,previous));
  // Existing birth registrar requires a newly registered rev0 character.
  // This is a fresh isolated account, never an existing public save.
  db.prepare("UPDATE society_entities SET revision=0 WHERE kind='people' AND entity_id=?").run(uid);
  const layout=fileURLToPath(repoPath('tools/city2d-birth-layouts.mjs'));
  const {addresses,plans}=JSON.parse(execFileSync(process.execPath,[layout],{encoding:'utf8',maxBuffer:40_000_000}));
  const catalog=addresses.map(a=>a.slice(0,6)),layouts={index:addresses.map(a=>a[6]),plans};
  if(sha(JSON.stringify(catalog))!=='b4f7771fafffe3de2bf8a870d9c4516406e330e0be449d1115b1740053b2af18'||
    sha(JSON.stringify(layouts))!=='f88fe476fa54a220ecff7ec6e606873ef0ce43e274437fcc8cc8e1af019c01a5')return fail('birth catalog version changed: reverify pinned route before provisioning');
  const registration={op:'confirm',choice:{state:0,city:0,ward:5},members:[],stats:{fitness:6,agility:6,learning:6,craft:6,social:6,presence:6}};
  const born=await (await enrollBirth(env,uid,registration,catalog,layouts)).json();
  if(born.home?.x!==7948180||born.home?.y!==8328836)return fail('pinned birth route not established');
  db.prepare('INSERT INTO isolated_motion_identity VALUES(1,?,?,?,1)').run(domain,uid,cid);
  const roster=declaredIsolatedRoster(await readMunicipalRoadGround(XILE_DB));
  if(!roster)return fail('cannot survey isolated roster');
  registry.prepare('INSERT INTO isolated_scene_manifest VALUES(1,?,?,?)').run(domain,'apricot-north-exclusive-v1',JSON.stringify(roster.roster));
  registry.exec('INSERT INTO isolated_scene_head VALUES(1,0,NULL)');
  const facts=verify(db,registry,config),simulation=exportSQL(db,'simulation:'+domain),sourceRegistry=exportSQL(registry,'registry:'+domain);
  // Independently execute both exported SQL bundles on new SQLite DBs,
  // verify the exact birth/origin and registry still exist and FK intact.
  const a=new DatabaseSync(':memory:'),b=new DatabaseSync(':memory:');
  try{a.exec(simulation);b.exec(sourceRegistry);const check=verify(a,b,config);
   if(JSON.stringify(facts)!==JSON.stringify(check))return fail('SQL export does not preserve actual seed')
  }finally{a.close();b.close()}
  return {simulation,registry:sourceRegistry,manifest:{...facts,domain,uid,cid,generation:1,seedWorldMs:worldMs,seedRevision:revision,
   simulationSha256:sha(simulation),registrySha256:sha(sourceRegistry),sessions:0,grants:0,
   provenance:'fresh-offline-seed-no-formal-data'}}
 }finally{db.close();registry.close()}
}
if(import.meta.main){
 const [configPath,directory]=process.argv.slice(2);
 if(!configPath||!directory)fail('usage: CITY_NATIONAL=1 node tools/build-world63-isolated-bootstrap.mjs CONFIG.json NEW_DIRECTORY');
 const config=JSON.parse(readFileSync(configPath,'utf8'));
 const result=await buildIsolatedBootstrap(config);
 mkdirSync(directory,{recursive:false});
 writeFileSync(join(directory,'simulation.sql'),result.simulation,{flag:'wx',mode:0o600});
 writeFileSync(join(directory,'registry.sql'),result.registry,{flag:'wx',mode:0o600});
 writeFileSync(join(directory,'manifest.json'),JSON.stringify(result.manifest,null,2)+'\n',{flag:'wx',mode:0o600});
 // Only a manifest, no credentials are generated or displayed.
 process.stdout.write(JSON.stringify(result.manifest)+'\n')
}
