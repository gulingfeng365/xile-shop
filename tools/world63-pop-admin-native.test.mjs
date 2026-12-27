import {siteImports} from './world63-pop-site-imports.mjs';
// Native Workerd HTTP + local D1 only; helper router is a test fixture, not
// production auth/routing. Run CITY_NATIONAL=1 node --test this file after
// installing miniflare and esbuild (or from same local dependency workspace).
import test from 'node:test';import assert from 'node:assert/strict';import {fileURLToPath} from 'node:url';import {build} from 'esbuild';import {Miniflare} from 'miniflare';
import {realm,adminSchema} from '../development/society/world63-pop-admin-counter.mjs';
const base='http://isolated-admin.invalid',uid='fixture-admin-only',path='/api/test/admin-counter';
test('native Workerd HTTP, isolated D1, arrivals, check-in, applicant materials, concurrent single receipt',async t=>{
 const module=fileURLToPath(new URL('../development/society/world63-pop-admin-counter.mjs',import.meta.url));
 const fixture=`import {adminCounter} from ${JSON.stringify(module)};
 export default {async fetch(req,env){if(new URL(req.url).pathname!=='${path}'||req.headers.get('X-Fixture-UID')!=='${uid}')return new Response(null,{status:404});
 const owner=adminCounter(env.ISOLATED);try{return Response.json(req.method==='GET'?await owner.get():await owner.action(await req.json()))}catch(e){return Response.json({error:String(e)},{status:500})}}};`;
 const compiled=(await build({plugins:[siteImports],stdin:{contents:fixture,resolveDir:fileURLToPath(new URL('..',import.meta.url)),sourcefile:'test-worker.mjs'},bundle:true,write:false,format:'esm',platform:'browser',define:{'globalThis.process':JSON.stringify({env:{CITY_NATIONAL:"1"}})}})).outputFiles[0].text;
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},modules:true,script:compiled,compatibilityDate:'2025-04-01',d1Databases:{ISOLATED:'local-db-admin',FORMAL:'local-formal-canary'}});t.after(()=>mf.dispose());
 const db=await mf.getD1Database('ISOLATED'),formal=await mf.getD1Database('FORMAL');
 await db.batch(adminSchema.split(';').filter(x=>x.trim()).map(q=>db.prepare(q)));await db.prepare('INSERT INTO admin_pilot_marker VALUES(?,?)').bind(realm,'isolated-nonplayer').run();
 await formal.batch([formal.prepare('CREATE TABLE users(id TEXT)'),formal.prepare('INSERT INTO users VALUES(?)').bind('canary')]);
 // Initialize explicitly using the native D1 binding; test route cannot initialize.
 const {adminCounter}=await import('../development/society/world63-pop-admin-counter.mjs');
 const boot=await adminCounter(db).initialize();assert.ok(boot.ok,JSON.stringify(boot));
 const request=async(q=null,who=uid)=>mf.dispatchFetch(base+path,{method:q?'POST':'GET',headers:{'X-Fixture-UID':who,...(q?{'Content-Type':'application/json'}:{})},...(q?{body:JSON.stringify(q)}:{})});
 assert.equal((await request(null,'other')).status,404);let v=await (await request()).json();assert.equal(v.site,'云埠市市政厅');
 const act=async(op,kind)=>{const r=await request({op,kind,expectedRevision:v.seq});assert.equal(r.status,200);const value=await r.json();if(value.ok)v=value;return value;};
 assert.equal((await act('check-in')).reason,'no-new-attendance');
 for(const k of ['clerk','resident']){for(let i=0;i<100&&v.people[k].phase!=='arrived';i++)assert.ok((await act('walk-'+k)).ok);assert.equal(v.people[k].doors,2);}
 assert.ok((await act('check-in')).ok);assert.ok((await act('submit','register')).ok);assert.ok((await act('submit','amend')).ok);
 const q={op:'review',kind:'register',expectedRevision:v.seq};const responses=await Promise.all([request(q),request(q)]);const rows=await Promise.all(responses.map(r=>r.json()));assert.equal(rows.filter(x=>x.ok&&!x.replayed).length,1);
 v=await (await request()).json();assert.equal(v.receipts.length,1);assert.ok((await act('review','amend')).ok);assert.equal(v.receipts[1].decision,'returned-incomplete');assert.equal(v.supplies,0);
 assert.equal((await db.prepare('SELECT rev FROM admin_pilot_session WHERE realm=?').bind(realm).first()).rev,v.seq);
 assert.equal((await formal.prepare('SELECT id FROM users').first()).id,'canary');
 t.diagnostic(JSON.stringify({workerd:true,nativeD1:true,site:v.site,people:v.people,receipts:v.receipts.map(e=>e.decision)}));
});
