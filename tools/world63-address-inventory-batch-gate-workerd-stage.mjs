// Local-only Workerd / Miniflare D1 stage. No Cloudflare API, deployment, production
// bindings or database persistence. A fixture-only Ed25519 key exists only in memory.
// Usage: node tools/world63-address-inventory-batch-gate-workerd-stage.mjs public-fixture.json [--all-first-group]
// public-fixture.json: {housing: <exact public packed housing module>, world: <exact j9 public geometry row>}
// The two excluded first-group positions are synthetic rights in this isolated DB.
// If Miniflare is unavailable, do not substitute Node SQLite and call it Workerd.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
// Repository #1007 actual Workerd proof uses Miniflare 4.20260730.0 (Node24).
// MINIFLARE_PACKAGE may point to absolute approved miniflare/dist/src/index.js.
const {Miniflare}=await import(process.env.MINIFLARE_PACKAGE||'miniflare');
import {patchHousingServices,buildAddressRuntimeSource} from './world63-address-inventory-current-frame-release-packed.mjs';
import {addressInventoryScopeBytes} from '../development/society/world63-address-inventory-owner-core.mjs';
const read=p=>readFileSync(new URL('../development/society/'+p,import.meta.url),'utf8');
const input=JSON.parse(readFileSync(process.argv[2],'utf8'));
const manifest=JSON.parse(read('residential-registration/evidence/address-only-inventory-manifest-r833.json'));
const catalogue=read('residential-registration/evidence/geometry-candidates.json.gz.b64');
const pin=manifest.pin, world=input.world;
assert.equal(world.version,pin.worldVersion);assert.equal(world.processedMs,pin.worldMs);
assert.equal(world.epochId,pin.epochId);assert.equal(world.epochAt,pin.epochAt);
const sha=x=>createHash('sha256').update(x).digest('hex');
assert.equal(sha(input.housing),manifest.packedSha);
const rows=JSON.parse(gunzipSync(Buffer.from(catalogue,'base64')).toString()).rows.map(([door,legacy,city,district,floor])=>({door,city,floor,homeId:door+'#'+floor+'01'})).sort((a,b)=>a.city-b.city||a.door.localeCompare(b.door)||a.floor-b.floor);
assert.equal(rows.length,5746);assert.equal(manifest.groups[0].candidateCount,62);
const key=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
const hex=x=>Array.from(new Uint8Array(x),v=>v.toString(16).padStart(2,'0')).join('');
const mode='owner-approved-address-inventory-v1';
const scope={domain:'world63-address-only-inventory-approval-v2',framePolicy:'same-epoch-geometry-monotone-v1',basis:'formal-address-registration-only',approvalId:'address-inventory-workerd-fixture',issuerKeyId:'ephemeral-workerd-fixture',manifestSha:manifest.manifestSha,catalogueProofSha:manifest.catalogueSha,geometryDigest:manifest.geometryDigest,packedSha:manifest.packedSha,...pin,maxHomes:5743,groupCount:90,issuedAt:Date.now()-1000,expiresAt:Date.now()+3600000};
const scopeSignatureHex=hex(await crypto.subtle.sign('Ed25519',key.privateKey,addressInventoryScopeBytes(scope)));
const keyRaw=hex(await crypto.subtle.exportKey('raw',key.publicKey)),signer=hex(await crypto.subtle.exportKey('pkcs8',key.privateKey));
const config=JSON.stringify({mode,scope,scopeSignatureHex,issuerPublicKeyRawHex:keyRaw});
const entry=`
import {createAddressInventoryRuntime} from './world63-address-inventory-runtime.mjs';
import {createAddressInventoryServices} from './world63-initial-housing-runtime.mjs';
const authorize=async req=>req.headers.get('X-Fixture-Session')==='owner'?'fixture-owner':req.headers.get('X-Fixture-Session')==='ordinary'?'fixture-player':null;
let runtimePromise;
function wrapper(db,calls,fault){
 const wrap=s=>({bind(...a){return wrap(s.bind(...a))},first(...a){calls.read++;return s.first(...a)},all(...a){calls.read++;return s.all(...a)},run(...a){calls.write++;return s.run(...a)}});
 return {prepare(q){if(fault==='read-group'&&q.startsWith('SELECT * FROM world63_address_inventory_group_v1'))throw Error('D1_ERROR: synthetic-private-text-never-return');if(fault==='read-frame'&&q.startsWith('SELECT * FROM world63_address_inventory_frame_v1'))throw new TypeError('synthetic-private-text-never-return');return wrap(db.prepare(q))},batch(){throw Error('fixture prohibits assignment/batch write')}};
}
export default {async fetch(req,env){
 const counters={read:0,write:0};
 const runtime=await(runtimePromise??=createAddressInventoryRuntime({authorize,services:createAddressInventoryServices({}, {}, {})}));
 const isolated={...env,XILE_DB:wrapper(env.XILE_DB,counters,req.headers.get('X-Fixture-Fault'))};
 const r=await runtime.fetch(req,isolated),h=new Headers(r.headers);h.set('X-Fixture-Reads',String(counters.read));h.set('X-Fixture-Writes',String(counters.write));
 return new Response(r.body,{status:r.status,headers:h});
}};
`;
const modules=Object.entries({
 'entry.mjs':entry,
 'world63-initial-housing-runtime.mjs':patchHousingServices(input.housing),
 'world63-address-inventory-runtime.mjs':buildAddressRuntimeSource(catalogue,manifest),
 'world63-address-inventory-control.mjs':read('world63-address-inventory-control.mjs'),
 'world63-address-inventory-owner-core.mjs':read('world63-address-inventory-owner-core.mjs'),
 'world63-address-inventory-current-frame.mjs':read('world63-address-inventory-current-frame.mjs'),
 'world63-residential-inventory-preflight-core.mjs':read('world63-residential-inventory-preflight-core.mjs'),
 'world63-residential-inventory-manifest.mjs':read('world63-residential-inventory-manifest.mjs')
}).map(([path,contents])=>({type:'ESModule',path,contents}));
const mf=new Miniflare({modules,compatibilityDate:'2025-04-01',d1Databases:{XILE_DB:'address-stage-isolated-fixture'},d1Persist:false,bindings:{WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_OWNER_UID:'fixture-owner',WORLD63_ADDRESS_ONLY_MODE:mode,WORLD63_ADDRESS_ONLY_CONFIG:config,WORLD63_ADDRESS_ONLY_SIGNER:signer}});
async function ddl(db,text){
 let statement='',trigger=false;
 for(let line of text.split('\n')){
  line=line.trim();if(!line||line.startsWith('--'))continue;
  if(!statement)trigger=/^CREATE TRIGGER\b/i.test(line);
  statement+=(statement?' ':'')+line;
  if((trigger?/(?:^|\s)END;$/i.test(line):line.endsWith(';'))){
   await db.prepare(statement).run();statement='';trigger=false;
  }
 }
 assert.equal(statement,'','DDL incomplete');
}
try{
 const db=await mf.getD1Database('XILE_DB');
 await ddl(db,`CREATE TABLE society_world(singleton,version,body);
CREATE TABLE society_receipts(actor,command,delta,request_id,version,world_ms);
CREATE TABLE society_entities(kind,entity_id,revision,body);
CREATE TABLE society_pop_members(epoch_id,epoch_at,current_json);
CREATE TABLE society_npc_economic_principals(epoch_id,epoch_at,actor_json);`);
 await ddl(db,read('world63-residential-unit-registration-candidate.sql'));
 await ddl(db,read('world63-address-inventory-current-frame-candidate.sql'));
 for(const sql of ["CREATE TABLE world63_initial_housing_batch_approval_v1(\n epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,approval_id TEXT NOT NULL,issuer_key_id TEXT NOT NULL,quota_plan_sha TEXT NOT NULL CHECK(length(quota_plan_sha)=64),geometry_proof_sha TEXT NOT NULL CHECK(length(geometry_proof_sha)=64),\n max_homes INTEGER NOT NULL CHECK(max_homes BETWEEN 1 AND 1000),max_people INTEGER NOT NULL CHECK(max_people BETWEEN max_homes AND 4*max_homes),\n issued_at INTEGER NOT NULL,expires_at INTEGER NOT NULL,registered_at INTEGER NOT NULL,\n scope_json TEXT NOT NULL CHECK(json_valid(scope_json)),signature_hex TEXT NOT NULL CHECK(length(signature_hex)=128),approval_hash TEXT NOT NULL CHECK(length(approval_hash)=64),\n CHECK(issued_at<=registered_at AND registered_at<expires_at AND expires_at-issued_at<=86400000),\n PRIMARY KEY(epoch_id,epoch_at,approval_id),UNIQUE(approval_hash)\n)","CREATE TABLE world63_initial_housing_batch_revocation_v1(\n epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,approval_id TEXT NOT NULL,revocation_receipt TEXT NOT NULL,revoked_at INTEGER NOT NULL,\n signature_hex TEXT NOT NULL CHECK(length(signature_hex)=128),PRIMARY KEY(epoch_id,epoch_at,approval_id),\n FOREIGN KEY(epoch_id,epoch_at,approval_id) REFERENCES world63_initial_housing_batch_approval_v1\n)","CREATE TRIGGER world63_residential_batch_registration_required_v1 BEFORE INSERT ON world63_residential_unit_registration_v1 BEGIN\n SELECT RAISE(ABORT,'residential_batch_not_authorized') WHERE NOT EXISTS(SELECT 1 FROM world63_initial_housing_batch_approval_v1 a,json_each(a.scope_json,'$.allowed') j\n WHERE a.epoch_id=NEW.epoch_id AND a.epoch_at=NEW.epoch_at AND a.approval_id=NEW.batch_approval_id AND a.geometry_proof_sha=NEW.catalogue_proof_sha AND NEW.registered_at>=a.issued_at AND NEW.registered_at<a.expires_at\n AND json_extract(j.value,'$.homeId')=NEW.home_id AND json_extract(j.value,'$.geometrySha')=NEW.geometry_sha AND json_extract(j.value,'$.district')=NEW.district AND NOT EXISTS(SELECT 1 FROM world63_initial_housing_batch_revocation_v1 v WHERE v.epoch_id=a.epoch_id AND v.epoch_at=a.epoch_at AND v.approval_id=a.approval_id));\nEND"])await db.prepare(sql).run();
 const head={format:2,now:pin.worldMs};
 if(world.worksType!==null&&world.worksType!==undefined)head.works=JSON.parse(world.works??'{}');
 if(world.developmentType!==null&&world.developmentType!==undefined)head.development=JSON.parse(world.development??'{}');
 await db.prepare('INSERT INTO society_world VALUES(1,?,?)').bind(pin.worldVersion,JSON.stringify(head)).run();
 await db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('','initial-national-world',0,pin.epochId,2,pin.epochAt).run();
 for(const f of JSON.parse(world.fronts)){
  const body={city:f.city,sector:f.sector,name:f.name,form:f.form,open:f.open,sealed:f.sealed,sites:f.sites};
  await db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').bind('firms',String(f.firm),pin.worldVersion,JSON.stringify(body)).run();
 }
 for(const [i,n] of [0,48].entries()){
  const r=rows[n];await db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').bind('people','synthetic-stage-'+i,pin.worldVersion,JSON.stringify({birthHome:{door:r.door,floor:r.floor}})).run();
 }
 const root='https://xn--fjqs1p.shop/api/world/world63/owner-address-inventory';
 const get=(suffix='',session='owner')=>mf.dispatchFetch(root+suffix,{headers:session?{'X-Fixture-Session':session}:{}});
 const post=(op,state,override={})=>mf.dispatchFetch(root,{method:'POST',headers:{'X-Fixture-Session':'owner','Origin':'https://xn--fjqs1p.shop','Sec-Fetch-Site':'same-origin','Content-Type':'application/json','X-Xile-Map-Mode':'national-63',...override},body:JSON.stringify({op,inspectionHash:state.inspectionHash,confirm:'register-addresses-only-no-occupancy'})});
 const advance=async()=>{const old=await db.prepare('SELECT version,body FROM society_world WHERE singleton=1').first(),body=JSON.parse(old.body);body.now+=1000;await db.batch([db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('','fixture-independent-world-event',0,'unrelated-'+(old.version+1),old.version+1,body.now),db.prepare('UPDATE society_world SET version=?,body=? WHERE singleton=1').bind(old.version+1,JSON.stringify(body))]);return old.version+1};
 const count=async table=>(await db.prepare('SELECT count(*) n FROM '+table).first()).n;
 assert.equal((await get('','')).status,401);assert.equal((await get('','ordinary')).status,403);
 assert.equal((await get('/page')).status,200);assert.equal((await get('/panel.js')).status,200);
 let response=await get();assert.equal(response.status,200);let state=await response.json();
 assert.equal(state.registered,0);assert.equal(state.approved,false);
 assert.equal((await post('activate-address-only',state,{'Origin':'https://invalid.example'})).status,403);
 assert.equal(await count('world63_address_inventory_approval_v1'),0);
 const activationFrame=await advance();let drifted=await (await get()).json();assert.equal(drifted.inspectionHash,state.inspectionHash);assert.equal(drifted.blocker,null);
 response=await post('activate-address-only',state);assert.equal(response.status,200,await response.clone().text());state=await response.json();
 assert.equal(state.approved,true);assert.equal(state.registered,0);
 const approval=await db.prepare('SELECT world_version,world_ms FROM world63_address_inventory_approval_v1').first();assert.equal(approval.world_version,pin.worldVersion);assert.equal(approval.world_ms,pin.worldMs);
 const oldGate=(await db.prepare("SELECT sql FROM sqlite_master WHERE type='trigger' AND name='world63_residential_batch_registration_required_v1'").first()).sql;
 assert.equal(sha(oldGate),'dcd05fbfea596b9f80ba02250c19804526618c5f56beee61631e48d01e8f7c7e');
 const oldFailure=await post('register-next-addresses',state);assert.equal(oldFailure.status,409);const oldFailureBody=await oldFailure.json();assert.equal(oldFailureBody.code,'registration-cas-or-existing-right');
 assert.equal(await count('world63_address_inventory_frame_v1'),1);assert.equal(await count('world63_address_inventory_group_v1'),1);assert.equal(await count('world63_residential_unit_registration_v1'),0);
 // Atomic DDL batch in isolated fixture only. Existing guard definitions
 // remain byte-identical. Never issue this batch against production here.
 const guards=async()=>JSON.stringify((await db.prepare("SELECT name,sql FROM sqlite_master WHERE type='trigger' AND name<>'world63_residential_batch_registration_required_v1' ORDER BY name").all()).results);
 const originalGuards=await guards();
 const apply=async file=>{const ddlText=read(file);const create=ddlText.slice(ddlText.indexOf('CREATE TRIGGER')).trim();
  await db.batch([db.prepare('DROP TRIGGER world63_residential_batch_registration_required_v1'),db.prepare(create)]);assert.equal(await guards(),originalGuards)};
 await apply('world63-address-inventory-batch-gate-candidate.sql');
 state=await (await get()).json();assert.equal(state.registered,0);assert.equal(state.blocker,null);
 const waves=[];let prior=null;const max=2;
 for(let i=0;i<max;i++){
  const start=performance.now(),before=state;
  response=await post('register-next-addresses',state);
  assert.equal(response.status,200,await response.clone().text());
  state=await response.json();assert.equal(state.registered-before.registered,2);
  const reads=Number(response.headers.get('X-Fixture-Reads')),writes=Number(response.headers.get('X-Fixture-Writes'));
  assert.ok(reads>0&&writes>0&&reads+writes<=40,'stage statement budget');
  waves.push({wave:i+1,registered:state.registered,d1Reads:reads,d1Writes:writes,wallMs:Math.round(performance.now()-start)});
  if(i===0){assert.equal((await post('register-next-addresses',before)).status,409);prior=JSON.stringify((await db.prepare('SELECT * FROM world63_residential_unit_registration_v1 ORDER BY home_id').all()).results);await advance();const fresh=await (await get()).json();assert.equal(fresh.inspectionHash,state.inspectionHash);assert.equal(fresh.blocker,null);}
  if(i===1){assert.equal(JSON.stringify((await db.prepare('SELECT * FROM world63_residential_unit_registration_v1 WHERE world_version=? ORDER BY home_id').bind(activationFrame).all()).results),prior);}
 }
 // Trigger-level ordinary initial-batch compatibility. These rows are
 // explicit synthetic fixtures; the actual HTTP signed-address flow above
 // already used the authentic packed registry and fresh Ed25519 signer.
 const registrations=(await db.prepare('SELECT * FROM world63_residential_unit_registration_v1 ORDER BY home_id').all()).results;
 const initialTemplate=registrations[0],latestFrame=(await db.prepare('SELECT * FROM world63_address_inventory_frame_v1 ORDER BY world_version DESC LIMIT 1').first());
 const freshRow=(label,batch='legacy-'+label)=>{const door='road-gate-fixture-'+label,now=Date.now();return {...initialTemplate,home_id:door+'#101',door_id:door,floor:1,room:'101',floor_key:door+':1',legacy_market_floor:2,district:'fixture-district',batch_approval_id:batch,world_version:latestFrame.world_version,issued_at:now-10,registered_at:now,expires_at:now+60000,grant_id:'fixture-grant-'+label,decision_receipt:'fixture-decision-'+label,grant_hash:sha(label)}};
 const insertRow=row=>{const names=Object.keys(row);return db.prepare('INSERT INTO world63_residential_unit_registration_v1 ('+names.join(',')+') VALUES('+names.map(()=>'?').join(',')+')').bind(...names.map(k=>row[k])).run()};
 const approveLegacy=async row=>{const allowed=[{homeId:row.home_id,geometrySha:row.geometry_sha,district:row.district}];
  await db.prepare('INSERT INTO world63_initial_housing_batch_approval_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(row.epoch_id,row.epoch_at,row.batch_approval_id,row.issuer_key_id,'0'.repeat(64),row.catalogue_proof_sha,1,1,row.issued_at,row.expires_at,row.registered_at,JSON.stringify({allowed}),'0'.repeat(128),sha(row.batch_approval_id)).run()};
 const reject=async row=>{await assert.rejects(()=>insertRow(row),/residential_batch_not_authorized|address_child_not_in_current_scope|address_child_typed_right_conflict|residential_world_or_epoch_changed|residential_existing_right_or_address/);};
 // Original ordinary approved/unauthorized, forged old-batch prefix.
 const ordinary=freshRow('ordinary');await approveLegacy(ordinary);await insertRow(ordinary);
 await reject(freshRow('missing-approval'));
 const fake=freshRow('fake','address-inventory-fake-legacy');await approveLegacy(fake);await reject(fake);
 const revoked=freshRow('revoked');await approveLegacy(revoked);await db.prepare('INSERT INTO world63_initial_housing_batch_revocation_v1 VALUES(?,?,?,?,?,?)').bind(revoked.epoch_id,revoked.epoch_at,revoked.batch_approval_id,'fixture-revoke',Date.now(),'0'.repeat(128)).run();await reject(revoked);
 const group=await db.prepare('SELECT entries_json FROM world63_address_inventory_group_v1 WHERE group_offset=0').first(),used=new Set(registrations.map(r=>r.home_id));
 const tuple=JSON.parse(group.entries_json).find(r=>!used.has(r[0]));assert.ok(tuple);
 const match=tuple[0].match(/^(.*)#([0-9]+)01$/),door=match[1],floor=Number(match[2]),p=freshRow('pending',scope.approvalId);
 const pending={...p,home_id:tuple[0],door_id:door,floor,room:String(floor)+'01',floor_key:door+':'+floor,legacy_market_floor:floor===1?2:1,geometry_sha:tuple[1],verified_sleeping_places:tuple[2],grant_id:'address-reg-'+sha('isolated-pending'),decision_receipt:'address-decision-'+sha('isolated-pending'),issued_at:Math.max(p.issued_at,latestFrame.verified_at),expires_at:Math.min(p.expires_at,scope.expiresAt)};
 // Exact scope but wrong frame/catalogue and unauthorized address each deny.
 await reject({...pending,world_version:latestFrame.world_version-1});
 await reject({...pending,catalogue_proof_sha:'1'.repeat(64)});
 const outside=freshRow('outside',scope.approvalId);await reject({...outside,grant_id:'address-reg-'+sha('outside'),decision_receipt:'address-decision-'+sha('outside')});
 await db.prepare('INSERT INTO society_npc_economic_principals VALUES(?,?,?)').bind(pin.epochId,pin.epochAt,JSON.stringify({lease:{home:pending.home_id}})).run();await reject(pending);
 assert.equal((await db.prepare('SELECT count(*) n FROM world63_residential_unit_registration_v1 WHERE batch_approval_id=?').bind(scope.approvalId).first()).n,4);
 // Rollback restores exact old gate and retains all already committed rows.
 const beforeRollback=JSON.stringify((await db.prepare('SELECT * FROM world63_residential_unit_registration_v1 ORDER BY home_id').all()).results);
 await apply('world63-address-inventory-batch-gate-rollback.sql');
 assert.equal((await db.prepare("SELECT sql FROM sqlite_master WHERE type='trigger' AND name='world63_residential_batch_registration_required_v1'").first()).sql,oldGate);
 assert.equal(JSON.stringify((await db.prepare('SELECT * FROM world63_residential_unit_registration_v1 ORDER BY home_id').all()).results),beforeRollback);
 assert.equal(await count('world63_residential_family_assignment_v1'),0);
 console.log(JSON.stringify({pass:true,execution:'actual Miniflare Workerd + fresh isolated D1 exact historical gate',oldGateBlocked:true,registeredAddresses:4,ordinaryApproved:1,ordinaryMissingDenied:true,forgedPrefixDenied:true,revokedDenied:true,wrongFrameDenied:true,wrongCatalogueDenied:true,outsideDenied:true,typedRightDenied:true,unchangedOtherGuards:true,rollbackRecordsPreserved:true,assignments:0,waves,productionWrites:0}));
}finally{await mf.dispose()}
