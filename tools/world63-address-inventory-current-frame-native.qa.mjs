import assert from 'node:assert/strict';import vm from 'node:vm';import {DatabaseSync} from 'node:sqlite';import {gunzipSync} from 'node:zlib';import {createHash} from 'node:crypto';
const hash=s=>createHash('sha256').update(s).digest('hex');
export async function testAddressCurrentFrame(x){
 const compiler=await import('data:text/javascript,'+encodeURIComponent(x.composer));
 const housing=gunzipSync(Buffer.from(x.housingGzip,'base64')).toString();assert.equal(hash(housing),x.manifest.packedSha);
 const hs=new vm.SourceTextModule(compiler.patchHousingServices(housing));await hs.link(()=>{throw Error('unexpected import')});await hs.evaluate();
 const services=hs.namespace.createAddressInventoryServices({}, {}, {});
 assert.deepEqual(Object.keys(services).sort(),['createRegistryOwner','openCatalogue','readWorldGeometry','registrationGrantBytes','registryAuthority','verifyGeometry'].sort());
 let entrySrc=compiler.buildAddressRuntimeSource(x.catalog,x.manifest);
 entrySrc=entrySrc.replace('const manifest=',"import {readAddressInventoryFrameWitness,addressInventoryCurrentFrameAuthority} from './world63-address-inventory-current-frame.mjs';\nconst manifest=");
 entrySrc=entrySrc.replace('({authorize,services})','({authorize,services,now})').replace(' const rawCatalogue=await catalogueRaw();',' const readFrameWitness=(db,scope)=>readAddressInventoryFrameWitness(db,scope,addressInventoryCurrentFrameAuthority);\n const rawCatalogue=await catalogueRaw();');
 entrySrc=entrySrc.replace('createAddressInventoryControl({authorize,manifest,rawCatalogue,scopeBytes','createAddressInventoryControl({authorize,manifest,rawCatalogue,now,readFrameWitness,scopeBytes').replace('createAddressInventoryOwner({...opts,catalogue','createAddressInventoryOwner({...opts,readFrameWitness,catalogue');
 const graph={'./world63-address-inventory-runtime.mjs':entrySrc,'./world63-address-inventory-control.mjs':x.control,'./world63-address-inventory-owner-core.mjs':x.owner,'./world63-address-inventory-current-frame.mjs':x.frame,'./world63-residential-inventory-preflight-core.mjs':x.preflight,'./world63-residential-inventory-manifest.mjs':x.review};
 const mods=new Map(Object.entries(graph).map(([k,v])=>[k,new vm.SourceTextModule(v,{identifier:k})]));
 const entry=mods.get('./world63-address-inventory-runtime.mjs');await entry.link(spec=>{if(!mods.has(spec))throw Error('unexpected import '+spec);return mods.get(spec)});await entry.evaluate();
 const authorize=async request=>request.headers.get('X-Fixture-Session')==='owner'?'fixture-owner':request.headers.get('X-Fixture-Session')==='ordinary'?'fixture-player':null;
 let ownerNow=Date.now();const runtime=await entry.namespace.createAddressInventoryRuntime({authorize,services,now:()=>ownerNow});
 const raw=gunzipSync(Buffer.from(x.catalog,'base64')).toString(),cat=await services.openCatalogue(raw),pin=x.manifest.pin;
 const rows=JSON.parse(raw).rows.map(([door,legacyMarketUnit,city,district,floor])=>({door,floor,city,homeId:door+'#'+floor+'01'})).sort((a,b)=>a.city-b.city||a.door.localeCompare(b.door)||a.floor-b.floor);
 // Derive the exact three blocked PHYSICAL addresses from immutable group
 // digests, with no read of real residents, leases or other private records.
 const blocked=[];
 for(const g of x.manifest.groups.filter(g=>g.candidateCount!==g.count)){
  const list=await Promise.all(rows.slice(g.offset,g.offset+g.count).map(async r=>{const q=await cat.get(r.homeId);return [q.homeId,q.geometrySha,1]}));
  const diff=g.count-g.candidateCount;let found=null;
  if(diff===1){for(let i=0;i<list.length;i++)if(hash(JSON.stringify(list.filter((_,j)=>j!==i)))===g.candidateDigest)found=[i]}
  else if(diff===2){for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++)if(hash(JSON.stringify(list.filter((_,k)=>k!==i&&k!==j)))===g.candidateDigest)found=[i,j]}
  assert.ok(found);blocked.push(...found.map(i=>list[i][0]));
 }
 assert.equal(blocked.length,3);
 const db=new DatabaseSync(':memory:');db.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE society_world(singleton,version,body);CREATE TABLE society_receipts(actor,command,delta,request_id,version,world_ms);
 CREATE TABLE society_entities(kind,entity_id,revision,body);CREATE TABLE society_pop_members(epoch_id,epoch_at,current_json);
 CREATE TABLE society_npc_economic_principals(epoch_id,epoch_at,actor_json);`);db.exec(x.registryDDL);db.exec(x.addressDDL);
 const world={format:2,now:pin.worldMs};if(x.world.worksType!==null&&x.world.worksType!==undefined)world.works=JSON.parse(x.world.works??'{}');if(x.world.developmentType!==null&&x.world.developmentType!==undefined)world.development=JSON.parse(x.world.development??'{}');
 db.prepare('INSERT INTO society_world VALUES(1,?,?)').run(pin.worldVersion,JSON.stringify(world));db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('','initial-national-world',0,pin.epochId,2,pin.epochAt);
 for(const f of JSON.parse(x.world.fronts)){const body={city:f.city,sector:f.sector,name:f.name,form:f.form,open:f.open,sealed:f.sealed,sites:f.sites};db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('firms',String(f.firm),pin.worldVersion,JSON.stringify(body))}
 for(let i=0;i<blocked.length;i++){const r=await cat.get(blocked[i]);db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('people','synthetic-'+i,pin.worldVersion,JSON.stringify({birthHome:{door:r.door,floor:r.floor}}))}
 let reads=0,writes=0,inject=null,commits=0;
 const head=()=>db.prepare('SELECT version,body FROM society_world').get();
 const advance=()=>{const h=head(),b=JSON.parse(h.body);b.now+=1000;db.exec('BEGIN IMMEDIATE');try{db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('','fixture-independent-world-event',0,'unrelated-event-'+(h.version+1),h.version+1,b.now);db.prepare('UPDATE society_world SET version=?,body=?').run(h.version+1,JSON.stringify(b));db.exec('COMMIT');commits++}catch(e){db.exec('ROLLBACK');throw e}};
 const api={prepare(sql){return {first:async()=>{reads++;return db.prepare(sql).get()},all:async()=>{reads++;return {results:db.prepare(sql).all()}},bind(...args){return {first:async()=>{reads++;return db.prepare(sql).get(...args)},all:async()=>{reads++;return {results:db.prepare(sql).all(...args)}},run:async()=>{writes++;if(inject&&sql.startsWith('INSERT INTO world63_residential_unit_registration_v1(')){const f=inject;inject=null;f(args)}return db.prepare(sql).run(...args)}}}}},batch:async()=>{throw Error('no assignment or db batch')}};
 const env={XILE_DB:api,XILE_OWNER_UID:'fixture-owner',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_ADDRESS_ONLY_MODE:'owner-approved-address-inventory-v1'};
 const geometry=await services.readWorldGeometry(env,pin);assert.equal(geometry?.geometryDigest,x.manifest.geometryDigest);
 const key=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']),wrongKey=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
 const toHex=x=>Buffer.from(x).toString('hex'),ownerCore=mods.get('./world63-address-inventory-owner-core.mjs').namespace;
 const scope={domain:'world63-address-only-inventory-approval-v2',framePolicy:'same-epoch-geometry-monotone-v1',basis:'formal-address-registration-only',approvalId:'address-inventory-current-frame-fixture',issuerKeyId:'fixture-key',manifestSha:x.manifest.manifestSha,catalogueProofSha:x.manifest.catalogueSha,geometryDigest:x.manifest.geometryDigest,packedSha:x.manifest.packedSha,...pin,maxHomes:5743,groupCount:90,issuedAt:ownerNow-1000,expiresAt:ownerNow+600000};
 const signature=async s=>toHex(await crypto.subtle.sign('Ed25519',key.privateKey,ownerCore.addressInventoryScopeBytes(s)));
 const config={mode:env.WORLD63_ADDRESS_ONLY_MODE,scope,scopeSignatureHex:await signature(scope),issuerPublicKeyRawHex:toHex(await crypto.subtle.exportKey('raw',key.publicKey))};
 env.WORLD63_ADDRESS_ONLY_CONFIG=JSON.stringify(config);env.WORLD63_ADDRESS_ONLY_SIGNER=toHex(await crypto.subtle.exportKey('pkcs8',key.privateKey));
 const root='https://xn--fjqs1p.shop/api/world/world63/owner-address-inventory';
 const get=(session='owner',e=env)=>runtime.fetch(new Request(root,{headers:session?{'X-Fixture-Session':session}:{}}),e);
 const post=(op,state,e=env)=>runtime.fetch(new Request(root,{method:'POST',headers:{'X-Fixture-Session':'owner','Origin':'https://xn--fjqs1p.shop','Sec-Fetch-Site':'same-origin','Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},body:JSON.stringify({op,inspectionHash:state.inspectionHash,confirm:'register-addresses-only-no-occupancy'})}),e);
 const count=t=>db.prepare('SELECT count(*) n FROM '+t).get().n,regCount=()=>count('world63_residential_unit_registration_v1');
 const status=async()=>{let r=await get();assert.equal(r.status,200,JSON.stringify(await r.clone().json()));return r.json()};
 const must=async(op,state)=>{let rb=reads,wb=writes,r=await post(op,state);assert.equal(r.status,200,JSON.stringify(await r.clone().json()));let v=await r.json();console.log(op,JSON.stringify({registered:v.registered,readCalls:reads-rb,writeCalls:writes-wb}));assert(reads-rb+writes-wb<=50,'per-wave D1 adapter limit');return v};
 try{
  const v1={...scope,domain:'world63-address-only-inventory-approval-v1'};delete v1.framePolicy;
  assert.equal((await get('owner',{...env,WORLD63_ADDRESS_ONLY_CONFIG:JSON.stringify({...config,scope:v1,scopeSignatureHex:await signature(v1)})})).status,403);
  assert.equal((await get('')).status,401);assert.equal((await get('ordinary')).status,403);
  let v=await status();assert.equal(v.blocker,null);assert.equal(v.approved,false);assert.equal((await post('register-next-addresses',v)).status,409);
  const wrong={...env,WORLD63_ADDRESS_ONLY_SIGNER:toHex(await crypto.subtle.exportKey('pkcs8',wrongKey.privateKey))};assert.equal((await post('activate-address-only',v,wrong)).status,503);
  v=await must('activate-address-only',v);v=await must('register-next-addresses',v);assert.equal(v.registered,2);
  const prior=JSON.stringify(db.prepare('SELECT * FROM world63_residential_unit_registration_v1 ORDER BY home_id').all());
  const oldHash=v.inspectionHash;advance();const fresh=await status();assert.equal(fresh.blocker,null);assert.equal(fresh.inspectionHash,oldHash);
  v=await must('register-next-addresses',v);assert.equal(v.registered,4);assert.equal(v.nextOffset,0);
  assert.equal(JSON.stringify(db.prepare('SELECT * FROM world63_residential_unit_registration_v1 WHERE world_version=? ORDER BY home_id').all(pin.worldVersion)),prior);
  assert.deepEqual(db.prepare('SELECT world_version,count(*) n FROM world63_residential_unit_registration_v1 GROUP BY world_version ORDER BY world_version').all().map(r=>[r.world_version,r.n]),[[pin.worldVersion,2],[pin.worldVersion+1,2]]);
  assert.equal((await post('register-next-addresses',fresh)).status,409);assert.equal(regCount(),4);
  inject=()=>advance();let r=await post('register-next-addresses',v);assert.equal(r.status,409,JSON.stringify(await r.clone().json()));assert.equal(regCount(),4);
  v=await status();assert.equal(v.blocker,null);v=await must('register-next-addresses',v);assert.equal(regCount(),6);
  const clean=head().body;inject=()=>{const b=JSON.parse(clean);b.works={...b.works,'fixture-unrelated-geometry':{changed:true}};db.prepare('UPDATE society_world SET body=?').run(JSON.stringify(b))};
  r=await post('register-next-addresses',v);assert.equal(r.status,409,JSON.stringify(await r.clone().json()));assert.equal(regCount(),6);assert.equal((await status()).blocker,'current-frame-or-geometry-unverified');
  db.prepare('UPDATE society_world SET body=?').run(clean);advance();v=await status();assert.equal(v.blocker,null);
  inject=args=>db.prepare('INSERT INTO society_npc_economic_principals VALUES(?,?,?)').run(pin.epochId,pin.epochAt,JSON.stringify({lease:{home:args[2]}}));
  r=await post('register-next-addresses',v);assert.equal(r.status,409,JSON.stringify(await r.clone().json()));assert.equal(regCount(),6);
  v=await status();r=await post('register-next-addresses',v);assert.equal(r.status,409);assert.equal(regCount(),6);
  db.exec('DELETE FROM society_npc_economic_principals');advance();v=await status();v=await must('register-next-addresses',v);assert.equal(regCount(),8);
  // Additional same-frame waves prove historical receipt verification does
  // not create per-receipt D1 calls as the group fills.
  for(let i=0;i<2;i++)v=await must('register-next-addresses',v);assert.equal(regCount(),12);
  // Same epoch but regression of canonical world frame must not reopen an
  // earlier valid scope/frame. Inspect only, then restore isolated fixture.
  const high=head(),b=JSON.parse(high.body);b.now-=1000;db.prepare('UPDATE society_world SET version=?,body=?').run(high.version-1,JSON.stringify(b));assert.equal((await status()).blocker,'historical-frame-conflict');db.prepare('UPDATE society_world SET version=?,body=?').run(high.version,high.body);
  const realNow=ownerNow;ownerNow=scope.expiresAt;assert.equal((await get()).status,403);assert.equal((await post('register-next-addresses',v)).status,403);assert.equal(regCount(),12);ownerNow=realNow;
  const revoke={domain:'world63-address-inventory-revocation-v1',epochId:scope.epochId,epochAt:scope.epochAt,approvalId:scope.approvalId,issuerKeyId:scope.issuerKeyId,revokedAt:ownerNow,reason:'isolated fixture revoke'};
  db.prepare('INSERT INTO world63_address_inventory_revocation_v1 VALUES(?,?,?,?,?,?,?)').run(scope.epochId,scope.epochAt,scope.approvalId,scope.issuerKeyId,ownerNow,JSON.stringify(revoke),await signature(revoke));
  assert.equal((await status()).blocker,'scope-revoked');assert.equal((await post('register-next-addresses',v)).status,409);assert.equal(regCount(),12);
  assert.equal(count('world63_residential_family_assignment_v1'),0);assert.equal(count('world63_address_inventory_approval_v1'),1);
  assert.equal(db.prepare('SELECT count(DISTINCT home_id) n FROM world63_residential_unit_registration_v1').get().n,12);
  assert.equal(JSON.stringify(db.prepare('SELECT * FROM world63_residential_unit_registration_v1 WHERE world_version=? ORDER BY home_id').all(pin.worldVersion)),prior);
  console.log(JSON.stringify({pass:true,oldV1Rejected:true,actualPackedSha:x.manifest.packedSha,manifest:x.manifest.manifestSha,registrationRows:regCount(),frameRows:count('world63_address_inventory_frame_v1'),assignments:0,independentWorldCommits:commits,actualGeometryDigest:x.manifest.geometryDigest,oldReceiptsPreserved:true}));
 }finally{db.close()}
}

import {readFileSync} from 'node:fs';import {gzipSync} from 'node:zlib';
const [housingPath,fixturePath]=process.argv.slice(2);if(!housingPath||!fixturePath)throw Error('exact R833 housing artifact and public geometry fixture required');
const read=p=>readFileSync(new URL('../development/society/'+p,import.meta.url),'utf8');
const publicFixture=JSON.parse(readFileSync(fixturePath,'utf8'));
await testAddressCurrentFrame({housingGzip:gzipSync(readFileSync(housingPath)).toString('base64'),composer:readFileSync(new URL('./world63-address-inventory-release-packed.mjs',import.meta.url),'utf8'),catalog:read('residential-registration/evidence/geometry-candidates.json.gz.b64').trim(),manifest:JSON.parse(read('residential-registration/evidence/address-only-inventory-manifest-r833.json')),control:read('world63-address-inventory-control.mjs'),owner:read('world63-address-inventory-owner-core.mjs'),frame:read('world63-address-inventory-current-frame.mjs'),preflight:read('world63-residential-inventory-preflight-core.mjs'),review:read('world63-residential-inventory-manifest.mjs'),registryDDL:read('world63-residential-unit-registration-candidate.sql'),addressDDL:read('world63-address-inventory-current-frame-candidate.sql'),world:publicFixture.world??publicFixture.row??publicFixture});
