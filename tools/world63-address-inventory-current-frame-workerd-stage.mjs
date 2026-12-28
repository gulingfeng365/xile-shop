// Local-only Workerd / Miniflare D1 stage. No Cloudflare API, deployment, production
// bindings or database persistence. A fixture-only Ed25519 key exists only in memory.
// Usage: node tools/world63-address-inventory-current-frame-workerd-stage.mjs public-fixture.json [--all-first-group]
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
 let frameReadCount=0;
 const wrap=s=>({bind(...a){return wrap(s.bind(...a))},first(...a){calls.read++;return s.first(...a)},all(...a){calls.read++;return s.all(...a)},run(...a){calls.write++;return s.run(...a)}});
 return {prepare(q){if(fault==='read-group'&&q.startsWith('SELECT * FROM world63_address_inventory_group_v1'))throw Error('D1_ERROR: synthetic-private-text-never-return');if(q.startsWith('SELECT * FROM world63_address_inventory_frame_v1')){frameReadCount++;if(fault==='read-frame')throw new TypeError('synthetic-private-text-never-return');if(fault==='frame-read-after'&&frameReadCount===2)throw Error('D1_ERROR: synthetic-private-text-never-return')}
  if(q.startsWith('INSERT INTO world63_address_inventory_frame_v1')&&['frame-insert','frame-read-after'].includes(fault))throw Error('D1_ERROR: address_frame_scope_or_geometry_changed synthetic-private-text-never-return');return wrap(db.prepare(q))},batch(){throw Error('fixture prohibits assignment/batch write')}};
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
 for(const [fault,code] of [['read-group','registration-unavailable-read-group-database'],['read-frame','registration-unavailable-save-frame-read-before-type'],['frame-insert','registration-unavailable-save-frame-insert-frame-guard'],['frame-read-after','registration-unavailable-save-frame-read-after-database-after-insert-frame-guard']]){
  const failure=await post('register-next-addresses',state,{'X-Fixture-Fault':fault});assert.equal(failure.status,409);const raw=await failure.text();assert.equal(JSON.parse(raw).code,code);assert(!raw.includes('synthetic-private-text'));assert.equal(await count('world63_address_inventory_group_v1'),0);assert.equal(await count('world63_address_inventory_frame_v1'),0);assert.equal(await count('world63_residential_unit_registration_v1'),0);
 }
 const waves=[];let prior=null;const max=process.argv.includes('--all-first-group')?31:2;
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
 // Same-version mutation, then a typed-right conflict at the next pending address.
 if(max===2){
  const clean=await db.prepare('SELECT body FROM society_world WHERE singleton=1').first(),changed=JSON.parse(clean.body);changed.works={...changed.works,'fixture-unrelated-geometry':{changed:true}};
  await db.prepare('UPDATE society_world SET body=? WHERE singleton=1').bind(JSON.stringify(changed)).run();
  assert.equal((await post('register-next-addresses',state)).status,409);assert.equal((await (await get()).json()).blocker,'current-frame-or-geometry-unverified');assert.equal(await count('world63_residential_unit_registration_v1'),4);
  await db.prepare('UPDATE society_world SET body=? WHERE singleton=1').bind(clean.body).run();await advance();state=await (await get()).json();assert.equal(state.blocker,null);
  const group=await db.prepare('SELECT entries_json FROM world63_address_inventory_group_v1 WHERE group_offset=0').first();
  const registered=new Set((await db.prepare('SELECT home_id FROM world63_residential_unit_registration_v1').all()).results.map(r=>r.home_id));
  const pending=JSON.parse(group.entries_json).find(r=>!registered.has(r[0]));
  assert.ok(pending&&typeof pending[0]==='string');
  await db.prepare('INSERT INTO society_npc_economic_principals VALUES(?,?,?)').bind(pin.epochId,pin.epochAt,JSON.stringify({lease:{home:pending[0]}})).run();
  assert.equal((await post('register-next-addresses',state)).status,409);
  assert.equal(await count('world63_residential_unit_registration_v1'),4);
 }
 assert.equal(await count('world63_residential_unit_registration_v1'),max*2);
 assert.equal(await count('world63_residential_family_assignment_v1'),0);
 console.log(JSON.stringify({pass:true,execution:'actual Miniflare Workerd + fresh isolated D1',authFixture:true,scopeHomes:manifest.clearCandidates,registered:max*2,assignments:0,waves,activationFrame,anchoredApprovalVersion:approval.world_version,independentCommits:max===2?3:2,oldReceiptsPreserved:true,geometryAndRightsDenials:max===2,boundedFaultInjection:true,productionWrites:0,productionCPUVerified:false}));
}finally{await mf.dispose()}
