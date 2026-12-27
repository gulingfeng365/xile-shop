import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {approvedCatalogImport,importCatalogStaffingSeed} from './world63-pop-catalog-staffing-seed-import.mjs';
const {Miniflare}=await import(process.env.XILE_POP_NATIVE_D1_MODULE);
const seed=JSON.parse(readFileSync(new URL('./world63-pop-catalog-staffing-initial.json',import.meta.url),'utf8'));
const target={accountId:'0123456789abcdef0123456789abcdef',databaseId:'abc00000-1111-4111-8111-111111111111',databaseName:'xile-pop-catalog-staffing'};
const formalId='abc00000-2222-4222-8222-222222222222';
test('native Workerd D1 three atomic phases with lost-response retry, and reject mixed DB',async t=>{
 const mf=new Miniflare({host:'127.0.0.1',port:0,workers:[{name:'catalog-seed-native',compatibilityDate:'2025-04-01',modules:true,script:'export default {fetch(){return new Response("local")}}',
 d1Databases:{CATALOG:target.databaseId,XILE_DB:formalId}}]});t.after(()=>mf.dispose());
 const db=await mf.getD1Database('CATALOG'),formal=await mf.getD1Database('XILE_DB');
 let lose=false,n=0;const transport={
 describe:async(a,id)=>({verified:true,inventoryComplete:true,accountId:a,databaseId:id,databaseName:target.databaseName,bindings:[{name:'XILE_DB',databaseId:formalId,active:true}]}),
 read:async(a,id,{sql,params})=>{assert.equal(id,target.databaseId);return (await db.prepare(sql).bind(...params).all()).results},
 batch:async(a,id,stmts)=>{assert.equal(id,target.databaseId);await db.batch(stmts.map(q=>db.prepare(q.sql).bind(...q.params)));n++;if(lose){lose=false;throw Error('commit response lost')}}
 };
 const call=(x={})=>importCatalogStaffingSeed({seed,target,permit:approvedCatalogImport,transport,...x});
 let r=await call({maxPhases:1});assert.ok(r.ok,r.reason);assert.equal(r.phase,0);
 lose=true;assert.equal((await call({maxPhases:1})).ok,false);
 r=await call();assert.ok(r.ok,r.reason);assert.equal(r.phase,2);assert.equal(r.identities,14);assert.equal(r.receipts,0);
 const again=await call();assert.ok(again.ok,again.reason);assert.equal(again.replay,true);assert.equal(n,3);
 assert.equal((await formal.prepare("SELECT count(*) n FROM sqlite_master WHERE name LIKE 'pop_%' OR name LIKE 'xile_catalog_%'").first()).n,0);
 await db.prepare('CREATE TABLE dirty_fixture(id INT)').run();assert.equal((await call()).ok,false);assert.equal(n,3);
});

