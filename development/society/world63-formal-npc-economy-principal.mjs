import {mealGuard,mealEvidenceDDL,mealEvidenceRollbackDDL} from './world63-npc-meal-schema.mjs';
import {readFormalPopMember,formalPopDurableAuthority} from './world63-pop-formal-durable.mjs';
import {settleHome} from './home-market.mjs';
export const formalNpcEconomyPrincipalAuthority=Symbol('server-only NPC economy owner');
const C=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(C).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+C(x[k])).join(',')+'}'):JSON.stringify(x);
const H=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(C(x)))),n=>n.toString(16).padStart(2,'0')).join('');
const N=n=>Number.isSafeInteger(n)&&n>=0,K=s=>typeof s==='string'&&s.length>0&&s.length<=200;
const F=(db,s,...a)=>db.prepare(s).bind(...a).first(), P=(db,s,...a)=>db.prepare(s).bind(...a),fail=code=>({ok:false,code});
const epochSQL="SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1";
const originalGuard="CREATE TRIGGER society_guard BEFORE INSERT ON society_receipts BEGIN SELECT RAISE(ABORT,'society_conflict') WHERE NEW.version != COALESCE((SELECT version FROM society_world WHERE singleton=1),0)+1; SELECT RAISE(ABORT,'society_bank') WHERE NEW.delta!=0 AND NOT EXISTS (SELECT 1 FROM bank_accounts WHERE user_id=NEW.actor AND frozen=0 AND deposit+NEW.delta BETWEEN 0 AND 9007199254740991); END";
const originalPost="CREATE TRIGGER society_post AFTER INSERT ON society_receipts WHEN NEW.delta!=0 BEGIN UPDATE bank_accounts SET deposit=deposit+NEW.delta WHERE user_id=NEW.actor; END";
// Existing player user_id primary key, FK, bank_events, cards and loans remain literally unchanged.
// SQLite rowid TEXT PRIMARY KEY permits NULL; one unique principal column differentiates NPC rows.
// NOT a usable card token: original player functions always use authenticated users.id.
const typedActive="(json_extract(t.actor_json,'$.lease.until')>(SELECT json_extract(body,'$.tick') FROM society_world WHERE singleton=1))";
const typedActorHome="json_extract(t.actor_json,'$.lease.home')";
const typedActorDoor="json_extract(t.actor_json,'$.lease.door')";
const typedActorFloor="json_extract(t.actor_json,'$.lease.floor')";
const typedActorUnit="json_extract(t.actor_json,'$.lease.unit')";
const sameFloor=(address,door,home,floor)=>`(${address} IN (${door},${home},${door}||':'||${floor}) OR (substr(${address},1,length(${door})+1)=${door}||'#' AND (substr(${address},length(${door})+2) NOT GLOB '[0-9]*' OR substr(${address},length(${door})+2) GLOB '*[^0-9]*' OR CAST(substr(${address},length(${door})+2) AS INTEGER)/100=${floor})))`;
const rightOverlap=(value,door,home,floor,unit)=>`(${sameFloor("json_extract("+value+",'$.home')",door,home,floor)} OR ((json_extract(${value},'$.door')=${door} OR json_extract(${value},'$.unit')=${unit}) AND (json_type(${value},'$.floor') IS NOT 'integer' OR json_extract(${value},'$.floor')=${floor})))`;
const rightValues=body=>`json_each(json_array(json_extract(${body},'$.birthHome'),json_extract(${body},'$.lease'),json_extract(${body},'$.homeTitle')))`;
const formalMemberOverlap=(event,name)=>`CREATE TRIGGER ${name} BEFORE ${event} ON society_pop_members BEGIN SELECT RAISE(ABORT,'npc_formal_home_occupied') WHERE EXISTS(SELECT 1 FROM society_npc_economic_principals t WHERE t.epoch_id=NEW.epoch_id AND t.epoch_at=NEW.epoch_at AND ${typedActive} AND ${sameFloor("json_extract(NEW.current_json,'$.homeId')",typedActorDoor,typedActorHome,typedActorFloor)} AND NOT(t.cid=NEW.cid AND t.generation=NEW.generation AND json_extract(NEW.current_json,'$.homeId')=${typedActorHome})); END`;
const typedPlayerGuard=(name,event)=>`CREATE TRIGGER ${name} BEFORE ${event} ON society_entities WHEN NEW.kind IN ('people','npcs')${event==='INSERT'?'':" AND (json_extract(NEW.body,'$.birthHome') IS NOT json_extract(OLD.body,'$.birthHome') OR json_extract(NEW.body,'$.lease') IS NOT json_extract(OLD.body,'$.lease') OR json_extract(NEW.body,'$.homeTitle') IS NOT json_extract(OLD.body,'$.homeTitle'))"} BEGIN SELECT RAISE(ABORT,'npc_home_occupied') WHERE EXISTS(SELECT 1 FROM society_npc_economic_principals t JOIN ${rightValues('NEW.body')} j WHERE ${typedActive} AND j.type='object' AND ${rightOverlap('j.value',typedActorDoor,typedActorHome,typedActorFloor,typedActorUnit)}); END`;
const reserveCheck="SELECT (SELECT count(*) FROM users WHERE id LIKE 'npc-economy:%')+(SELECT count(*) FROM bank_accounts WHERE user_id IS NULL)+(SELECT count(*) FROM society_receipts WHERE actor LIKE 'npc-economy:%')";
const emptyCheck="SELECT (SELECT count(*) FROM society_npc_economic_principals)+(SELECT count(*) FROM society_npc_economic_authorizations)+(SELECT count(*) FROM bank_accounts WHERE npc_principal_key IS NOT NULL)";
const transactionCheck=sql=>["CREATE TABLE npc_economy_migration_guard(n INTEGER NOT NULL CHECK(n=0))",`INSERT INTO npc_economy_migration_guard ${sql}`,"DROP TABLE npc_economy_migration_guard"];
// Fresh isolated schemas only. The default bank contract stays byte-identical.
function principalDDL(meals=false){
 const kinds=meals?"'npc-wage','npc-rent','npc-meal'":"'npc-wage','npc-rent'";
 const debit=meals?"kind IN ('npc-rent','npc-meal')":"kind='npc-rent'";
 return [
 ...transactionCheck(reserveCheck),
 "CREATE TABLE society_npc_economic_principals(principal_key TEXT PRIMARY KEY,epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,ordinal INTEGER NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL,member_revision INTEGER NOT NULL,created_world_ms INTEGER NOT NULL,actor_revision INTEGER NOT NULL DEFAULT 0,actor_json TEXT NOT NULL CHECK(json_valid(actor_json)),UNIQUE(epoch_id,epoch_at,ordinal),UNIQUE(cid,generation),CHECK(principal_key LIKE 'npc-economy:%'))",
 "CREATE INDEX society_npc_economic_housing ON society_npc_economic_principals(actor_revision) WHERE json_type(actor_json,'$.lease')='object' OR json_type(actor_json,'$.homeTitle')='object'",
 "ALTER TABLE bank_accounts ADD COLUMN npc_principal_key TEXT REFERENCES society_npc_economic_principals(principal_key)",
 "CREATE UNIQUE INDEX bank_npc_principal_unique ON bank_accounts(npc_principal_key) WHERE npc_principal_key IS NOT NULL",
 "CREATE TRIGGER bank_npc_insert_guard BEFORE INSERT ON bank_accounts BEGIN SELECT RAISE(ABORT,'bank_principal') WHERE NOT ((NEW.user_id IS NOT NULL AND NEW.npc_principal_key IS NULL) OR (NEW.user_id IS NULL AND NEW.npc_principal_key IS NOT NULL AND NEW.deposit=0 AND NEW.frozen=0 AND NEW.card_token='disabled:'||NEW.npc_principal_key)); END",
 "CREATE TRIGGER bank_npc_identity_guard BEFORE UPDATE ON bank_accounts BEGIN SELECT RAISE(ABORT,'bank_principal_identity') WHERE OLD.user_id IS NOT NEW.user_id OR OLD.npc_principal_key IS NOT NEW.npc_principal_key OR (OLD.npc_principal_key IS NOT NULL AND OLD.card_token IS NOT NEW.card_token); END",
 `CREATE TABLE society_npc_economic_authorizations(principal_key TEXT NOT NULL REFERENCES society_npc_economic_principals(principal_key),request_id TEXT NOT NULL,proof_id TEXT NOT NULL UNIQUE,kind TEXT NOT NULL CHECK(kind IN (${kinds})),delta INTEGER NOT NULL CHECK((kind='npc-wage' AND delta>0) OR (${debit} AND delta<0)),world_version INTEGER NOT NULL,world_ms INTEGER NOT NULL,member_revision INTEGER NOT NULL,member_hash TEXT NOT NULL,actor_revision INTEGER NOT NULL,actor_old TEXT NOT NULL CHECK(json_valid(actor_old)),actor_next TEXT NOT NULL CHECK(json_valid(actor_next)),firm_key TEXT NOT NULL,firm_revision INTEGER NOT NULL,firm_old TEXT NOT NULL CHECK(json_valid(firm_old)),firm_next TEXT NOT NULL CHECK(json_valid(firm_next)),PRIMARY KEY(principal_key,request_id))`,
 "CREATE TRIGGER npc_proof_immutable BEFORE UPDATE ON society_npc_economic_authorizations BEGIN SELECT RAISE(ABORT,'immutable_npc_economic_proof'); END",
 "CREATE TRIGGER npc_proof_no_delete BEFORE DELETE ON society_npc_economic_authorizations BEGIN SELECT RAISE(ABORT,'immutable_npc_economic_proof'); END",
 "CREATE TRIGGER bank_npc_balance_guard BEFORE UPDATE OF deposit ON bank_accounts WHEN OLD.npc_principal_key IS NOT NULL BEGIN SELECT RAISE(ABORT,'npc_bank_ledger') WHERE NEW.deposit != COALESCE((SELECT sum(delta) FROM society_receipts WHERE actor=OLD.npc_principal_key),0); END",
 "CREATE TRIGGER bank_npc_delete_guard BEFORE DELETE ON bank_accounts WHEN OLD.npc_principal_key IS NOT NULL BEGIN SELECT RAISE(ABORT,'npc_bank_keep'); END",
 typedPlayerGuard('npc_market_guard_person_insert','INSERT'),
 typedPlayerGuard('npc_market_guard_person_update','UPDATE OF body'),
 formalMemberOverlap('INSERT','npc_market_guard_formal_member_insert'),formalMemberOverlap('UPDATE OF current_json','npc_market_guard_formal_member_update'),
 `CREATE TRIGGER npc_market_guard_typed_rent BEFORE INSERT ON society_receipts WHEN NEW.command='npc-rent' AND NEW.actor LIKE 'npc-economy:%' BEGIN
 SELECT RAISE(ABORT,'npc_home_occupied') WHERE EXISTS(SELECT 1 FROM society_npc_economic_authorizations a JOIN society_entities p ON p.kind IN ('people','npcs') JOIN ${rightValues('p.body')} j
 WHERE a.principal_key=NEW.actor AND a.request_id=NEW.request_id AND j.type='object' AND ${rightOverlap('j.value',"json_extract(a.actor_next,'$.lease.door')","json_extract(a.actor_next,'$.lease.home')","json_extract(a.actor_next,'$.lease.floor')","json_extract(a.actor_next,'$.lease.unit')")});
 SELECT RAISE(ABORT,'npc_home_occupied') WHERE EXISTS(SELECT 1 FROM society_npc_economic_authorizations a JOIN society_npc_economic_principals t ON t.principal_key<>a.principal_key WHERE a.principal_key=NEW.actor AND a.request_id=NEW.request_id AND ${typedActive} AND ${rightOverlap("json_extract(a.actor_next,'$.lease')",typedActorDoor,typedActorHome,typedActorFloor,typedActorUnit)});
 SELECT RAISE(ABORT,'npc_formal_home_occupied') WHERE EXISTS(SELECT 1 FROM society_npc_economic_authorizations a JOIN society_npc_economic_principals p ON p.principal_key=a.principal_key JOIN society_pop_members m ON m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at WHERE a.principal_key=NEW.actor AND a.request_id=NEW.request_id AND ${sameFloor("json_extract(m.current_json,'$.homeId')","json_extract(a.actor_next,'$.lease.door')","json_extract(a.actor_next,'$.lease.home')","json_extract(a.actor_next,'$.lease.floor')")});
 SELECT RAISE(ABORT,'npc_formal_home_occupied') WHERE EXISTS(SELECT 1 FROM society_npc_economic_authorizations a JOIN society_npc_economic_principals p ON p.principal_key=a.principal_key JOIN world63_residential_family_assignment_v1 f ON f.epoch_id=p.epoch_id AND f.epoch_at=p.epoch_at JOIN world63_residential_unit_registration_v1 r USING(epoch_id,epoch_at,home_id) WHERE a.principal_key=NEW.actor AND a.request_id=NEW.request_id AND r.door_id=json_extract(a.actor_next,'$.lease.door') AND r.floor=json_extract(a.actor_next,'$.lease.floor'));
 END`,
 `CREATE TRIGGER npc_market_guard_formal_assignment BEFORE INSERT ON world63_residential_family_assignment_v1 BEGIN SELECT RAISE(ABORT,'npc_home_occupied') WHERE EXISTS(SELECT 1 FROM world63_residential_unit_registration_v1 r JOIN society_npc_economic_principals t ON t.epoch_id=r.epoch_id AND t.epoch_at=r.epoch_at WHERE r.epoch_id=NEW.epoch_id AND r.epoch_at=NEW.epoch_at AND r.home_id=NEW.home_id AND ${typedActive} AND r.door_id=${typedActorDoor} AND r.floor=json_extract(t.actor_json,'$.lease.floor')); END`,
 "DROP TRIGGER society_guard","DROP TRIGGER society_post",
 `CREATE TRIGGER society_guard BEFORE INSERT ON society_receipts BEGIN
 SELECT RAISE(ABORT,'npc_zero_or_kind') WHERE NEW.actor LIKE 'npc-economy:%' AND (NEW.delta=0 OR NEW.command NOT IN (${kinds}));
 SELECT RAISE(ABORT,'society_conflict') WHERE NEW.version!=COALESCE((SELECT version FROM society_world WHERE singleton=1),0)+1;
 SELECT RAISE(ABORT,'society_bank') WHERE NEW.delta!=0 AND NOT EXISTS(SELECT 1 FROM bank_accounts WHERE user_id=NEW.actor AND frozen=0 AND deposit+NEW.delta BETWEEN 0 AND 9007199254740991) AND NOT EXISTS(
 SELECT 1 FROM bank_accounts b JOIN society_npc_economic_principals p ON p.principal_key=b.npc_principal_key JOIN society_npc_economic_authorizations a ON a.principal_key=p.principal_key JOIN society_pop_members m ON m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.ordinal=p.ordinal AND m.cid=p.cid AND m.generation=p.generation JOIN society_entities f ON f.kind='firms' AND f.entity_id=a.firm_key 
 WHERE b.user_id IS NULL AND b.npc_principal_key=NEW.actor AND b.frozen=0 AND b.deposit+NEW.delta BETWEEN 0 AND 9007199254740991 AND a.request_id=NEW.request_id AND a.kind=NEW.command AND a.delta=NEW.delta AND a.world_version=NEW.version-1 AND a.world_ms=NEW.world_ms AND a.member_revision=m.revision AND a.member_hash=m.state_hash AND a.actor_revision=p.actor_revision AND a.actor_old=p.actor_json AND a.firm_revision=f.revision AND a.firm_old=f.body AND m.source_kind='generated-npc' AND json_extract(m.current_json,'$.lifeState')='active' AND EXISTS(SELECT 1 FROM (${epochSQL}) e WHERE e.request_id=p.epoch_id AND e.world_ms=p.epoch_at) AND json_extract(a.firm_old,'$.cash')-json_extract(a.firm_next,'$.cash')=NEW.delta AND json_extract(a.firm_next,'$.cash')>=0);
 END`,
 "CREATE TRIGGER npc_economic_actor_guard BEFORE UPDATE ON society_npc_economic_principals BEGIN SELECT RAISE(ABORT,'npc_principal_identity') WHERE OLD.principal_key IS NOT NEW.principal_key OR OLD.epoch_id IS NOT NEW.epoch_id OR OLD.epoch_at IS NOT NEW.epoch_at OR OLD.ordinal IS NOT NEW.ordinal OR OLD.cid IS NOT NEW.cid OR OLD.generation IS NOT NEW.generation OR OLD.member_revision IS NOT NEW.member_revision OR OLD.created_world_ms IS NOT NEW.created_world_ms; SELECT RAISE(ABORT,'npc_actor_ledger') WHERE NEW.actor_revision!=OLD.actor_revision+1 OR NOT EXISTS(SELECT 1 FROM society_npc_economic_authorizations a JOIN society_receipts r ON r.actor=a.principal_key AND r.request_id=a.request_id WHERE a.principal_key=OLD.principal_key AND a.actor_revision=OLD.actor_revision AND a.actor_old=OLD.actor_json AND a.actor_next=NEW.actor_json AND r.version=(SELECT version+1 FROM society_world WHERE singleton=1)); END",
 `CREATE TRIGGER society_post AFTER INSERT ON society_receipts WHEN NEW.delta!=0 BEGIN
 UPDATE bank_accounts SET deposit=deposit+NEW.delta WHERE user_id=NEW.actor;
 UPDATE bank_accounts SET deposit=deposit+NEW.delta WHERE npc_principal_key=NEW.actor;
 UPDATE society_entities SET body=(SELECT firm_next FROM society_npc_economic_authorizations WHERE principal_key=NEW.actor AND request_id=NEW.request_id),revision=NEW.version WHERE kind='firms' AND entity_id=(SELECT firm_key FROM society_npc_economic_authorizations WHERE principal_key=NEW.actor AND request_id=NEW.request_id);
 UPDATE society_npc_economic_principals SET actor_json=(SELECT actor_next FROM society_npc_economic_authorizations WHERE principal_key=NEW.actor AND request_id=NEW.request_id),actor_revision=actor_revision+1 WHERE principal_key=NEW.actor;
 END`,
 // Reservation in the same namespace prevents a future player account sharing NPC receipt actor.
 "CREATE TRIGGER users_npc_key_guard BEFORE INSERT ON users WHEN NEW.id LIKE 'npc-economy:%' BEGIN SELECT RAISE(ABORT,'reserved_npc_economy_key'); END"
];}
export const principalMigrationDDL=principalDDL();
export function freshPrincipalMealSchema(){return [...principalDDL(true),...mealEvidenceDDL,mealGuard]}
export const emptyPrincipalRollbackDDL=[
 ...transactionCheck(emptyCheck),"DROP TRIGGER npc_economic_actor_guard",
 "DROP TRIGGER users_npc_key_guard","DROP TRIGGER society_post","DROP TRIGGER society_guard",originalGuard,originalPost,
 "DROP TRIGGER npc_market_guard_formal_assignment","DROP TRIGGER npc_market_guard_formal_member_insert","DROP TRIGGER npc_market_guard_formal_member_update","DROP TRIGGER npc_market_guard_typed_rent","DROP TRIGGER npc_market_guard_person_update","DROP TRIGGER npc_market_guard_person_insert","DROP TRIGGER bank_npc_delete_guard","DROP TRIGGER bank_npc_balance_guard","DROP TRIGGER npc_proof_no_delete","DROP TRIGGER npc_proof_immutable","DROP TABLE society_npc_economic_authorizations","DROP TRIGGER bank_npc_identity_guard","DROP TRIGGER bank_npc_insert_guard","DROP INDEX bank_npc_principal_unique","ALTER TABLE bank_accounts DROP COLUMN npc_principal_key","DROP TABLE society_npc_economic_principals"];
export function emptyMealSchemaRollback(){
 return [...transactionCheck(emptyCheck),...mealEvidenceRollbackDDL,...emptyPrincipalRollbackDDL];
}
export async function installPrincipalCandidateMigration(db,authority){
 if(authority!==formalNpcEconomyPrincipalAuthority)return fail('authority');
 const r=await F(db,reserveCheck+" n");
 if(r?.n!==0)return fail('reserved-key-or-null-account-preexisting');
 try{await db.batch(principalMigrationDDL.map(s=>P(db,s)));return {ok:true}}catch{return fail('migration-failed')}
}
export async function rollbackEmptyPrincipalMigration(db,authority){
 if(authority!==formalNpcEconomyPrincipalAuthority)return fail('authority');
 const r=await F(db,emptyCheck+" n");
 if(r?.n!==0)return fail('nonempty-preserve-ledger-disable-owner');
 try{await db.batch(emptyPrincipalRollbackDDL.map(s=>P(db,s)));return {ok:true}}catch{return fail('rollback-failed')}
}
export async function readFormalNpcPrincipal(db,q,authority){
 if(authority!==formalNpcEconomyPrincipalAuthority||!K(q?.epochId)||!N(q.epochAt)||!N(q.ordinal))return fail('authority-or-scope');
 const m=await readFormalPopMember(db,q,formalPopDurableAuthority);
 if(!m?.materialized||m.sourceKind!=='generated-npc'||m.current?.lifeState!=='active')return fail('identity');
 const principalKey='npc-economy:'+await H([q.epochId,q.epochAt,m.registeredCid,m.registeredGeneration]);
 const r=await F(db,`SELECT w.version,json_extract(w.body,'$.now') now,m.revision,m.state_hash,m.current_json,p.principal_key,p.actor_revision,p.actor_json,b.deposit,b.frozen,EXISTS(SELECT 1 FROM users WHERE id IN(?,m.cid,m.source_key)) collision FROM society_world w JOIN society_pop_members m ON m.epoch_id=? AND m.epoch_at=? AND m.ordinal=? LEFT JOIN society_npc_economic_principals p ON p.principal_key=? LEFT JOIN bank_accounts b ON b.npc_principal_key=p.principal_key AND b.user_id IS NULL WHERE w.singleton=1 AND m.cid=? AND m.generation=? AND EXISTS(SELECT 1 FROM (${epochSQL}) e WHERE e.request_id=m.epoch_id AND e.world_ms=m.epoch_at)`,principalKey,q.epochId,q.epochAt,q.ordinal,principalKey,m.registeredCid,m.registeredGeneration);
 if(!r||r.collision||r.revision!==m.overlayRevision||r.state_hash!==await H(m.current)||!N(r.version)||!N(r.now))return fail('identity-changed');
 if(r.principal_key&&(!N(r.deposit)||!N(r.actor_revision)||r.frozen!==0))return fail('account-unavailable');
 return {ok:true,principalKey,epochId:q.epochId,epochAt:q.epochAt,ordinal:q.ordinal,cid:m.registeredCid,generation:m.registeredGeneration,memberRevision:r.revision,memberHash:r.state_hash,worldVersion:r.version,worldMs:r.now,current:m.current,nativeMarketAccount:!!r.principal_key,deposit:r.deposit??null,actorRevision:r.actor_revision??null,actor:r.actor_json?JSON.parse(r.actor_json):null,actorRaw:r.actor_json??null};
}
export async function openFormalNpcPrincipal(db,q,authority){
 const v=await readFormalNpcPrincipal(db,q,authority);if(!v.ok||v.nativeMarketAccount)return v;
 try{await db.batch([
 P(db,`INSERT INTO society_npc_economic_principals SELECT ?,m.epoch_id,m.epoch_at,m.ordinal,m.cid,m.generation,m.revision,?,0,'{"homeRevision":0}' FROM society_pop_members m WHERE m.epoch_id=? AND m.epoch_at=? AND m.ordinal=? AND m.cid=? AND m.generation=? AND m.revision=? AND m.state_hash=?`,v.principalKey,v.worldMs,v.epochId,v.epochAt,v.ordinal,v.cid,v.generation,v.memberRevision,v.memberHash),
 P(db,"INSERT INTO bank_accounts(user_id,deposit,card_token,frozen,created_at,npc_principal_key) VALUES(NULL,0,?,0,?,?)",'disabled:'+v.principalKey,String(v.worldMs),v.principalKey)
 ]);return readFormalNpcPrincipal(db,q,authority)}catch{return fail('open-conflict')}
}
// Merge typed actors only into ephemeral read projection; canonical people rows never duplicated.
// All existing player home market read/settle paths must use this before production activation.
export async function projectFormalNpcMarketActors(db,state,authority,actorKey=null){
 if(authority!==formalNpcEconomyPrincipalAuthority)throw Error('authority');
 const rows=await db.prepare("SELECT principal_key,actor_json FROM society_npc_economic_principals WHERE json_type(actor_json,'$.lease')='object' OR json_type(actor_json,'$.homeTitle')='object' OR principal_key=?").bind(actorKey).all(),copy=structuredClone(state);
 for(const r of rows.results){if(copy.people[r.principal_key])throw Error('principal collision');copy.people[r.principal_key]=JSON.parse(r.actor_json)}
 return copy;
}
// Trusted domain owner validates actual completed work or exact consent/listing. Never browser input.
// Expected owner response includes immutable source proof id, exact firm state and actual debit/credit.
export async function commitFormalNpcEconomicReceipt(db,q,deps,authority){
 if(authority!==formalNpcEconomyPrincipalAuthority||!K(q?.requestId)||!['npc-wage','npc-rent'].includes(q?.kind)||typeof deps?.verifyOwner!=='function')return fail('authority-or-request');
 const v=await readFormalNpcPrincipal(db,q,authority);if(!v.ok||!v.nativeMarketAccount)return fail('principal-required');
 const replay=await F(db,"SELECT r.delta,a.kind FROM society_receipts r JOIN society_npc_economic_authorizations a ON a.principal_key=r.actor AND a.request_id=r.request_id WHERE r.actor=? AND r.request_id=?",v.principalKey,q.requestId);
 if(replay)return replay.kind===q.kind?{ok:true,replayed:true,delta:replay.delta}:fail('request-conflict');
 const proof=await deps.verifyOwner(v,q);
 if(!proof||proof.verified!==true||proof.principalKey!==v.principalKey||proof.memberRevision!==v.memberRevision||!K(proof.proofId)||!K(proof.firmKey)||!Number.isSafeInteger(proof.amount)||proof.amount<=0)return fail('domain-proof');
 const f=await F(db,"SELECT revision,body FROM society_entities WHERE kind='firms' AND entity_id=?",proof.firmKey);
 if(!f||f.revision!==proof.firmRevision)return fail('firm-changed');
 let actorNext=structuredClone(v.actor),firmNext=JSON.parse(f.body),delta;
 if(q.kind==='npc-wage'){
  if(v.current.occupation?.employerId!=='formal-unit:'+await H([v.epochId,v.epochAt,proof.firmKey])||proof.completedWork!==true||proof.assignmentId!==v.current.occupation?.assignmentId||proof.assignmentId!==v.current.attendance?.assignmentId||proof.attendanceReceipt!==v.current.attendance?.proofReceipt||!K(proof.attendanceReceipt)||proof.escrowReservedNotDebited!==true||firmNext.cash<proof.amount)return fail('work-or-escrow');
  // Employer proof certifies this funds amount is reserved and not previously paid; unique proofId prevents reuse.
  const attendance=await F(db,"SELECT 1 ok FROM society_pop_events WHERE epoch_id=? AND epoch_at=? AND ordinal=? AND cid=? AND generation=? AND event_type='attendance' AND proof_id=? AND json_extract(next_state_json,'$.attendance.assignmentId')=?",v.epochId,v.epochAt,v.ordinal,v.cid,v.generation,proof.attendanceReceipt,proof.assignmentId);
  if(attendance?.ok!==1)return fail('attendance-event-missing');
  firmNext.cash-=proof.amount;delta=proof.amount;
 }else{
  if(proof.consent!==true||!proof.worldState||proof.worldState.now!==v.worldMs||proof.actorRevision!==v.actorRevision)return fail('lease-consent-or-time');
  const s=await projectFormalNpcMarketActors(db,proof.worldState,authority,v.principalKey);
  const actualPeople=await db.prepare("SELECT entity_id,body FROM society_entities WHERE kind='people'").all();
  const supplied=proof.worldState.people??{};
  if(Object.keys(supplied).length!==actualPeople.results.length||actualPeople.results.some(r=>C(supplied[r.entity_id])!==C(JSON.parse(r.body))))return fail('market-roster-changed');
  const world=await F(db,"SELECT version,json_extract(body,'$.tick') tick FROM society_world WHERE singleton=1");
  if(!world||world.version!==v.worldVersion||world.tick!==s.tick)return fail('market-clock-changed');
  if(s.people[v.principalKey]?.homeRevision!==v.actor.homeRevision||C(s.firms[Number(proof.firmKey)])!==C(firmNext))return fail('market-state');
  try{[delta]=settleHome(s,v.principalKey,{type:'homeMarket',op:'rent',unit:proof.unit,revision:v.actor.homeRevision,price:proof.amount});actorNext=s.people[v.principalKey];firmNext=s.firms[Number(proof.firmKey)]}catch{return fail('lease-invalid')}
  if(firmNext.cash-JSON.parse(f.body).cash!==-delta||v.deposit+delta<0)return fail('lease-funds-or-provider');
 }
 if(!N(firmNext.cash)||!N(v.deposit+delta)||delta===0)return fail('funds');
 try{
 await db.batch([
 P(db,'INSERT INTO society_npc_economic_authorizations VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',v.principalKey,q.requestId,proof.proofId,q.kind,delta,v.worldVersion,v.worldMs,v.memberRevision,v.memberHash,v.actorRevision,v.actorRaw,JSON.stringify(actorNext),proof.firmKey,f.revision,f.body,JSON.stringify(firmNext)),
 P(db,'INSERT INTO society_receipts(actor,request_id,command,delta,version,world_ms) VALUES(?,?,?,?,?,?)',v.principalKey,q.requestId,q.kind,delta,v.worldVersion+1,v.worldMs),
 P(db,'UPDATE society_world SET version=version+1 WHERE singleton=1 AND version=?',v.worldVersion)
 ]);return {ok:true,replayed:false,delta,worldVersion:v.worldVersion+1}
 }catch{return fail('atomic-conflict')}
}
