import test from 'node:test';import assert from 'node:assert/strict';import {Miniflare} from 'miniflare';
import {bundle} from './world63-pop-multi-service-build.mjs';import {verifyBindings} from './world63-pop-multi-service-bindings.mjs';
import {services,translate,flagKey,uidKey,multiServiceMode} from '../development/society/world63-pop-multi-service-registry.mjs';
import {adminCounter,adminSchema,realm} from '../development/society/world63-pop-admin-counter.mjs';
const formalId='11111111-1111-4111-b111-111111111111',adminId='22222222-2222-4222-b222-222222222222';
test('exact physical UUID and binding uniqueness required',()=>{
 const b=[{type:'d1',name:'XILE_DB',id:formalId},{type:'d1',name:'POP_ADMIN_PILOT_DB',id:adminId}];assert.ok(verifyBindings(b,{admin:adminId}));
 for(const bad of [[...b,{type:'d1',name:'PREFIX2',id:adminId}],b.slice(1),[{...b[0],id:null},b[1]]])assert.throws(()=>verifyBindings(bad,{admin:adminId}));
 assert.throws(()=>verifyBindings(b,{admin:formalId}));assert.throws(()=>verifyBindings(b,{}));
});
test('judicial, financial, media and manufacturing roles cannot claim an alternate performer or modify amount',()=>{
 assert.deepEqual(translate(services.judicial,'reviewer',{action:'review',choice:'complete',revision:4}),{op:'review',actor:'reviewer',dossier:'complete',rev:4});
 assert.equal(translate(services.judicial,'visitor',{action:'archive',revision:4,choice:'complete'}),null);
 assert.equal(translate(services.finance,'applicant',{action:'submit-statement',revision:2,choice:'match',amount:999}),null);
 assert.deepEqual(translate(services.finance,'teller',{action:'reconcile',revision:2,choice:'match'}),{op:'reconcile',actor:'teller',rev:2,statement:'match'});
 assert.equal(translate(services.media,'reader',{action:'review'}),null);
 assert.equal(translate(services.manufacturing,'inspector',{action:'mill',requestId:'0123456789abcdef'}),null);
});
test('bundled production gateway + native Workerd HTTP/D1: role separation, full administration receipt, read-only site, canary unchanged',async t=>{
 const code=await bundle(['admin']),m=services.admin,vars={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',[flagKey(m)]:multiServiceMode,...Object.fromEntries(m.roles.map(r=>[uidKey(m,r),'fixture-'+r]))};
 // Test-only principal injected at the outer edge. Live patch uses R486's original A2 session lookup.
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:code+'\nexport default {fetch:(r,e)=>fetchMultiService(r,e,q=>q.headers.get("X-Fixture"))}',bindings:vars,d1Databases:{XILE_DB:formalId,[m.db]:adminId}});t.after(()=>mf.dispose());
 const db=await mf.getD1Database(m.db),formal=await mf.getD1Database('XILE_DB');await formal.batch([formal.prepare('CREATE TABLE canary(n INTEGER)'),formal.prepare('INSERT INTO canary VALUES (17)')]);
 await db.batch(adminSchema.split(';').filter(s=>s.trim()).map(s=>db.prepare(s)));await db.prepare('INSERT INTO admin_pilot_marker VALUES(?,?)').bind(realm,'isolated-nonplayer').run();
 assert.equal((await adminCounter(db).initialize()).ok,true);
 const origin='http://isolated.invalid',url=origin+m.path,headers=r=>({'X-Fixture':'fixture-'+r,'X-Xile-Map-Mode':'national-63'});
 const req=(r,body=null,path=url,originHeader=origin)=>mf.dispatchFetch(path,{method:body?'POST':'GET',headers:{...headers(r),...(body?{'Origin':originHeader,'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
 assert.equal((await req('other')).status,404);assert.equal((await req('other',null,url+'/ui')).status,404);
 const ui=await req('clerk',null,url+'/ui');assert.equal(ui.status,200);const raw=await ui.text();assert.match(raw,/政务窗口/);assert.match(raw,/<script nonce=/);assert.match(ui.headers.get('content-security-policy'),/frame-ancestors 'none'/);
 let v=(await (await req('resident')).json()).view;
 assert.equal((await req('resident',{action:'review',choice:'register',revision:0})).status,403);
 assert.equal((await req('clerk',{action:'walk-clerk',revision:0},url,'http://different.invalid')).status,403);
 assert.equal((await req('resident',{action:'walk-resident',revision:0,actor:'clerk'})).status,403);
 const act=async(r,action,choice)=>{const res=await req(r,{action,revision:v.seq,...(choice?{choice}:{})});const o=await res.json();assert.equal(res.status,200,JSON.stringify(o));v=o.view;return v;};
 for(const r of m.roles){for(let i=0;i<140&&v.people[r].phase!=='arrived';i++)await act(r,'walk-'+r);assert.equal(v.people[r].doors,2);}
 await act('clerk','check-in');await act('resident','submit','register');await act('resident','submit','amend');
 const payload={action:'review',revision:v.seq,choice:'register'};const rows=await Promise.all((await Promise.all([req('clerk',payload),req('clerk',payload)])).map(r=>r.json()));assert.equal(rows.filter(o=>o.ok&&!o.view.replayed).length,1);
 v=(await(await req('resident')).json()).view;await act('clerk','review','amend');assert.deepEqual(v.receipts.map(x=>x.decision),['accepted-for-review','returned-incomplete']);assert.equal(v.supplies,0);
 assert.deepEqual(await formal.prepare('SELECT n FROM canary').first(),{n:17});
 t.diagnostic(JSON.stringify({http:200,sector:'admin',site:v.site,seq:v.seq,actions:v.receipts.map(x=>x.decision),onDuty:!!v.attendance,supplies:v.supplies,canary:17}));
});
