import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {national} from '../../site/city2d-grid.js';
import {assemblyFixture,regional,applyFixtureStatements} from './world63-family-mobility-nationwide-fixture.mjs';
import {dispatchFixture} from './world63-family-mobility-dispatch-fixture.mjs';
import {describeGeneratedAdmissionApproval,activateGeneratedAdmission,generatedAdmissionAuthority} from './world63-pop-formal-generated-admission.mjs';
import {commitFormalC38AllocationApproval,revokeFormalC38Allocation,c38AllocationApprovalAuthority} from './world63-c38-formal-allocation-owner.mjs';
import {C38_CATALOG_MANIFEST} from './world63-c38-origin-identity-read.mjs';
import {bridgeHash,bridgeManifestBytes} from './world63-c38-identity-bridge.mjs';
import {prepareFamilyAssembly,verifyFamilyInstallation,familySchemaReview} from './world63-family-mobility-assembly.mjs';
import {familyOwnerAuthority,openFamilyVehicleOwner} from './world63-family-mobility-owner.mjs';
import {bindFamilySource} from './world63-family-mobility-service.mjs';
import {familyMarketOffice} from './world63-family-mobility-market.mjs';

const enabled=national&&regional;
const hex=v=>Buffer.from(v).toString('hex');
const sha=v=>createHash('sha256').update(v).digest('hex');

// Original sparse admission policy on a completely empty disposable civil
// registry. No household, identity, pay, vehicle, position or alias seeded.
// The approval and signing key exist for this isolated test only.
async function simulation(t){
 const {e,base}=await assemblyFixture(t,[0],{nativeAllocation:true});
 assert.equal(e.SOCIETY,'sandbox');
 const {db,XILE_DB:store}=e;
 const {epochId,epochAt,worldVersion}=base.head();
 const operatorUid='isolated-operator';
 db.prepare("INSERT INTO users VALUES(?,?,'','',0,'')").run(operatorUid,operatorUid);
 const q={epochId,epochAt,operatorUid,worldVersion,approvalId:'isolated-admission'};
 const decision=await describeGeneratedAdmissionApproval(store,q,generatedAdmissionAuthority);
 assert.equal(decision?.generated,600000);
 const {planHash,planJson}=decision;
 db.prepare('INSERT INTO society_pop_generated_approvals VALUES(?,?,?,?,?,?,?,?,0)')
  .run(epochId,epochAt,q.approvalId,operatorUid,worldVersion,planJson,planHash,sha('isolated-sweep'));
 const admitted=await activateGeneratedAdmission(store,{...q,planHash},generatedAdmissionAuthority);
 assert.ok(admitted.ok,admitted.code);
 const allocation=JSON.parse(readFileSync(new URL('./world63-c38-allocation-proposal-R530.json',import.meta.url)));
 const archive={active:true,verified:true,permanent:true,scope:'nationwide-referendum-only',namespace:'political-cid',
  population:25000000,registered:19176433,manifest:sha('isolated-archive'),identityRoot:sha('isolated-root'),
  catalogManifest:C38_CATALOG_MANIFEST,cutoffWorldMs:epochAt};
 const keys=await crypto.subtle.generateKey({name:'Ed25519'},true,['sign','verify']);
 const pub=await crypto.subtle.exportKey('raw',keys.publicKey),publicKeyRawHex=hex(pub);
 const ownerKeyId='formal-c38-allocation-v1-'+sha(Buffer.from(pub)).slice(0,32);
 const manifest={domain:'formal-c38-population-allocation-v1',scope:'identity-alias-only',
  sourceArchiveManifest:archive.manifest,sourceIdentityRoot:archive.identityRoot,sourceCatalogManifest:archive.catalogManifest,
  sourceCutoffWorldMs:archive.cutoffWorldMs,epochId,epochAt,rangePlanHash:planHash,allocationHash:await bridgeHash(allocation),
  population:25000000,admitted:600000,geography:'new-authorized-world63-assignment-not-historical-voting-geography',
  ownerKeyId,approvalId:'isolated-c38-review',issuedAt:Date.now()-1000};
 const signature=hex(await crypto.subtle.sign('Ed25519',keys.privateKey,bridgeManifestBytes(manifest)));
 const approval=await commitFormalC38AllocationApproval(store,{manifest,signature,allocation,publicKeyRawHex,operatorUid,
  approvedWorldVersion:worldVersion,nowMs:Date.now(),readVerifiedArchive:async()=>archive},c38AllocationApprovalAuthority);
 assert.ok(approval.ok,approval.code);
 const {manifest_id:manifestId}=db.prepare('SELECT manifest_id FROM world63_c38_allocation_manifest').get();
 assert.match(manifestId,/^[0-9a-f]{64}$/);
 const {env,controls}=dispatchFixture(store);
 env.WORLD63_C38_ALIAS_SCOPE=JSON.stringify({manifestId,ownerKeyId,publicKeyRawHex});
 env.C38_FORMAL_ORIGIN={readArchiveReceipt:()=>archive,readIdentity:()=>{throw Error('no identity reads permitted')}};
 const review=await prepareFamilyAssembly(store,familySchemaReview);
 assert.ok(review?.ok,review?.code);
 const site={fetch:()=>new Response('original',{status:404})};
 const channels=[bindFamilySource('opportunity',()=>{throw Error('empty civil roster')},familyMarketOffice)];
 const options={installation:review.expected,site,bank:site,channels};
 const open=(overrides={})=>openFamilyVehicleOwner(env,{...options,...overrides},familyOwnerAuthority);
 const revoke=()=>revokeFormalC38Allocation(store,{manifestId,approvalId:'isolated-revoke',operatorUid,
  reason:'isolated end',nowMs:Date.now()},c38AllocationApprovalAuthority);
 return {db,store,env,controls,archive,review,open,revoke,options,e};
}

if(enabled)test('signed original C38 policy opens the verified joint assembly without turning any covered position into a car',async t=>{
 const {db,store,env,controls,archive,review,open,revoke,options}=await simulation(t);
 const check=()=>verifyFamilyInstallation(store,review.expected,familySchemaReview);
 assert.equal(await check(),false);assert.equal(await open(),null);
 await applyFixtureStatements(store,db,review.statements);
 assert.equal(await check(),true);
 const noWrite=()=>db.prepare('SELECT total_changes() n').get().n;
 const before=noWrite();
 assert.equal(await openFamilyVehicleOwner(env,options),null);
 assert.equal(await open({manifestId:'test'}),null);
 assert.equal(await open({installation:{...review.expected,sha256:'0'.repeat(64)}}),null);
 const {readFormalC38Bridge}=await import('./world63-c38-formal-allocation-owner.mjs');
 const {identityBridgeAuthority}=await import('./world63-c38-identity-bridge.mjs');
 const {readDispatchPin,familyDispatchAuthority}=await import('./world63-family-mobility-dispatch-clock.mjs');
 const c38=await readFormalC38Bridge(env);
 assert.ok(c38,'original C38 allocation');
 const source=await c38.bridge.readVerifiedManifestSummary(identityBridgeAuthority);
 assert.ok(source,'live archive');
 assert.ok(await readDispatchPin(env,source.manifestId,familyDispatchAuthority),'current clock');
 const app=await open();assert.ok(app);
 assert.equal(app.worker.service,undefined);
 assert.equal((await app.worker.fetch(new Request('https://isolated.invalid/elsewhere'),env)).status,404);
 const empty=await app.service.consider(env);
 assert.equal(empty.counts.examined,0);assert.equal(empty.next,null);
 const observation=await app.snapshot(env);
 const inventory=await observation.openStock();
 const statement=await inventory.advance(4);
 assert.ok(statement.ok&&statement.done);
 assert.equal(statement.nationwideOwnedVehicles,null);assert.equal(statement.mapVehicles,null);
 assert.equal(await app.snapshot({...env,C38_FORMAL_ORIGIN:{}}),null);
 assert.equal((await app.service.consider({...env,WORLD63_C38_ALIAS_SCOPE:'wrong'})).status,'unavailable');
 controls.paused=true;assert.equal(await open(),null);controls.paused=false;
 archive.active=false;assert.equal(await open(),null);archive.active=true;
 assert.equal(noWrite(),before);
 assert.equal((await revoke()).ok,true);
 assert.equal(await open(),null);
 assert.equal((await app.service.consider(env)).status,'unavailable');
 assert.equal(db.prepare('SELECT count(*) n FROM society_pop_members').get().n,0);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_family_vehicle_checkout_v1').get().n,0);
 assert.equal(db.prepare('SELECT count(*) n FROM society_pop_generated_ranges').get().n,296);
 t.diagnostic(JSON.stringify({population:25000000,policy:600000,districts:296,issued:0,review:review.expected}));
});
if(enabled)test('one missing or replaced posting trigger fails post-installation review without a single write',async t=>{
 const {e}=await assemblyFixture(t);
 const db=e.XILE_DB,review=await prepareFamilyAssembly(db,familySchemaReview);
 await applyFixtureStatements(db,e.db,review.statements);
 const inspect=()=>verifyFamilyInstallation(db,review.expected,familySchemaReview);
 assert.equal(await inspect(),true);
 const sql=e.db.prepare("SELECT sql FROM sqlite_schema WHERE name='society_post'").get().sql;
 e.db.exec('DROP TRIGGER society_post');
 assert.equal(await inspect(),false);
 e.db.exec('CREATE TRIGGER society_post AFTER INSERT ON society_receipts BEGIN SELECT 1; END');
 assert.equal(await inspect(),false);
 e.db.exec('DROP TRIGGER society_post');e.db.exec(sql);
 assert.equal(await inspect(),true);
});

if(enabled&&process.env.MINIFLARE_MODULE)test('isolated D1 verifies the complete signed allocation and reviewed installation',async t=>{
 const {pathToFileURL}=await import('node:url');
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_MODULE));
 const {initializeFamilyD1}=await import('../../tools/world63-family-mobility-d1-fixture.mjs');
 const f=await simulation(t);
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
  modules:true,script:"export default {fetch(){return new Response(null,{status:404})}}",d1Databases:['DB']});
 t.after(()=>mf.dispose());
 const db=await mf.getD1Database('DB');
 await initializeFamilyD1(db,f.e);
 const {env}=dispatchFixture(db);
 env.C38_FORMAL_ORIGIN=f.env.C38_FORMAL_ORIGIN;
 env.WORLD63_C38_ALIAS_SCOPE=f.env.WORLD63_C38_ALIAS_SCOPE;
 const review=await prepareFamilyAssembly(db,familySchemaReview);
 assert.equal(review?.ok,true,review?.code);
 assert.deepEqual(review.expected,f.review.expected);
 await applyFixtureStatements(db,null,review.statements);
 const app=await openFamilyVehicleOwner(env,f.options,familyOwnerAuthority);
 assert.ok(app);
 assert.equal((await app.service.consider(env)).counts.examined,0);
 assert.equal((await app.service.advance(env,{kind:'buyer'})).status,'idle');
 assert.equal((await app.service.advance(env,{kind:'payment'})).status,'idle');
 assert.equal((await db.prepare('SELECT count(*) n FROM society_pop_generated_ranges').first()).n,296);
 await db.prepare('DROP TRIGGER world63_family_npc_park_barrier_v1').run();
 assert.equal(await openFamilyVehicleOwner(env,f.options,familyOwnerAuthority),null);
});
