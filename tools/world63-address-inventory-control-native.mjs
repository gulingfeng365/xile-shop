import assert from 'node:assert/strict';import vm from 'node:vm';import {DatabaseSync} from 'node:sqlite';import {gunzipSync} from 'node:zlib';import {readFileSync} from 'node:fs';
let buf='';for await(const c of process.stdin)buf+=c;const input=JSON.parse(buf.replace(/[\r\n]/g,''));
const read=p=>readFileSync(new URL('../development/society/'+p,import.meta.url),'utf8');
const x={...input,composer:readFileSync(new URL('./world63-address-inventory-release-packed.mjs',import.meta.url),'utf8'),catalog:read('residential-registration/evidence/geometry-candidates.json.gz.b64'),manifest:JSON.parse(read('residential-registration/evidence/address-only-inventory-manifest-r829.json')),control:read('world63-address-inventory-control.mjs'),owner:read('world63-address-inventory-owner-core.mjs'),preflight:read('world63-residential-inventory-preflight-core.mjs'),review:read('world63-residential-inventory-manifest.mjs'),registryDDL:read('world63-residential-unit-registration-candidate.sql'),addressDDL:read('world63-address-inventory-owner-candidate.sql')};
const compiler=await import('data:text/javascript,'+encodeURIComponent(x.composer));
const hs=new vm.SourceTextModule(compiler.patchHousingServices(x.housing));await hs.link(()=>{throw Error('unexpected import')});await hs.evaluate();
const services=hs.namespace.createAddressInventoryServices({}, {}, {});
assert.deepEqual(Object.keys(services).sort(),['createRegistryOwner','openCatalogue','readWorldGeometry','registrationGrantBytes','registryAuthority','verifyGeometry'].sort());
const graph={
 './world63-address-inventory-runtime.mjs':compiler.buildAddressRuntimeSource(x.catalog,x.manifest),
 './world63-address-inventory-control.mjs':x.control,
 './world63-address-inventory-owner-core.mjs':x.owner,
 './world63-residential-inventory-preflight-core.mjs':x.preflight,
 './world63-residential-inventory-manifest.mjs':x.review};
const mods=new Map(Object.entries(graph).map(([k,v])=>[k,new vm.SourceTextModule(v,{identifier:k})]));
const entry=mods.get('./world63-address-inventory-runtime.mjs');await entry.link(spec=>{if(!mods.has(spec))throw Error('unexpected import '+spec);return mods.get(spec)});await entry.evaluate();
const authorize=async request=>request.headers.get('X-Fixture-Session')==='owner'?'fixture-owner':request.headers.get('X-Fixture-Session')==='ordinary'?'fixture-player':null;
const runtime=await entry.namespace.createAddressInventoryRuntime({authorize,services});
const raw=gunzipSync(Buffer.from(x.catalog,'base64')).toString(),cat=await services.openCatalogue(raw);const pin=x.manifest.pin;
const db=new DatabaseSync(':memory:');db.exec(`PRAGMA foreign_keys=ON;
CREATE TABLE society_world(singleton,version,body);CREATE TABLE society_receipts(actor,command,delta,request_id,version,world_ms);
CREATE TABLE society_entities(kind,entity_id,revision,body);
CREATE TABLE society_pop_members(epoch_id,epoch_at,current_json);CREATE TABLE society_npc_economic_principals(epoch_id,epoch_at,actor_json);
`);db.exec(x.registryDDL);db.exec(x.addressDDL);
const world={format:2,now:pin.worldMs};if(x.world.worksType!==null&&x.world.worksType!==undefined)world.works=JSON.parse(x.world.works??'{}');if(x.world.developmentType!==null&&x.world.developmentType!==undefined)world.development=JSON.parse(x.world.development??'{}');
db.prepare('INSERT INTO society_world VALUES(1,?,?)').run(pin.worldVersion,JSON.stringify(world));db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('','initial-national-world',0,pin.epochId,2,pin.epochAt);
for(const f of JSON.parse(x.world.fronts)){const body={city:f.city,sector:f.sector,name:f.name,form:f.form,open:f.open,sealed:f.sealed,sites:f.sites};db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('firms',String(f.firm),pin.worldVersion,JSON.stringify(body))}
for(let i=0;i<x.blocked.length;i++){const r=await cat.get(x.blocked[i]);db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('people','synthetic-'+i,pin.worldVersion,JSON.stringify({birthHome:{door:r.door,floor:r.floor}}))}
let reads=0,writes=0;const api={prepare(sql){return {first:async()=>{reads++;return db.prepare(sql).get()},all:async()=>{reads++;return {results:db.prepare(sql).all()}},bind(...args){return {first:async()=>{reads++;return db.prepare(sql).get(...args)},all:async()=>{reads++;return {results:db.prepare(sql).all(...args)}},run:async()=>{writes++;return db.prepare(sql).run(...args)}}}}},batch:async()=>{throw Error('no assignment or db batch')}};
const env={XILE_DB:api,XILE_OWNER_UID:'fixture-owner',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_ADDRESS_ONLY_MODE:'owner-approved-address-inventory-v1'};
const geometry=await services.readWorldGeometry(env,pin);assert.equal(geometry?.geometryDigest,x.manifest.geometryDigest,'actual packed geometry digest preserved in public fixture');
const key=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);const wrongKey=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
const toHex=x=>Array.from(new Uint8Array(x),b=>b.toString(16).padStart(2,'0')).join('');
const ownerCore=mods.get('./world63-address-inventory-owner-core.mjs').namespace;
const scope={domain:'world63-address-only-inventory-approval-v1',basis:'formal-address-registration-only',approvalId:'address-inventory-http-fixture',issuerKeyId:'fixture-http-key',manifestSha:x.manifest.manifestSha,catalogueProofSha:x.manifest.catalogueSha,geometryDigest:x.manifest.geometryDigest,packedSha:x.manifest.packedSha,...pin,maxHomes:5743,groupCount:90,issuedAt:Date.now()-1000,expiresAt:Date.now()+600000};
const scopeSignatureHex=toHex(await crypto.subtle.sign('Ed25519',key.privateKey,ownerCore.addressInventoryScopeBytes(scope)));
const config={mode:env.WORLD63_ADDRESS_ONLY_MODE,scope,scopeSignatureHex,issuerPublicKeyRawHex:toHex(await crypto.subtle.exportKey('raw',key.publicKey))};
env.WORLD63_ADDRESS_ONLY_CONFIG=JSON.stringify(config);env.WORLD63_ADDRESS_ONLY_SIGNER=toHex(await crypto.subtle.exportKey('pkcs8',key.privateKey));
const root='https://xn--fjqs1p.shop/api/world/world63/owner-address-inventory';
const get=(path='',session='owner',e=env)=>runtime.fetch(new Request(root+path,{headers:session?{'X-Fixture-Session':session}:{}}),e);
const post=(op,state,extra={},heads={},e=env)=>runtime.fetch(new Request(root,{method:'POST',headers:{'X-Fixture-Session':'owner','Origin':'https://xn--fjqs1p.shop','Sec-Fetch-Site':'same-origin','Content-Type':'application/json','X-Xile-Map-Mode':'national-63',...heads},body:JSON.stringify({op,inspectionHash:state.inspectionHash,confirm:'register-addresses-only-no-occupancy',...extra})}),e);
const count=t=>db.prepare('SELECT count(*) n FROM '+t).get().n;
const status=async()=>{let r=await get();assert.equal(r.status,200);return r.json()};
let groups=[];
try{
 assert.equal((await get('','owner',{...env,WORLD63_ADDRESS_ONLY_MODE:'disabled'})).status,404);
 assert.equal((await get('','owner',{...env,WORLD63_ADDRESS_ONLY_SIGNER:undefined})).status,404);
 assert.equal((await get('','')).status,401);assert.equal((await get('','ordinary')).status,403);
 assert.equal((await get('?bad=1')).status,404);
 assert.equal((await get('','owner',{...env,WORLD63_ADDRESS_ONLY_CONFIG:JSON.stringify({...config,scopeSignatureHex:'0'.repeat(128)})})).status,403);
 const page=await get('/page');assert.equal(page.status,200);assert((await page.text()).includes('按已签署范围开始或继续登记'));
 const panel=await get('/panel.js');assert.equal(panel.status,200);new vm.Script(await panel.text());assert(panel.headers.get('Cache-Control').includes('no-store'));
 const original=hs.namespace.createInitialHousingRuntime({}, {}, {authorize});
 const old=await original.fetch(new Request('https://xn--fjqs1p.shop/api/world/world63/owner-initial-housing/page'),env);assert.equal(old.status,404); // unchanged old default disabled
 let v=await status();assert.equal(v.registered,0);assert.equal(v.approved,false);assert.equal(count('world63_address_inventory_approval_v1'),0);
 assert.equal((await post('activate-address-only',v,{}, {'Origin':'https://wrong.example'})).status,403);
 assert.equal((await post('activate-address-only',v,{confirm:'allocate'})).status,400);
 assert.equal((await post('activate-address-only',v,{extra:true})).status,400);
 assert.equal((await post('register-next-addresses',v)).status,409);
 const wrongEnv={...env,WORLD63_ADDRESS_ONLY_SIGNER:toHex(await crypto.subtle.exportKey('pkcs8',wrongKey.privateKey))};
 assert.equal((await post('activate-address-only',v,{}, {},wrongEnv)).status,503);assert.equal(count('world63_address_inventory_approval_v1'),0);
 let r=await post('activate-address-only',v);assert.equal(r.status,200);v=await r.json();assert(v.approved);assert.equal(v.registered,0);assert.equal(count('world63_address_inventory_approval_v1'),1);
 let stale=v;
 for(let i=0;i<31;i++){
  let rb=reads,wb=writes;
  r=await post('register-next-addresses',v);assert.equal(r.status,200,JSON.stringify(await r.clone().json()));const w=await r.json();assert(w.registered-v.registered>0&&w.registered-v.registered<=2);groups.push({step:i+1,registered:w.registered,readCalls:reads-rb,writeCalls:writes-wb});
  if(i===0){assert.equal((await post('register-next-addresses',stale)).status,409);assert.equal((await status()).registered,w.registered)}
  v=w;
 }
 assert.equal(v.registered,62);assert.equal(v.nextOffset,64);assert.equal(count('world63_residential_unit_registration_v1'),62);assert.equal(count('world63_residential_family_assignment_v1'),0);
 db.prepare('UPDATE society_world SET version=?').run(pin.worldVersion+1);const changed=await status();assert.equal(changed.blocker,'world-pin-changed');assert.equal((await post('register-next-addresses',changed)).status,409);assert.equal(count('world63_residential_unit_registration_v1'),62);
 console.log(JSON.stringify({pass:true,actualPackedServices:true,actualPackedGeometry:true,actualOriginalRegistryDDL:true,actualProtectedHttpRequests:true,actualPanelSyntax:true,oldOwnerDefault404Preserved:true,normalAuthFixture:true,registrationCount:62,assignmentCount:0,groups,zeroPublicRoutes:true,fixtureSigner:true}));
}finally{db.close()}
