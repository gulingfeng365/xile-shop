import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
let text='';for await(const ch of process.stdin)text+=ch;const input=JSON.parse(text.replace(/[\r\n]/g,''));
const read=p=>readFileSync(new URL('../development/society/'+p,import.meta.url),'utf8');
const x={...input,registrySource:read('world63-residential-unit-registration.mjs'),registryDDL:read('world63-residential-unit-registration-candidate.sql'),
 addressDDL:read('world63-address-inventory-owner-candidate.sql'),addressOwnerSource:read('world63-address-inventory-owner-core.mjs'),preflightSource:read('world63-residential-inventory-preflight-core.mjs'),manifestSource:read('world63-residential-inventory-manifest.mjs'),
 catalog:read('residential-registration/evidence/geometry-candidates.json.gz.b64'),manifest:JSON.parse(read('residential-registration/evidence/address-only-inventory-manifest-r833.json'))};
const load=src=>import('data:text/javascript,'+encodeURIComponent(src));
const originalImportsUnused=`const P=Symbol('fixture-assignment-unused'),readFormalPopMember=async()=>null,formalPopEventProofDescriptor=async()=>null,urbanQuotaAuthority=Symbol('fixture-quota-unused'),urbanQuotaPlanSha='fixture-unused';\n`;
const original=x.registrySource.replace(/^import .*?;\n/gm,'');
const registry=await load(originalImportsUnused+original);
const core=await load(x.addressOwnerSource), pre=await load(x.preflightSource), review=await load(x.manifestSource);
const rawCatalogue=gunzipSync(Buffer.from(x.catalog,'base64')).toString(),manifest=x.manifest,pin=manifest.pin;
const cat=await registry.openVerifiedResidentialGeometryCatalogue(rawCatalogue,registry.residentialRegistrationAuthority);assert(cat);
const key=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']),issuerKeyId='isolated-test-public-issuer';
const sign=async bytes=>Array.from(new Uint8Array(await crypto.subtle.sign('Ed25519',key.privateKey,bytes)),v=>v.toString(16).padStart(2,'0')).join('');
const clock={now:1800000000000};const scope={domain:'world63-address-only-inventory-approval-v1',basis:'formal-address-registration-only',approvalId:'address-inventory-fixture-r833',issuerKeyId,manifestSha:manifest.manifestSha,catalogueProofSha:manifest.catalogueSha,geometryDigest:manifest.geometryDigest,packedSha:manifest.packedSha,...pin,maxHomes:manifest.clearCandidates,groupCount:manifest.groups.length,issuedAt:clock.now-1000,expiresAt:clock.now+600000};
const scopeSig=await sign(core.addressInventoryScopeBytes(scope));
const db=new DatabaseSync(':memory:');db.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE society_world(singleton,version,body);
 CREATE TABLE society_receipts(actor,command,delta,request_id,version,world_ms);
 CREATE TABLE society_entities(kind,body);
 CREATE TABLE society_pop_members(epoch_id,epoch_at,current_json);
 CREATE TABLE society_npc_economic_principals(epoch_id,epoch_at,actor_json);`);
db.exec(x.registryDDL);db.exec(x.addressDDL);
db.prepare('INSERT INTO society_world VALUES(1,?,?)').run(pin.worldVersion,JSON.stringify({format:2,now:pin.worldMs,development:{},works:{}}));
db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('','initial-national-world',0,pin.epochId,2,pin.epochAt);
const blocked=new Set(x.blocked);const fit=x.first64.filter(r=>!blocked.has(r[0]));
const rawRows=new Map(x.first64.map(r=>[r[0],r]));
for(const id of blocked){const row=await cat.get(id);db.prepare('INSERT INTO society_entities VALUES(?,?)').run('people',JSON.stringify({birthHome:{door:row.door,floor:row.floor}}))}
const api={prepare(sql){return {bind(...args){return {first:async()=>db.prepare(sql).get(...args),all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>db.prepare(sql).run(...args)}}}},batch:async()=>{throw Error('no batch or assignment expected')}};
const env={XILE_DB:api,WORLD63_ADDRESS_ONLY_MODE:'owner-approved-address-inventory-v1'};
const goodOwner={session:'isolated-owner-fixture'};
const verifyGeometry=async(_map,row,q)=>{const r=rawRows.get(row.homeId);return r?{verified:r[7],epochId:q.epochId,epochAt:q.epochAt,worldVersion:q.worldVersion,homeId:row.homeId,geometrySha:row.geometrySha,legacyMarketUnit:row.legacyMarketUnit,legacyMarketFloor:row.legacyMarketFloor,independentFloorKey:row.floorKey,currentlyResidential:true,safeDoorAndStairs:true,sleepingPlacesVerified:r[8]}:null};
const readWorldGeometry=async(_env,q)=>{const r=db.prepare('SELECT version,body FROM society_world').get();return r.version===q.worldVersion?{...q,map:{fixture:true},geometryDigest:manifest.geometryDigest}:null};
const preflight=pre.createResidentialInventoryPreflight({openCatalogue:async raw=>registry.openVerifiedResidentialGeometryCatalogue(raw,registry.residentialRegistrationAuthority),readWorldGeometry,verifyGeometry},pre.residentialInventoryPreflightAuthority);
let corrupt=false,behavior='normal',signedChildren=0;
const deps={db:api,manifest,catalogue:cat,now:()=>clock.now,authorizeOwner:async(_env,c)=>c?.session===goodOwner.session,
readTrustedIssuer:async(k,kind)=>k===issuerKeyId&&['address-inventory-scope','register','address-inventory-revoke'].includes(kind)?{valid:true,publicKey:key.publicKey}:null,
signChildGrant:async(_s,p)=>{
 signedChildren++;
 if(behavior==='wrong')return '0'.repeat(128);
 if(behavior==='partial'&&signedChildren===3)throw Error('fixture crash before signing item 3');
 if(behavior==='typed-race'){const r=await cat.get(p.homeId);db.prepare('INSERT INTO society_npc_economic_principals VALUES(?,?,?)').run('old-epoch',5,JSON.stringify({homeTitle:{unit:r.legacyMarketUnit,floor:r.floor}}));}
 return sign(registry.residentialGrantBytes(p));
},registrationGrantBytes:registry.residentialGrantBytes,createRegistryOwner:registry.createResidentialRegistrationOwner,registryAuthority:registry.residentialRegistrationAuthority,
readInventoryPreflight:async(e,q)=>{let r=await preflight(e,{...q,rawCatalogue});if(r&&corrupt)r={...r,clearCandidates:r.clearCandidates.slice(1)};return r},
readWorldGeometry,verifyGeometry,verifyGroupReview:review.verifyAddressOnlyGroupReview};
const owner=core.createAddressInventoryOwner(deps,core.addressInventoryOwnerAuthority);assert(owner);assert.equal(owner.assign,undefined);
const rows=()=>db.prepare('SELECT count(*) n FROM world63_residential_unit_registration_v1').get().n;
const journal=()=>db.prepare('SELECT count(*) n FROM world63_address_inventory_group_v1').get().n;
const approvals=()=>db.prepare('SELECT count(*) n FROM world63_address_inventory_approval_v1').get().n;
try{
 assert.equal((await owner.activate({...env,WORLD63_ADDRESS_ONLY_MODE:'disabled'},goodOwner,{scope,signature:scopeSig})).ok,false);
 assert.equal((await owner.activate(env,{session:'wrong'},{scope,signature:scopeSig})).ok,false);
 assert.equal((await owner.activate(env,goodOwner,{scope})).ok,false);
 assert.equal((await owner.activate(env,goodOwner,{scope,signature:'0'.repeat(128)})).ok,false);
 assert.equal(approvals(),0);
 let r=await owner.activate(env,goodOwner,{scope,signature:scopeSig});assert.equal(r.ok,true);assert.equal(r.approvalWrites,1);
 assert.equal((await owner.activate(env,goodOwner,{scope,signature:scopeSig})).approvalWrites,0);assert.equal(approvals(),1);
 corrupt=true;r=await owner.registerGroup(env,goodOwner,{scope,offset:0});assert.equal(r.code,'group-digest-or-rights-changed');assert.equal(journal(),0);corrupt=false;
 db.prepare('UPDATE society_world SET version=?').run(pin.worldVersion+1);r=await owner.registerGroup(env,goodOwner,{scope,offset:0});assert.equal(r.code,'world-pin-changed');db.prepare('UPDATE society_world SET version=?').run(pin.worldVersion);
 const first=await cat.get(fit[0][0]);db.prepare('INSERT INTO society_npc_economic_principals VALUES(?,?,?)').run('old-epoch',5,JSON.stringify({lease:{unit:first.legacyMarketUnit,floor:first.floor}}));
 r=await owner.registerGroup(env,goodOwner,{scope,offset:0});assert.equal(r.code,'group-digest-or-rights-changed');assert.equal(rows(),0);assert.equal(journal(),0);
 db.exec('DELETE FROM society_npc_economic_principals');
 behavior='wrong';r=await owner.registerGroup(env,goodOwner,{scope,offset:0});assert.equal(r.code,'child-signature-unverified');assert.equal(rows(),0);assert.equal(journal(),1);
 behavior='typed-race';r=await owner.registerGroup(env,goodOwner,{scope,offset:0});assert.equal(r.ok,false);assert.equal(rows(),0);assert.equal(journal(),1);
 db.exec('DELETE FROM society_npc_economic_principals');
 behavior='partial';signedChildren=0;r=await owner.registerGroup(env,goodOwner,{scope,offset:0});assert.equal(r.ok,false);assert.equal(r.registrationWrites,2);assert.equal(rows(),2);
 behavior='normal';r=await owner.registerGroup(env,goodOwner,{scope,offset:0});assert.equal(r.ok,true);assert.equal(r.previouslyRegistered,2);assert.equal(r.registrationWrites,fit.length-2);assert.equal(rows(),fit.length);
 r=await owner.registerGroup(env,goodOwner,{scope,offset:0});assert.equal(r.replayed,true);assert.equal(r.registrationWrites,0);assert.equal(rows(),fit.length);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_residential_family_assignment_v1').get().n,0);
 assert.throws(()=>db.prepare('DELETE FROM world63_residential_unit_registration_v1 WHERE home_id=?').run(fit[0][0]),/immutable physical registration/);
 const rev={domain:'world63-address-inventory-revocation-v1',epochId:scope.epochId,epochAt:scope.epochAt,approvalId:scope.approvalId,issuerKeyId,revokedAt:clock.now,reason:'fixture-stop'};
 let sig=await sign(core.addressInventoryScopeBytes(rev));r=await owner.revoke(env,goodOwner,{scope,grant:rev,signature:sig});assert.equal(r.ok,true);
 assert.equal((await owner.registerGroup(env,goodOwner,{scope,offset:0})).ok,false);assert.equal(rows(),fit.length);
 console.log(JSON.stringify({pass:true,actualOriginalRegistryDDL:true,actualOriginalRegistryOwnerRegister:true,actualPreflightRightsSQL:true,actualManifestGroup:fit.length,registered:rows(),assignments:0,scopeReplay:0,childReplay:0,partialResume:true,typedRaceBlocked:true,wrongSignatureBlocked:true,corruptGroupBlocked:true,worldChangeBlocked:true,revocationPreserved:true,fixtureEphemeralIssuer:true}));
}finally{db.close()}
