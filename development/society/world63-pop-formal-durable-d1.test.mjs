// Native Workerd D1 test only; fixture HTTP endpoints are not production routes.
import {test} from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join,resolve,posix} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
import {formalPopDurableAuthority,formalPopEventProofDescriptor,appendFormalPopEvent} from './world63-pop-formal-durable.mjs';
const {Miniflare}=process.env.MINIFLARE_PACKAGE?await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href):await import('miniflare');
const root=fileURLToPath(new URL('../../',import.meta.url)),entry='development/society/world63-pop-formal-durable.mjs';
const schema=readFileSync(resolve(root,'development/society/world63-pop-formal-durable-candidate.sql'),'utf8').trim().split(/(?<=;\n)(?=CREATE |-- Explicit migration approval)/).map(s=>s.trim()).filter(Boolean);
function modules(){
 const m=new Map();function add(path){if(m.has(path))return;const contents=readFileSync(resolve(root,path.split(/[?#]/,1)[0]),'utf8');m.set(path,{path,type:'ESModule',contents});
 for(const x of contents.matchAll(/(?:\bimport\s+(?:[^'";]*?\bfrom\s*)?|\bexport\s+[^'";]*?\bfrom\s*)['"]([^'"]+)['"]/g)){if(!x[1].startsWith('.'))throw Error('unexpected non-Worker import '+x[1]);add(posix.normalize(posix.join(posix.dirname(path),x[1])))}}
 add(entry);return [...m.values()];
}
test('native Workerd/D1 formal POP candidate: approved fixture source, competing receipts, response lost recovery, real D1 restart',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'formal-pop-workerd-'));let mf; t.after(async()=>{await mf?.dispose();rmSync(dir,{recursive:true,force:true})});
 const epochId='national-initial-world.formal.v2',epochAt=1700000000000,now=epochAt+99999,stamp={epochId,epochAt},ordinal=24999999,worldVersion=7;
 const base=resolveGeneratedPopulation(ordinal,stamp);
 const main=`globalThis.process={env:{CITY_NATIONAL:'1'}}; export default {async fetch(r,e){if(r.headers.get('x-local-fixture')!=='yes')return new Response('',{status:404});
 const m=await import('./${entry}'),q=await r.json(),a=m.formalPopDurableAuthority,db=e.FORMAL_FIXTURE_DB,op=new URL(r.url).pathname;
 let out=op==='/admit-proof'?await m.formalPopAdmissionProofDescriptor(q,a):op==='/event-proof'?await m.formalPopEventProofDescriptor(q,a):op==='/admit'?await m.materializeFormalPopMember(db,q,a):op==='/append'?await m.appendFormalPopEvent(db,q,a):op==='/read'?await m.readFormalPopMember(db,q,a):await m.readFormalPopDurableCounts(db,q,a);
 return Response.json(out)}}`;
 const config={host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:[{type:'ESModule',path:'main.mjs',contents:main},...modules()],d1Databases:{FORMAL_FIXTURE_DB:'formal-pop-isolated-fixture'},d1Persist:dir};
 mf=new Miniflare(config);let db=await mf.getD1Database('FORMAL_FIXTURE_DB');
 for(const q of ['CREATE TABLE users(id TEXT PRIMARY KEY)','CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)','CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER)','CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id))'])await db.prepare(q).run();
 await db.prepare('INSERT INTO society_world VALUES(1,7,?)').bind(JSON.stringify({now,format:2})).run();
 await db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('',epochId,'initial-national-world',0,2,epochAt).run();
 await db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').bind('npcs','11',7,JSON.stringify({cid:'verified-civic-fixture',generation:5,funds:123})).run();
 for(const stmt of schema)await db.prepare(stmt).run();
 await db.prepare('INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)').bind(epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6').run();
 const call=async(path,q)=>{const r=await mf.dispatchFetch('http://fixture.invalid'+path,{method:'POST',headers:{'x-local-fixture':'yes','content-type':'application/json'},body:JSON.stringify(q)});assert.equal(r.status,200);return await r.json()};
 const writeProof=async q=>{assert.ok(q);await db.prepare('INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain) VALUES(?,?,?,?,?,?,?,?,?,?,?)').bind(q.epochId,q.epochAt,q.proofId,q.kind,q.ordinal,q.cid,q.generation,q.expectedRevision,q.worldVersion,q.payloadHash,q.authorityDomain).run()};
 const q={...stamp,ordinal,populationReference:base.populationReference,sourceKind:'legacy-npc',sourceKey:'11',sourceRevision:7,cid:'verified-civic-fixture',generation:5,worldVersion,requestId:'admit-1',proofId:'civil-1'};
 assert.equal((await call('/admit',q)).ok,false);await writeProof(await call('/admit-proof',q));
 const member=await call('/admit',q);assert.equal(member.ok,true,JSON.stringify(member));assert.equal(member.member.registeredCid,q.cid);assert.equal(member.member.registeredGeneration,5);
 const ev=(n,type,data,k)=>({...stamp,ordinal,populationReference:base.populationReference,cid:q.cid,generation:5,expectedRevision:n,requestId:'req-'+k,proofId:'proof-'+k,worldMs:epochAt+n,worldVersion,type,data});
 const a=ev(1,'residence',{district:'YD-XL-XLC-YX',homeId:'verified-home'},'a'),b=ev(1,'household',{householdId:'verified-household'},'b');
 for(const x of [a,b])await writeProof(await call('/event-proof',x));
 const result=await Promise.all([call('/append',a),call('/append',b)]);assert.equal(result.filter(x=>x.ok).length,1,JSON.stringify(result));
 const winner=result[0].ok?a:b;assert.equal((await call('/append',winner)).replayed,true);
 const c=ev(2,'appointment',{employerId:'verified-employer',sector:5,roleKey:'base:0',assignmentId:'verified-assignment'},'c');
 await writeProof(await formalPopEventProofDescriptor(c,formalPopDurableAuthority));
 let lose=true;const lost={prepare(sql){const p=db.prepare(sql);return {bind(...args){const b=p.bind(...args);return {first:()=>b.first(),run:async()=>{const r=await b.run();if(lose&&sql.startsWith('INSERT INTO society_pop_events')){lose=false;throw Error('fixture response lost after D1 commit')}return r}}}}}};
 const recovered=await appendFormalPopEvent(lost,c,formalPopDurableAuthority);assert.equal(recovered.ok,true,JSON.stringify(recovered));assert.equal(recovered.receiptRecovered,true);
 assert.equal((await call('/append',c)).writes,0);
 await mf.dispose();mf=new Miniflare(config);db=await mf.getD1Database('FORMAL_FIXTURE_DB');
 const resumed=await call('/read',q);assert.equal(resumed.overlayRevision,3);assert.equal(resumed.populationReference,base.populationReference);assert.equal(resumed.registeredCid,q.cid);assert.equal(resumed.current.occupation.sector,5);
 const counts=await call('/counts',stamp);assert.deepEqual(counts,{population:25000000,materialized:1,unmaterialized:24999999,generatedMaterialized:0,existingMaterialized:1,events:2,addedPopulation:0});
 assert.equal((await db.prepare('SELECT count(*) n FROM society_pop_events').first()).n,2);
 assert.equal((await db.prepare("SELECT json_extract(body,'$.funds') funds FROM society_entities WHERE kind='npcs' AND entity_id='11'").first()).funds,123);
 console.log(JSON.stringify({nativeD1:true,restarted:true,exactReceiptRecovered:true,materialized:counts.materialized,population:counts.population,events:counts.events}));
});

