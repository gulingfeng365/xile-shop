import {test} from 'node:test';import {readFileSync} from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {DatabaseSync} from 'node:sqlite';import {wrapNational} from './entry.mjs';import {QA6_DRIVE_ORIGIN as qa} from '../../../society/world63-qa6-native-egress.mjs';
const root=new URL('../../../../',import.meta.url),main='https://xn--fjqs1p.shop',old='https://qa5.xn--fjqs1p.shop',path='/api/world/world63/society',uid='qa6-fixture',cid='cid6',other='other-fixture';
const {bundle,bundleDigest,releaseDigest}=JSON.parse(readFileSync(new URL('tools/fixtures/world63-qa5-map-r1049-public-bundle.json',root),'utf8')),dir=new URL('../rail-map/',import.meta.url),hash=b=>createHash('sha256').update(b).digest('hex');
const available=!!process.env.CITY_NATIONAL;
test('real signed bundle QA6 exact own page and public geometry, default-off, other role and QA5 unchanged',{skip:!available},async t=>{
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());sql.exec('CREATE TABLE users(id TEXT PRIMARY KEY,username TEXT);CREATE TABLE shop_admins(uid TEXT);CREATE TABLE society_entities(kind TEXT,entity_id TEXT,body TEXT,revision INTEGER);CREATE TABLE society_world(singleton INTEGER,version INTEGER,body TEXT);');
 sql.prepare("INSERT INTO society_world VALUES(1,9,'{\"format\":2}')").run();
 for(const [id,username]of [[uid,'xile_qa_06'],[other,'ordinary']]){
  sql.prepare('INSERT INTO users VALUES(?,?)').run(id,username);sql.prepare("INSERT INTO society_entities VALUES('people',?,?,1)").run(id,JSON.stringify({cid:id===uid?cid:'othercid',generation:1,health:100,caravan:{plate:'喜A01',purchased:10,model:1,condition:100}}))}
 const d1={prepare:q=>({bind:(...a)=>({first:async()=>sql.prepare(q).get(...a)??null})})},e={XILE_DB:d1,XILE_OWNER_UID:'unrelated-admin',WORLD63_SIGNED_ORDINARY_EGRESS_SCOPE:JSON.stringify({v:1,uid,cid,generation:1,expiresAt:Date.now()+600000}),XL_MAP_296_ASSETS:{fetch:r=>new Response(readFileSync(new URL(new URL(r.url).pathname.slice(bundle.prefix.length),dir)))}};
 const calls=[],html='<html data-nation="63"><head><link href="/world63-assets/city2d.css?v=prior"><link href="/world63-assets/city2d-build.css?v=prior"><script src="/world63-assets/city2d.js?v=prior"></script></head><body data-world63-owner-play></body></html>';
 const h0=(o)=>({headers:{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src "+o+path+"; frame-src 'none'"}});
 const base={fetch:r=>{const u=new URL(r.url);calls.push([u.origin,u.pathname]);return new Response(u.pathname==='/open-world'?html:'original-base',h0(u.origin))}},authorize=async r=>{const x=r.headers.get('X-Synthetic-Session')?.split('|');return x?.[0]===new URL(r.url).origin?x[1]:null};
 const w=wrapNational(base,{bundle,bundleDigest,releaseDigest,authorize,readClock:()=>null,names:null,patched:{},prior:[],readRelease:()=>releaseDigest}),req=(o,path,who=uid,cross=o)=>new Request(o+path,{headers:{Origin:o,'X-Synthetic-Session':cross+'|'+who}}),c={waitUntil(){}};
 const binding=async(o,who=uid)=>(await(await w.fetch(req(o,'/open-world',who),e,c)).text()).includes('nationalMapBinding');
 assert.equal(await binding(qa),false);assert.equal((await w.fetch(req(qa,bundle.prefix+'manifest.json'),e,c)).status,401);
 e.WORLD63_QA6_EGRESS_ACTIVE='qa6-native-egress-v1';assert.equal(await binding(qa),true);assert.equal(await binding(qa,other),false);assert.equal(await binding(old),false);assert.equal(await binding(main,other),true);
 assert.equal((await w.fetch(req(qa,bundle.prefix+'manifest.json',uid,main),e,c)).status,401);
 for(const p of ['manifest.json','directory.json','districts/YD-XL-XLC-YX.json']){
  const a=await w.fetch(req(qa,bundle.prefix+p),e,c);assert.equal(a.status,200);assert.equal(hash(Buffer.from(await a.arrayBuffer())),bundle.resources.find(x=>x.path===p).digest);
 }
 const a=await w.fetch(req(qa,path),e,c);assert.equal(await a.text(),'original-base');
 delete e.WORLD63_QA6_EGRESS_ACTIVE;assert.equal(await binding(qa),false);assert.equal((await w.fetch(req(qa,bundle.prefix+'directory.json'),e,c)).status,401);
});
