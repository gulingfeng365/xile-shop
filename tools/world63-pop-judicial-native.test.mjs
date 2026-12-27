import {siteImports} from './world63-pop-site-imports.mjs';
// Native Workerd HTTP + local D1 only; helper router is a test fixture, not
// production auth/routing. Run CITY_NATIONAL=1 node --test this file after
// installing miniflare and esbuild (or from same local dependency workspace).
import test from 'node:test';import assert from 'node:assert/strict';import {fileURLToPath} from 'node:url';import {build} from 'esbuild';import {Miniflare} from 'miniflare';
import {realm,judicialSchema} from '../development/society/world63-pop-judicial-case.mjs';
const base='http://isolated-admin.invalid',uid='fixture-judicial-only',path='/api/test/judicial-case';
test('native Workerd HTTP, isolated judicial D1, actual arrivals, independent work and atomic receipt',async t=>{
 const module=fileURLToPath(new URL('../development/society/world63-pop-judicial-case.mjs',import.meta.url));
 const fixture=`import {judicialPilot} from ${JSON.stringify(module)};
 export default {async fetch(req,env){if(new URL(req.url).pathname!=='${path}'||req.headers.get('X-Fixture-UID')!=='${uid}')return new Response(null,{status:404});
 const owner=judicialPilot(env.ISOLATED);try{return Response.json(req.method==='GET'?await owner.get():await owner.action(await req.json()))}catch(e){return Response.json({error:String(e)},{status:500})}}};`;
 const compiled=(await build({plugins:[siteImports],stdin:{contents:fixture,resolveDir:fileURLToPath(new URL('..',import.meta.url)),sourcefile:'test-worker.mjs'},bundle:true,write:false,format:'esm',platform:'browser',define:{'globalThis.process':JSON.stringify({env:{CITY_NATIONAL:"1"}})}})).outputFiles[0].text;
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},modules:true,script:compiled,compatibilityDate:'2025-04-01',d1Databases:{ISOLATED:'local-db-judicial',FORMAL:'local-formal-canary'}});t.after(()=>mf.dispose());
 const db=await mf.getD1Database('ISOLATED'),formal=await mf.getD1Database('FORMAL');
 await db.batch(judicialSchema.split(';').filter(x=>x.trim()).map(q=>db.prepare(q)));await db.prepare('INSERT INTO judicial_seed VALUES(?,?)').bind(realm,'isolated-nonplayer').run();
 await formal.batch([formal.prepare('CREATE TABLE users(id TEXT)'),formal.prepare('INSERT INTO users VALUES(?)').bind('canary')]);
 // Initialize explicitly using the native D1 binding; test route cannot initialize.
 const {judicialPilot}=await import('../development/society/world63-pop-judicial-case.mjs');
 const boot=await judicialPilot(db).initialize();assert.ok(boot.ok,JSON.stringify(boot));
 const request=async(q=null,who=uid)=>mf.dispatchFetch(base+path,{method:q?'POST':'GET',headers:{'X-Fixture-UID':who,...(q?{'Content-Type':'application/json'}:{})},...(q?{body:JSON.stringify(q)}:{})});

 assert.equal((await request(null,'other')).status,404);let v=await (await request()).json();assert.equal(v.ok,true);
 const act=async(op,actor,dossier)=>{const r=await request({op,actor,dossier,rev:v.seq});assert.equal(r.status,200);const value=await r.json();if(value.ok)v=value;return value;};
 for(const k of ["clerk","reviewer","visitor"]){for(let i=0;i<160&&v.people[k].phase!=='arrived';i++)assert.ok((await act('walk',k)).ok);assert.equal(v.people[k].doors,2);}
 for (const k of ['clerk','reviewer']) assert.ok((await act('sign-in',k)).ok);
 for(const x of ['complete','incomplete','mismatch'])assert.ok((await act('lodge','clerk',x)).ok);
 for(const x of ['complete','incomplete','mismatch'])assert.ok((await act('review','reviewer',x)).ok);
 const q={op:'archive',actor:'clerk',dossier:'complete',rev:v.seq};
 const responses=await Promise.all([request(q),request(q)]);const rows=await Promise.all(responses.map(r=>r.json()));assert.equal(rows.filter(x=>x.ok&&!x.replayed).length,1);
 v=await (await request()).json();assert.equal(v.events.length,7);assert.equal(v.docket.complete.state,'archived-training-transcript');assert.equal(v.docket.incomplete.reason,'statement-not-signed');
 assert.equal((await db.prepare('SELECT rev FROM judicial_head WHERE realm=?').bind(realm).first()).rev,v.seq);
 assert.equal((await formal.prepare('SELECT id FROM users').first()).id,'canary');
 t.diagnostic(JSON.stringify({workerd:true,nativeD1:true,site:v.site,people:v.people,finalRev:v.seq}));
});
