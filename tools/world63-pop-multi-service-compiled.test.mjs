// Tests the actual compiled live-baseline main after a surgical patch. No
// test principal injection: the original Worker reads session cookies from a
// local native D1 sessions/users fixture. No remote reads or writes, no real credentials.
import {join} from 'node:path';import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {Miniflare} from 'miniflare';
import {bundle} from './world63-pop-multi-service-build.mjs';import {patch,r488} from './world63-pop-multi-service-patch.mjs';
import {adminCounter,realm,adminSchema} from '../development/society/world63-pop-admin-counter.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
test('actual patched R488 handles two original A2 cookie sessions and both role-specific municipal transactions',async t=>{
 const main=readFileSync(process.env.POP_ACTIVE_MAIN,'utf8'),candidate=patch(main,['admin']),runtime=await bundle(['admin']);assert.equal(sha(main),r488);assert.equal(sha(candidate.candidate),'5614a380076970bba417a8d1189be0e644b8b94b08e9f1132bf957e6d9a143b8');assert.equal(sha(runtime),'138dbfc91cfc0faad50ae231e6ca904684cbddf0c84cede761e10027b1501b65');
 assert.throws(()=>patch(main+' ',['admin']));assert.ok(!candidate.paths.includes('/api/world/world63/pop-multi-service/judicial'));assert.equal(candidate.paths.length,2);
 const vars={WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled',WORLD63_POP_MULTI_ADMIN_ACTIVE:'isolated-nonplayer-v1',WORLD63_POP_MULTI_ADMIN_CLERK_UID:'local-test-clerk',WORLD63_POP_MULTI_ADMIN_RESIDENT_UID:'local-test-resident'};
 const officialModules=Object.entries({'pop-lifecycle-pilot-runtime.mjs':'c74c373a3909955635659e242eb1e3794d31e7b5c725e42ee78a0c1c8fdfb035','pop-named-market-runtime.mjs':'385ebef1ae9becbf3b7e5f912eff68d6734640e552c9e23468395d2d06a8baf8','pop-service-pilot-runtime.mjs':'b75ab454bd50ba5b6de41c10469e416e1abba01686db0af837e9c45f3ed34eb5','pop-pilot-runtime.mjs':'0c523b87806b466bb3d2266887cfeb465db5e31d1a041a83c877ab2ba3f56803','pop-retail-pilot-runtime.mjs':'bafb9515349e165291d41c397690e87177c732599d7ed5d600b0fecf584f141c'}).map(([path,hash])=>{const contents=readFileSync(join(process.env.POP_AUX_DIR,path),'utf8');assert.equal(sha(contents),hash,path);return {type:'ESModule',path,contents};});
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:[{type:'ESModule',path:'main.mjs',contents:candidate.candidate},{type:'ESModule',path:'pop-multi-service-runtime.mjs',contents:runtime},...officialModules],bindings:vars,serviceBindings:{WORLD_CLOCK:()=>{throw Error('unrelated clock service invoked')}},d1Databases:{XILE_DB:'local-r488-formal',POP_ADMIN_PILOT_DB:'local-r488-admin'}});t.after(()=>mf.dispose());
 const formal=await mf.getD1Database('XILE_DB'),db=await mf.getD1Database('POP_ADMIN_PILOT_DB');
 await formal.batch([formal.prepare('CREATE TABLE users(id TEXT PRIMARY KEY)'),formal.prepare('CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at TEXT)')]);
 const creds={clerk:'local-only-ephemeral-a',resident:'local-only-ephemeral-b',other:'local-only-ephemeral-c',expired:'local-only-no-longer-live'};
 for(const [r,v] of Object.entries(creds)){const id='local-test-'+r;await formal.prepare('INSERT INTO users VALUES(?)').bind(id).run();await formal.prepare('INSERT INTO sessions VALUES(?,?,?)').bind(sha(v),id,r==='expired'?'2000-01-01':'2100-01-01').run();}
 await db.batch(adminSchema.split(';').filter(x=>x.trim()).map(s=>db.prepare(s)));await db.prepare('INSERT INTO admin_pilot_marker VALUES(?,?)').bind(realm,'isolated-nonplayer').run();assert.ok((await adminCounter(db).initialize()).ok);
 const origin='https://offline.invalid',path='/api/world/world63/pop-multi-service/admin',req=(r,q=null,ui=false)=>mf.dispatchFetch(origin+path+(ui?'/ui':''),{method:q?'POST':'GET',headers:{'X-Xile-Map-Mode':'national-63',Origin:origin,'Content-Type':'application/json',...(r?{Cookie:'__Host-xile_session='+creds[r]}:{})},...(q?{body:JSON.stringify(q)}:{})});
 for(const r of [null,'other','expired'])assert.equal((await req(r)).status,404);
 for(const role of ['clerk','resident']){const p=await req(role,null,true);assert.equal(p.status,200,(await p.clone().text()).slice(0,300));assert.match(await p.text(),/政务窗口/);}
 let v=(await(await req('clerk')).json()).view;assert.equal((await req('resident',{action:'review',choice:'register',revision:0})).status,403);
 async function go(r,action,choice){const http=await req(r,{action,revision:v.seq,...(choice?{choice}:{})}),o=await http.json();assert.ok(o.ok,JSON.stringify(o));v=o.view;}
 for(const r of ['clerk','resident']){for(let i=0;i<140&&v.people[r].phase!=='arrived';i++)await go(r,'walk-'+r);assert.equal(v.people[r].doors,2);}
 await go('clerk','check-in');await go('resident','submit','register');await go('resident','submit','amend');await go('clerk','review','register');await go('clerk','review','amend');
 const saved=(await(await req('resident')).json()).view;assert.deepEqual(saved.receipts.map(x=>x.decision),['accepted-for-review','returned-incomplete']);assert.equal(saved.seq,v.seq);
 assert.equal((await formal.prepare('SELECT count(*) n FROM sessions').first()).n,4);
 t.diagnostic(JSON.stringify({baseline:candidate.source,candidate:candidate.output,runtime:sha(runtime),exactRoutes:candidate.paths,saved:saved.seq,receipts:saved.receipts.length,officialAcceptance:false}));
});
