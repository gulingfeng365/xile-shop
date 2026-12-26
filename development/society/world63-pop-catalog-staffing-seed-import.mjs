// Isolated #528 deployment preparation. No Cloudflare API calls, credentials,
// automatic database creation/deletion, or live binding mutation. A trusted
// deployment caller supplies an atomic, physical-ID-targeted D1 transport.
// A single checkpoint + guarded transaction per phase guarantees interruption
// recovery and prevents a reused or partially initialized DB being reseeded.
export const approvedCatalogImport=Symbol('catalog staffing explicit dedicated import authority');
export const catalogSeedDigest='4402095380670d6f8f30816ba6e399a2be469c37a10850d8bfa62d3af94d1b87';
const pilot='catalog-staffing',epoch='synthetic.catalog-staffing.v1',mode='isolated-nonplayer-v1';
const checkpoint='xile_catalog_seed_v1',insertGuard='xile_catalog_seed_insert_guard_v1',updateGuard='xile_catalog_seed_update_guard_v1';
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const name=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,120}$/.test(x);
const key=x=>typeof x==='string'&&/^[a-zA-Z0-9_]+$/.test(x);
const failure=reason=>({ok:false,formal:false,synthetic:true,reason});
const normalize=s=>s.replace(/^(?:\s*--[^\n]*\n)+/,'').trim().replace(/^(CREATE (?:TABLE|TRIGGER|VIEW|INDEX)) IF NOT EXISTS /i,'$1 ').replace(/;\s*$/,'').replace(/\s+/g,' ');
const internal="lower(name) NOT LIKE 'sqlite_%' AND lower(name) NOT IN ('_cf_kv','_cf_metadata')";
const sqlString=x=>"'"+x.replaceAll("'","''")+"'";
const token=(sql,params=[])=>({sql,params});
async function digest(value){
 const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value)));
 return Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
}
function parsedSchema(seed){
 const map=new Map();
 for(const stmt of seed.schema){
  const normalized=normalize(stmt),m=/^CREATE (TABLE|VIEW|TRIGGER|INDEX) ([A-Za-z0-9_]+)/i.exec(normalized);
  if(m){if(map.has(m[2]))throw Error('duplicate-fixture-schema');map.set(m[2],{type:m[1].toLowerCase(),sql:normalized})}
  else if(!/^DROP VIEW IF EXISTS pop_pilot_identity_(employable|attested)$/i.test(normalized))throw Error('unexpected-fixture-schema');
 }
 return map;
}
function guardDefinitions(seed){
 const base=[checkpoint,insertGuard,updateGuard],full=[...base,...parsedSchema(seed).keys()];
 const extras=allowed=>'EXISTS(SELECT 1 FROM sqlite_master WHERE '+internal+' AND name NOT IN ('+allowed.map(sqlString).join(',')+'))';
 const table=`CREATE TABLE ${checkpoint}(id INTEGER PRIMARY KEY CHECK(id=1),physical_db TEXT NOT NULL,seed_sha256 TEXT NOT NULL,phase INTEGER NOT NULL CHECK(phase BETWEEN 0 AND 2)) STRICT`;
 const onInsert=`CREATE TRIGGER ${insertGuard} BEFORE INSERT ON ${checkpoint} BEGIN
 SELECT RAISE(ABORT,'catalog-bootstrap-mixed-store') WHERE NEW.phase<>0 OR ${extras(base)}; END`;
 // Phase 1 creates all schema while marker table remains empty. Phase 2
 // commits all initial rows + checkpoint together. Row guard prevents a
 // malformed fresh seed gaining access despite an interrupted transport.
 const onUpdate=`CREATE TRIGGER ${updateGuard} BEFORE UPDATE ON ${checkpoint} BEGIN
 SELECT RAISE(ABORT,'catalog-bootstrap-phase-guard') WHERE NEW.id<>OLD.id OR NEW.physical_db<>OLD.physical_db OR NEW.seed_sha256<>OLD.seed_sha256 OR NEW.phase<>OLD.phase+1 OR ${extras(full)};
 SELECT RAISE(ABORT,'catalog-bootstrap-marker-not-empty') WHERE NEW.phase=1 AND (SELECT count(*) FROM pop_pilot_meta)<>0;
 SELECT RAISE(ABORT,'catalog-bootstrap-incomplete') WHERE NEW.phase=2 AND ((SELECT count(*) FROM pop_pilot_meta)<>1 OR
 NOT EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id='${pilot}' AND epoch='${epoch}' AND mode='${mode}') OR
 (SELECT count(*) FROM pop_pilot_identity_proofs)<>14 OR (SELECT count(*) FROM pop_pilot_identity_records)<>14 OR
 (SELECT count(*) FROM pop_pilot_identity_receipts)<>14 OR (SELECT count(*) FROM pop_pilot_economy_head)<>1 OR
 (SELECT count(*) FROM pop_pilot_economy_receipts)<>0 OR NOT EXISTS(SELECT 1 FROM pop_pilot_economy_head WHERE pilot_id='${pilot}' AND epoch='${epoch}' AND revision=1)); END`;
 return [table,onInsert,onUpdate];
}
const useMap=(seed,phase)=>{
 const guards=guardDefinitions(seed),map=new Map([checkpoint,insertGuard,updateGuard].map((n,i)=>[n,{type:i===0?'table':'trigger',sql:normalize(guards[i])}]));
 if(phase>=1)for(const [n,m] of parsedSchema(seed))map.set(n,m);return map;
};
function matchSchema(rows,map){
 return Array.isArray(rows)&&rows.length===map.size&&rows.every(r=>{const want=map.get(r.name);return want?.type===r.type&&typeof r.sql==='string'&&normalize(r.sql)===want.sql});
}
// Describe is a caller-provided verified Cloudflare inventory reader, not
// an unverified object identity. Its response must come from actual account /
// D1 UUID / binding metadata. If unavailable or incomplete, do not write.
async function admission(transport,target){
 const d=await transport.describe(target.accountId,target.databaseId);
 if(d?.verified!==true||d.inventoryComplete!==true||d.accountId!==target.accountId||d.databaseId!==target.databaseId||d.databaseName!==target.databaseName||
 !Array.isArray(d.bindings)||!d.bindings.some(b=>b.name==='XILE_DB'&&uuid(b.databaseId)&&b.databaseId!==target.databaseId)||
 d.bindings.some(b=>!name(b.name)||!uuid(b.databaseId))||d.bindings.some(b=>b.databaseId===target.databaseId&&b.name!=='POP_CATALOG_STAFFING_DB'))throw Error('physical-d1-isolation-unverified');
 return {inUse:d.bindings.some(b=>b.databaseId===target.databaseId&&b.active!==false)};
}
function shape(t){
 return t&&typeof t.accountId==='string'&&/^[0-9a-f]{32}$/i.test(t.accountId)&&uuid(t.databaseId)&&
 typeof t.databaseName==='string'&&/^xile-[a-z0-9-]*catalog[a-z0-9-]*staffing[a-z0-9-]*$/.test(t.databaseName);
}
// Input transport has read(accountId, databaseId, {sql,params}) -> rows,
// batch(accountId,databaseId, statments) -> atomic success. No raw query
// fallback or best-effort non-atomic writes are supported.
export async function importCatalogStaffingSeed({seed,target,transport,maxPhases=3,permit}={}){
 if(permit!==approvedCatalogImport||!shape(target)||typeof transport?.describe!=='function'||typeof transport?.read!=='function'||typeof transport?.batch!=='function'||
 !Number.isInteger(maxPhases)||maxPhases<1||maxPhases>3)return failure('explicit-catalog-import-authority-required');
 try{
 if(!seed||seed.pilotId!==pilot||seed.epoch!==epoch||await digest(seed)!==catalogSeedDigest)return failure('pinned-fixture-mismatch');
 const read=async sql=>transport.read(target.accountId,target.databaseId,token(sql));
 const write=async statements=>{
  if((await admission(transport,target)).inUse)throw Error('active-binding-no-initialization');
  await transport.batch(target.accountId,target.databaseId,statements);
 };
 const schema=()=>read('SELECT type,name,sql FROM sqlite_master WHERE '+internal+' ORDER BY name');
 async function inspect(){
  const rows=await schema();
  if(!Array.isArray(rows))throw Error('schema-unavailable');
  if(!rows.length)return -1;
  if(!rows.some(r=>r.name===checkpoint))throw Error('nonempty-unowned-database');
  const present=await read('SELECT * FROM '+checkpoint);
  if(present.length!==1||present[0].id!==1||present[0].physical_db!==target.databaseId||present[0].seed_sha256!==catalogSeedDigest||
  ![0,1,2].includes(present[0].phase)||!matchSchema(rows,useMap(seed,present[0].phase)))throw Error('checkpoint-or-schema-mismatch');
  return present[0].phase;
 }
 const initial=await admission(transport,target);let phase=await inspect(),applied=0;
 if(initial.inUse&&phase!==2)return failure('active-binding-no-initialization');
 // If response was lost after commit, phase is read on the next invocation.
 // Never replay INSERT/CREATE against an existing marker or actual ledger.
 while(phase<2&&applied<maxPhases){
  if(phase===-1)await write([...guardDefinitions(seed).map(s=>token(s)),token('INSERT INTO '+checkpoint+' VALUES(1,?,?,0)',[target.databaseId,catalogSeedDigest])]);
  else if(phase===0)await write([...seed.schema.map(s=>token(s)),token('UPDATE '+checkpoint+' SET phase=1 WHERE id=1 AND phase=0')]);
  else{
   const inserts=[];
   for(const [table,rows] of Object.entries(seed.rows)){
    if(!key(table)||!Array.isArray(rows))throw Error('invalid-pinned-seed');
    for(const row of rows){const cols=Object.keys(row);if(!cols.length||!cols.every(key))throw Error('invalid-pinned-columns');
     inserts.push(token('INSERT INTO '+table+' ('+cols.join(',')+') VALUES ('+cols.map(()=>'?').join(',')+')',Object.values(row)))}
   }
   await write([...inserts,token('UPDATE '+checkpoint+' SET phase=2 WHERE id=1 AND phase=1')]);
  }
  const p=await inspect();if(p!==phase+1)throw Error('phase-concurrent-or-unverified');phase=p;applied++;
 }
 if(phase!==2)return {ok:true,formal:false,synthetic:true,ready:false,phase,applied,physicalDatabaseId:target.databaseId};
 // Identity tables are immutable to this import. After activation, real
 // independent hiring changes head and receipts; confirm state is present
 // without expecting the old opening ledger or touching progressed data.
 const [marker,head,receipts,proofs,identities,identityReceipts]=await Promise.all([
  read('SELECT * FROM pop_pilot_meta'),read('SELECT * FROM pop_pilot_economy_head'),read('SELECT count(*) n FROM pop_pilot_economy_receipts'),
  read('SELECT * FROM pop_pilot_identity_proofs'),read('SELECT * FROM pop_pilot_identity_records'),read('SELECT * FROM pop_pilot_identity_receipts')]);
 const sameRows=(actual,expected)=>actual?.length===expected.length&&expected.every(e=>actual.some(r=>Object.keys(e).length===Object.keys(r).length&&Object.keys(e).every(k=>r[k]===e[k])));
 if(!sameRows(marker,seed.rows.pop_pilot_meta)||!sameRows(proofs,seed.rows.pop_pilot_identity_proofs)||
 !sameRows(identities,seed.rows.pop_pilot_identity_records)||!sameRows(identityReceipts,seed.rows.pop_pilot_identity_receipts)||
 head?.length!==1||head[0].pilot_id!==pilot||head[0].epoch!==epoch||!Number.isSafeInteger(head[0].revision)||head[0].revision<1||!Number.isSafeInteger(receipts?.[0]?.n)||
 head[0].revision-1!==receipts[0].n)throw Error('initialized-state-verification-failed');
 if(head[0].revision===1&&!sameRows(head,seed.rows.pop_pilot_economy_head))throw Error('opening-ledger-mismatch');
 const final=await admission(transport,target);if(await inspect()!==2)throw Error('final-isolation-check-failed');
 return {ok:true,formal:false,synthetic:true,ready:true,phase:2,applied,physicalDatabaseId:target.databaseId,identities:identities.length,assignmentsAlreadyStarted:head[0].revision>1,
 seedDigest:catalogSeedDigest,receipts:receipts[0].n,activeBinding:final.inUse,replay:applied===0};
 }catch(e){return failure(String(e.message??'catalog-import-unconfirmed').slice(0,160))}
}

