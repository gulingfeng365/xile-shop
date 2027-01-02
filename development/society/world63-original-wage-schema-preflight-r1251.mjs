// Source-only DDL preflight. No apply/rollback writer, automatic migration,
// fixture or alternative runtime. All actual D1 activity in this helper is
// confined to schema metadata and one anonymous historical receipt count.
export const originalNpcWageMigrationReviewAuthority=Symbol('original private migration review');
const freeze=x=>{if(x&&typeof x==='object'){Object.values(x).forEach(freeze);Object.freeze(x)}return x};
export const originalDDLManifest=freeze({
 "sources": [
  {
   "pr": 915,
   "blob": "d19890260a2af9745590d302528fa37c1ed82772",
   "statementCount": 15
  },
  {
   "pr": 986,
   "blob": "cd9fd6c161b8a7bd28a2e8cc6d35dbbf2f59b20d",
   "statementCount": 19
  }
 ],
 "stageA": {
  "objects": [
   [
    "TABLE",
    "world63_npc_wage_reservations"
   ],
   [
    "TABLE",
    "world63_npc_work_completion"
   ],
   [
    "TABLE",
    "world63_npc_wage_reservation_releases"
   ],
   [
    "TABLE",
    "world63_formal_vacancy_hold_v1"
   ],
   [
    "TABLE",
    "world63_formal_vacancy_hold_revocation_v1"
   ],
   [
    "TABLE",
    "world63_formal_vacancy_hold_release_v1"
   ],
   [
    "INDEX",
    "world63_formal_vacancy_hold_firm_v1"
   ],
   [
    "VIEW",
    "world63_formal_vacancy_cash_obligations_v1"
   ],
   [
    "TRIGGER",
    "npc_reservation_release_guard"
   ],
   [
    "TRIGGER",
    "npc_reservation_release_immutable"
   ],
   [
    "TRIGGER",
    "npc_reservation_release_no_delete"
   ],
   [
    "TRIGGER",
    "npc_reservation_no_update"
   ],
   [
    "TRIGGER",
    "npc_reservation_no_delete"
   ],
   [
    "TRIGGER",
    "npc_work_no_update"
   ],
   [
    "TRIGGER",
    "npc_work_no_delete"
   ],
   [
    "TRIGGER",
    "npc_reservation_guard"
   ],
   [
    "TRIGGER",
    "npc_work_completion_guard"
   ],
   [
    "TRIGGER",
    "world63_formal_vacancy_hold_insert_guard_v1"
   ],
   [
    "TRIGGER",
    "world63_formal_vacancy_existing_wage_guard_v1"
   ],
   [
    "TRIGGER",
    "world63_formal_vacancy_release_guard_v1"
   ],
   [
    "TRIGGER",
    "world63_formal_vacancy_revocation_guard_v1"
   ],
   [
    "TRIGGER",
    "world63_formal_vacancy_hold_no_update_v1"
   ],
   [
    "TRIGGER",
    "world63_formal_vacancy_hold_no_delete_v1"
   ],
   [
    "TRIGGER",
    "world63_formal_vacancy_release_no_update_v1"
   ],
   [
    "TRIGGER",
    "world63_formal_vacancy_release_no_delete_v1"
   ],
   [
    "TRIGGER",
    "world63_formal_vacancy_revocation_no_update_v1"
   ],
   [
    "TRIGGER",
    "world63_formal_vacancy_revocation_no_delete_v1"
   ]
  ]
 },
 "stageB": {
  "objects": [
   [
    "TRIGGER",
    "npc_reserved_firm_cash_insert"
   ],
   [
    "TRIGGER",
    "npc_reserved_firm_cash_update"
   ],
   [
    "TRIGGER",
    "npc_certified_wage_guard"
   ],
   [
    "TRIGGER",
    "world63_formal_vacancy_cash_update_guard_v1"
   ],
   [
    "TRIGGER",
    "world63_formal_vacancy_cash_insert_guard_v1"
   ],
   [
    "TRIGGER",
    "world63_formal_vacancy_cash_identity_guard_v1"
   ],
   [
    "TRIGGER",
    "world63_formal_vacancy_cash_delete_guard_v1"
   ]
  ]
 }
});
const existing=['society_world','society_entities','society_receipts','society_npc_economic_principals','society_npc_economic_authorizations','society_pop_members','world63_formal_job_choice_receipts','society_pop_events','wallet_ledger'];
const expectedSchemaHash='a57f028008f5d4c3158ea8d9a2c03aa9857b77882f3b22641ea2c8d18ead134d';
const expectedBankSchemaHash='73e06151bb05133bc49149af783e4cb2f8de89877d5cd7c1156508074afef837';
const names=[...originalDDLManifest.stageA.objects,...originalDDLManifest.stageB.objects].map(x=>x[1]);
const qMarks=xs=>xs.map(()=>'?').join(',');
const sqlExisting="SELECT type,name,tbl_name,sql FROM sqlite_master WHERE tbl_name IN ("+qMarks(existing)+") AND type IN ('table','index','trigger') ORDER BY type,name";
const sqlBank="SELECT type,name,tbl_name,sql FROM sqlite_master WHERE tbl_name='bank_accounts' AND type IN ('table','index','trigger') ORDER BY type,name";
const sqlCollision="SELECT type,name FROM sqlite_master WHERE name IN ("+qMarks(names)+") ORDER BY name";
const sqlWages="SELECT COUNT(*) AS receipts,COALESCE(SUM(delta),0) AS total_positive FROM society_receipts WHERE actor LIKE 'npc-economy:%' AND command='npc-wage' AND delta>0";
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const canonical=x=>x.trim().replace(/;$/,'');
const statements=s=>s.split(/(?=^CREATE (?:TABLE|VIEW|INDEX|TRIGGER) )/m).filter(x=>/^CREATE /.test(x)).map(x=>canonical(x.replace(/\n--[\s\S]*$/,'')));
const name=x=>x.match(/^CREATE (TABLE|VIEW|INDEX|TRIGGER) ([A-Za-z0-9_]+)/)?.slice(1);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function verifyExactOriginalDDL(original915Array,original986SQL,stageA,stageB,a){
 if(a!==originalNpcWageMigrationReviewAuthority||!Array.isArray(original915Array)||![original986SQL,stageA,stageB].every(x=>typeof x==='string'))return null;
 try{
  const original=[...original915Array.map(canonical),...statements(original986SQL)],AA=statements(stageA),BB=statements(stageB),combined=[...AA,...BB],src=new Map(original.map(x=>[name(x)?.[1],x]));
  if(original915Array.length!==15||statements(original986SQL).length!==19||original.length!==34||src.size!==34||combined.length!==34||new Set(combined.map(x=>name(x)?.[1])).size!==34||!same(AA.map(name),originalDDLManifest.stageA.objects)||!same(BB.map(name),originalDDLManifest.stageB.objects)||combined.some(x=>src.get(name(x)?.[1])!==x))return null;
  // The preflight is not an authorization or SQLite semantic validation.
  return Object.freeze({exactOriginalStatements:34,stageAObjects:AA.length,stageBObjects:BB.length,authorizesDDL:false,writes:0});
 }catch{return null}
}
export async function readOriginalNpcWageMigrationPreflight(db,a){
 if(a!==originalNpcWageMigrationReviewAuthority||!db?.batch)return null;
 try{
  const read=()=>db.batch([db.prepare(sqlExisting).bind(...existing),db.prepare(sqlBank),db.prepare(sqlCollision).bind(...names),db.prepare(sqlWages)]);
  const A=await read(),B=await read();
  const [x,bank,collision,wages]=A.map(x=>x.results);
  if(!same(A.map(x=>x.results),B.map(x=>x.results))||wages.length!==1||!Number.isSafeInteger(wages[0].receipts)||!Number.isSafeInteger(wages[0].total_positive))return null;
  const schemaHash=await hash(x),bankSchemaHash=await hash(bank),existingNames=new Set(x.filter(x=>x.type==='table').map(x=>x.name));
  return Object.freeze({source:'original-915-986-footprint-preflight-r1251',existingSchemaHash:schemaHash,bankSchemaHash,existingSchemaMatches:schemaHash===expectedSchemaHash&&bankSchemaHash===expectedBankSchemaHash,missingTables:existing.filter(n=>!existingNames.has(n)),proposedNameCollisions:collision.map(({type,name})=>({type,name})),historicNpcWageReceiptCount:wages[0].receipts,
   // A changed hash requires exact review; even a matching hash only
   // proves schema identity, never authorizes CREATE, payment or hiring.
   readyForApproval:false,authorizesDDL:false,authorizesHire:false,authorizesPay:false,writes:0});
 }catch{return null}
}
// Candidate rollback inspection only. Before use, independently verify
// exact installed stage A source/SQL and acquire exclusive original db
// writer fence. Once any real row exists, never drop these ledgers.
export async function inspectOriginalEmptyWageRollback(db,a){
 if(a!==originalNpcWageMigrationReviewAuthority||!db?.batch)return null;
 try{
  const tables=originalDDLManifest.stageA.objects.filter(x=>x[0]==='TABLE').map(x=>x[1]);
  const read=()=>db.batch(tables.map(n=>db.prepare('SELECT COUNT(*) AS n FROM '+n)));
  const A=await read(),B=await read(),rows=A.map(x=>x.results);
  if(!same(rows,B.map(x=>x.results))||rows.some(x=>x.length!==1||!Number.isSafeInteger(x[0].n)||x[0].n<0))return null;
  return Object.freeze({allEmpty:rows.every(x=>x[0].n===0),counts:rows.map((x,i)=>({name:tables[i],rows:x[0].n})),authorizesDrop:false,requiresExclusiveOriginalWriterFence:true,writes:0});
 }catch{return null}
}
