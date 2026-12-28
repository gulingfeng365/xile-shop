import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createClinicResourceSigner,clinicResourceSignerAuthority} from './world63-clinic-resource-signer.mjs';
import {clinicGeometryReference,encodeClinicOwnerEvidence} from './world63-clinic-queue-evidence-owner.mjs';
const space=JSON.parse(readFileSync(new URL('./world63-clinic-owner-geometry-proof.json',import.meta.url),'utf8')).spaces[0];
const base='district-0-4:1/',w0=100000000,wall=Date.now();
const to64=x=>Buffer.from(x).toString('base64url');
async function setup(){
 const db=new DatabaseSync(':memory:');
 db.exec("CREATE TABLE society_world(singleton INTEGER,version INTEGER,body TEXT);CREATE TABLE society_receipts(actor TEXT,delta INTEGER,request_id TEXT,command TEXT,world_ms INTEGER,version INTEGER);CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT);INSERT INTO society_receipts VALUES('',0,'national-initial-world.formal.v2','initial-national-world',0,2)");
 db.prepare('INSERT INTO society_world VALUES(1,7,?)').run(JSON.stringify({format:2,now:w0}));
 const firm={sector:4,city:0,open:true,stock:4,staff:['doctor']},doctor={cid:'cid-doctor',generation:1,firm:4,role:0,health:100,work:{done:false,offSite:false,last:w0,elapsed:1000}};
 db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('firms','4',7,JSON.stringify(firm));
 db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('people','doctor',7,JSON.stringify(doctor));
 const d1={prepare(sql){return {bind(...v){return {first:async()=>db.prepare(sql).get(...v)??null}}}}};
 const cap=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']),pos=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
 const g=await clinicGeometryReference(space,4),ctx={epochId:'national-initial-world.formal.v2',epochAt:0,worldVersion:7,worldMs:w0,firmIndex:4,geometrySha:g.geometrySha,sceneRevision:9,sceneLeaseId:'fixture-scene'};
 const lease={scope:'formal-clinic-resource-registry-snapshot-v1',formal:true,...ctx,registryReceipt:'fixture-registry',resourceLeaseId:'fixture-resource-lease',leaseHeld:true,revision:10,issuedRealMs:wall,expiresRealMs:wall+5000,
 waiting:[{stationId:base+'waiting',resourceId:'seat-a',receiptId:'seat-proof',operational:true,occupied:false,reserved:false}],
 consultations:[{patientStationId:base+'service',providerStationId:base+'base-0',actorId:'doctor',role:0,resourceId:'device-a',receiptId:'device-proof',operational:true,occupied:false,reserved:false}]};
 const provider={scope:'world63-clinic-position-signed-v1',source:'authoritative-duty-scene',formal:true,epochId:ctx.epochId,epochAt:0,firmIndex:4,worldVersion:7,worldMs:w0,geometrySha:g.geometrySha,issuedRealMs:wall,expiresRealMs:wall+6000,proofId:'fixture-provider',kind:'provider',actorId:'doctor',cid:doctor.cid,generation:1,actorRevision:7,employerRevision:7,sceneRevision:9,sceneLeaseId:ctx.sceneLeaseId,room:space.room,stationId:base+'base-0',position:[420,153],role:0,shiftStart:w0-1000,checkedInAt:w0-1000,attendanceReceipt:'fixture-attendance'};
 let snapshot=lease,clock=wall,receiptAvailable=true,signatureGood=true,readCount=0,changeEnd=false;
 const args={authority:clinicResourceSignerAuthority,db:d1,capacitySigningKey:cap.privateKey,positionVerifyKey:pos.publicKey,getVerifiedMap:async()=>({...ctx,map:{}}),workplaceSpace:()=>space,now:()=>clock,
 readResourceSnapshot:async()=>{readCount++;return snapshot&&structuredClone(changeEnd&&readCount>1?{...snapshot,revision:11}:snapshot)},
 readResourceReceipt:async r=>receiptAvailable?{...ctx,scope:'formal-clinic-resource-receipt-v1',formal:true,receiptId:r.receiptId,resourceId:r.resourceId,kind:r.kind,stationId:r.stationId,resourceLeaseId:lease.resourceLeaseId,registryRevision:lease.revision,operational:true,occupied:false,reserved:false,issuedRealMs:wall,expiresRealMs:wall+5000}:null,
 readDutyEvidence:async()=>({payload:provider,signature:to64(await crypto.subtle.sign('Ed25519',signatureGood?pos.privateKey:cap.privateKey,encodeClinicOwnerEvidence(provider)))})};
 return {db,ctx,lease,provider,args,cap,doctor,firm,run:()=>createClinicResourceSigner(args).readCapacity(ctx),missing:()=>snapshot=null,expire:()=>clock=wall+5000,noReceipt:()=>receiptAvailable=false,badSignature:()=>signatureGood=false,changed:()=>changeEnd=true};
}
test('signed confirmed resources and current staff only',async()=>{let f=await setup(),r=await f.run();assert.equal(r.payload.waitingStationIds.length,1);assert.equal(r.payload.consultations.length,1);assert(await crypto.subtle.verify('Ed25519',f.cap.publicKey,Buffer.from(r.signature,'base64url'),encodeClinicOwnerEvidence(r.payload)));});
test('legacy stock and geometry alone cannot prove capacity',async()=>{let f=await setup();f.missing();assert.equal(await f.run(),null);assert.equal(await createClinicResourceSigner({...f.args,authority:null}).readCapacity(f.ctx),null);});
test('occupied or reserved resources excluded',async()=>{let f=await setup();f.lease.waiting[0].occupied=true;f.lease.consultations[0].reserved=true;let r=await f.run();assert.deepEqual(r.payload.waitingStationIds,[]);assert.deepEqual(r.payload.consultations,[]);});
test('missing equipment receipt and expired lease fail closed',async()=>{let f=await setup();f.noReceipt();assert.equal(await f.run(),null);f=await setup();f.expire();assert.equal(await f.run(),null);});
test('stale world or changed registry snapshot fail closed',async()=>{let f=await setup();f.db.exec('UPDATE society_world SET version=8');assert.equal(await f.run(),null);f=await setup();f.changed();assert.equal(await f.run(),null);});
test('unsigned or offsite provider gives zero consultation capacity, stock zero likewise',async()=>{let f=await setup();f.badSignature();assert.deepEqual((await f.run()).payload.consultations,[]);f=await setup();f.doctor.work.offSite=true;f.db.prepare("UPDATE society_entities SET body=? WHERE kind='people'").run(JSON.stringify(f.doctor));assert.deepEqual((await f.run()).payload.consultations,[]);f=await setup();f.firm.stock=0;f.db.prepare("UPDATE society_entities SET body=? WHERE kind='firms'").run(JSON.stringify(f.firm));assert.deepEqual((await f.run()).payload.consultations,[]);});

test('fresh provider proof minted during asynchronous lookup is not future-dated; future proof still denied',async()=>{let f=await setup(),clock=f.provider.issuedRealMs;f.args.now=()=>clock;const original=f.args.readDutyEvidence;f.args.readDutyEvidence=async()=>{clock+=20;f.provider.issuedRealMs=clock;return original()};assert.equal((await f.run()).payload.consultations.length,1);f=await setup();clock=f.provider.issuedRealMs;f.args.now=()=>clock;const original2=f.args.readDutyEvidence;f.args.readDutyEvidence=async()=>{f.provider.issuedRealMs=clock+100;return original2()};assert.equal((await f.run()).payload.consultations.length,0);});
