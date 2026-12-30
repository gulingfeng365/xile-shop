import {test,before,after,mock} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {DatabaseSync} from 'node:sqlite';
import {QA5_MAP_ORIGIN,QA5_MAP_MAX_UNTIL,qa5MapAuthorize} from './qa5-map-identity.mjs';
import {createReviewedMapAssets} from '../worker-bundle-map.mjs';
import {pathToFileURL} from 'node:url';
import {wrapNational as sourceWrap} from './entry.mjs';
const wrapNational=process.env.QA5_PACKED_WRAPPER?(await import(pathToFileURL(process.env.QA5_PACKED_WRAPPER))).wrapNational:sourceWrap;
const oldWrap=process.env.QA5_BASE_ENTRY?(await import(pathToFileURL(process.env.QA5_BASE_ENTRY))).wrapNational:null;

const main='https://xn--fjqs1p.shop',qa=QA5_MAP_ORIGIN,qa1='https://qa1.xn--fjqs1p.shop';
const qaId='isolated-ordinary-5',ownerId='isolated-owner',qa1Id='isolated-ordinary-1',otherId='isolated-other';
const goodScope=()=>({qa1:{uid:qa1Id,cid:'isolated-cid-1',generation:1},qa5:{uid:qaId,cid:'isolated-cid-5',generation:2},factory:7,crossCityBuyer:18,localBuyer:null});
const roles={ [qaId]:'isolated-cid-5',[ownerId]:'isolated-cid-owner',[qa1Id]:'isolated-cid-1',[otherId]:'isolated-cid-other'};
const raw=process.env.QA5_PUBLIC_BUNDLE,dir=process.env.QA5_PUBLIC_MAP;
const signed=!!(raw&&dir);
const signedTest=(name,fn)=>test(name,{skip:!signed?'provide QA5_PUBLIC_BUNDLE and QA5_PUBLIC_MAP exact public signed fixture':false},fn);
const desc=signed?JSON.parse(readFileSync(raw)):null,{bundle,bundleDigest,releaseDigest}=desc??{};
const sha=b=>createHash('sha256').update(b).digest('hex');
if(signed)assert.equal(sha(JSON.stringify(bundle)+'\n'),bundleDigest);
const readPublic=path=>{
 const bytes=readFileSync(resolve(dir,path)),ref=bundle.resources.find(r=>r.path===path);
 assert(ref&&ref.bytes===bytes.length);assert.equal(sha(bytes),ref.digest);return bytes;
};
if(signed)for(const p of ['manifest.json','directory.json','districts/YD-XL-XLC-YX.json'])readPublic(p);
const exactPaths=['manifest.json','directory.json','districts/YD-XL-XLC-YX.json'];
const HTML='<html data-nation="63"><head><link href="/world63-assets/city2d.css?v=prior"><link href="/world63-assets/city2d-build.css?v=prior"><script src="/world63-assets/city2d.js?v=prior"></script></head><body data-world63-owner-play data-current-user-controls></body></html>';
function fixture(){
 const sql=new DatabaseSync(':memory:');sql.exec('CREATE TABLE users(id TEXT PRIMARY KEY);CREATE TABLE shop_admins(uid TEXT);CREATE TABLE society_entities(kind TEXT,entity_id TEXT,body TEXT,revision INTEGER);CREATE TABLE society_world(singleton INTEGER,version INTEGER,body TEXT);');
 sql.prepare('INSERT INTO society_world VALUES(1,10,?)').run(JSON.stringify({format:2}));
 const put=(uid,body)=>sql.prepare('UPDATE society_entities SET body=? WHERE entity_id=?').run(JSON.stringify(body),uid);
 const person=(uid)=>({cid:roles[uid],generation:uid===qaId?2:1,health:100,deceased:0,lifeStatus:'alive',suspended:0,incident:null});
 for(const uid of Object.keys(roles)){sql.prepare('INSERT INTO users VALUES(?)').run(uid);sql.prepare('INSERT INTO society_entities VALUES(?,?,?,1)').run('people',uid,JSON.stringify(person(uid)))}
 sql.prepare('INSERT INTO shop_admins VALUES(?)').run(ownerId);
 const seen=[],authCalls=[],baseCalls=[],assets=[];
 const env={XILE_DB:{prepare(query){return {bind(arg){seen.push({query,arg});return {first:async()=>sql.prepare(query).get(arg)??null}}}}},XILE_OWNER_UID:ownerId,WORLD63_QA_MANUFACTURING_SCOPE:JSON.stringify(goodScope()),XL_MAP_296_ASSETS:{fetch(req){const u=new URL(req.url);assets.push(u.origin);assert.equal(u.origin,main);return new Response(readPublic(u.pathname.slice(bundle.prefix.length)))}}};
 // Synthetic original host-only sessions, never real credentials. A main
 // session is rejected when supplied on the QA host and vice versa.
 const authorize=async req=>{const o=new URL(req.url).origin,uid=req.headers.get('X-Isolated-Session');authCalls.push(o);if(!uid)return null;const [host,who]=uid.split('|');return host===o&&Object.hasOwn(roles,who)?who:null};
 const req=(host,path,who=qaId,opts={})=>{
  const h=new Headers(opts.headers??{});if(who!==null)h.set('X-Isolated-Session',host+'|'+who);
  return new Request(host+path,{...opts,headers:h})
 };
 const base={fetch(req){const u=new URL(req.url);baseCalls.push({origin:u.origin,path:u.pathname,method:req.method});return u.pathname==='/open-world'
 ?new Response(HTML,{headers:{'Content-Type':'text/html; charset=utf-8','X-Original':'retained','Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src "+u.origin+"/api/world/world63/society; frame-src 'none'"}})
 :new Response('original-base:'+u.pathname,{headers:{'X-Original':'retained'}})}};
 const cfg={bundle,bundleDigest,releaseDigest,authorize,readClock:()=>null,names:null,patched:{'/city2d.css':gzipSync(Buffer.from('isolated public css')).toString('base64')},prior:['/city2d-grid.js'],readRelease:()=>releaseDigest};
 const worker=until=>wrapNational(base,{...cfg,qa5MapUntil:until});
 return {env,put,person,req,base,cfg,worker,seen,authCalls,baseCalls,assets,sql};
}
// Only this isolated test process uses a stable wall-time inside the approved
// window. Production code always reads the real Date.now.
before(()=>mock.method(Date,'now',()=>QA5_MAP_MAX_UNTIL-1200000));
after(()=>mock.restoreAll());
const future=()=>Date.now()+600000;
const ctx={waitUntil(){}};
const page=async(w,f,host=qa,who=qaId)=>w.fetch(f.req(host,'/open-world',who),f.env,ctx);
const get=(w,f,path,who=qaId,opts={})=>w.fetch(f.req(qa,bundle.prefix+path,who,opts),f.env,ctx);
const hasBinding=async r=>(await r.text()).includes('nationalMapBinding');
signedTest('real bundle and public bytes: main unchanged, QA exact active host shares identical pinned resources and own CSP',async()=>{
 const f=fixture(),fresh=f.worker(future());
 const newPage=await page(fresh,f,main,otherId);
 if(oldWrap){const oldPage=await page(oldWrap(f.base,f.cfg),f,main,otherId);assert.equal(oldPage.headers.get('Content-Security-Policy'),newPage.headers.get('Content-Security-Policy'));assert.equal(await oldPage.text(),await newPage.text());}
 else{assert(newPage.headers.get('Content-Security-Policy').includes(main+bundle.prefix));assert(await hasBinding(newPage));}
 const opened=await page(fresh,f);assert.equal(opened.status,200);assert.equal(opened.headers.get('X-World63-Map'),bundle.pin.revision);
 const csp=opened.headers.get('Content-Security-Policy');assert(csp.includes(qa+bundle.prefix));assert(!csp.includes(main+bundle.prefix));
 const body=await opened.text();assert(body.includes(JSON.stringify(bundle.pin)));assert(body.includes('data-current-user-controls'));
 for(const p of exactPaths){
  const a=await get(fresh,f,p),b=await fresh.fetch(f.req(main,bundle.prefix+p,otherId),f.env,ctx);
  assert.equal(a.status,200);assert.equal(b.status,200);
  const bytes=Buffer.from(await a.arrayBuffer());assert.equal(sha(bytes),sha(Buffer.from(await b.arrayBuffer())));assert.equal(sha(bytes),sha(readPublic(p)));
  assert.equal(a.headers.get('Cache-Control'),'private, no-store');assert.equal(a.headers.get('Vary'),'Cookie');
 }
 const head=await get(fresh,f,'manifest.json',qaId,{method:'HEAD'});assert.equal(head.status,200);assert.equal((await head.arrayBuffer()).byteLength,0);
 assert(f.assets.every(x=>x===main));f.sql.close();
});
signedTest('QA static assets exact original bytes; old QA path stays original; default OFF and wrong identity cannot obtain signed assets',async()=>{
 const f=fixture(),w=f.worker(future()),off=f.worker(undefined);
 const css=bundle.browser.prefix+'city2d.css?v=isolated';const response=await w.fetch(f.req(qa,css),f.env,ctx);
 assert.equal(await response.text(),'isolated public css');assert.equal(response.headers.get('Vary'),'Cookie');
 const fallback=await w.fetch(f.req(qa,bundle.browser.prefix+'city2d-grid.js'),f.env,ctx);assert.equal(await fallback.text(),'original-base:/world63-assets/city2d-grid.js');assert.equal(f.baseCalls.at(-1).origin,qa);
 assert.equal((await w.fetch(f.req(qa,css,otherId),f.env,ctx)).status,403);
 assert.equal((await off.fetch(f.req(qa,css),f.env,ctx)).status,403);
 assert.equal(await hasBinding(await page(off,f)),false);
 const excessive=f.worker(QA5_MAP_MAX_UNTIL+1);assert.equal(await hasBinding(await page(excessive,f)),false);assert.equal((await get(excessive,f,'manifest.json')).status,401);assert.equal((await excessive.fetch(f.req(qa,css),f.env,ctx)).status,403);
 const maximum=f.worker(QA5_MAP_MAX_UNTIL);assert.equal((await get(maximum,f,'manifest.json')).status,200);
 assert.equal((await w.fetch(f.req(qa,'/world63-assets/national/wrong/city2d.css'),f.env,ctx)).status,404);
 for(const path of ['/account','/api/world/world63/society','/api/world/world63/society/presence','/world63-assets/city2d.css']){
  const x=await w.fetch(f.req(qa,path),f.env,ctx);assert.equal(await x.text(),'original-base:'+path);
 }
 f.sql.close();
});
signedTest('ordinary other account, anonymous, owner, QA1, wrong host and cross-host cookie cannot enter QA5 map',async()=>{
 const f=fixture(),w=f.worker(future());
 for(const who of [null,ownerId,qa1Id,otherId]){
  assert.equal(await hasBinding(await page(w,f,qa,who)),false);
  assert.equal((await get(w,f,'manifest.json',who)).status,401);
 }
 assert.equal(await hasBinding(await page(w,f,qa1,qa1Id)),false);
 assert.equal(await hasBinding(await page(w,f,'https://qa5.other.invalid',qaId)),false);
 const cross=new Request(qa+bundle.prefix+'manifest.json',{headers:{'X-Isolated-Session':main+'|'+qaId}});
 assert.equal((await w.fetch(cross,f.env,ctx)).status,401);f.sql.close();
});
signedTest('scope revoked/malformed or swapped, current CID/generation, role, dead/suspended/incident and expired window deny',async()=>{
 const f=fixture(),w=f.worker(future());
 const valid=f.env.WORLD63_QA_MANUFACTURING_SCOPE;
 for(const x of [null,'bad',JSON.stringify({...goodScope(),qa5:{...goodScope().qa5,uid:ownerId}}),JSON.stringify({...goodScope(),qa5:goodScope().qa1}),JSON.stringify({...goodScope(),qa5:{...goodScope().qa5,cid:'wrong'}})]){
  f.env.WORLD63_QA_MANUFACTURING_SCOPE=x;assert.equal((await get(w,f,'manifest.json')).status,401);
 }
 f.env.WORLD63_QA_MANUFACTURING_SCOPE=valid;
 for(const x of [{cid:'wrong'},{generation:3},{health:0},{deceased:1},{lifeStatus:'deceased'},{suspended:1},{incident:{stage:'active'}}]){
  f.put(qaId,{...f.person(qaId),...x});assert.equal((await get(w,f,'manifest.json')).status,401);
 }
 f.put(qaId,f.person(qaId));f.sql.prepare('INSERT INTO shop_admins VALUES(?)').run(qaId);assert.equal((await get(w,f,'manifest.json')).status,401);
 f.sql.prepare('DELETE FROM shop_admins WHERE uid=?').run(qaId);assert.equal((await get(w,f,'manifest.json')).status,200);
 const expired=f.worker(Date.now()-1);assert.equal((await get(expired,f,'manifest.json')).status,401);assert.equal(await hasBinding(await page(expired,f)),false);f.sql.close();
});
signedTest('exact origin, pin, content type and method enforced before scene; valid same-host scene calls original callback once with same identity',async()=>{
 const f=fixture(),w=f.worker(future()),path='scene/pose';
 const headers={'If-Match':'"'+bundle.pin.manifestDigest+'"','Content-Type':'application/json'};
 const post=h=>({method:'POST',headers:h,body:'{}'});
 assert.equal((await get(w,f,path,qaId,post({...headers,Origin:main}))).status,401);
 assert.equal((await get(w,f,path,qaId,post({...headers,Origin:qa1}))).status,401);
 assert.equal((await get(w,f,path,qaId,post({...headers,Origin:qa,'If-Match':'"wrong"'}))).status,412);
 assert.equal((await get(w,f,path,qaId,post({...headers,Origin:qa,'Content-Type':'text/plain'}))).status,403);
 assert.equal((await get(w,f,'manifest.json?bad=1')).status,404);
 assert.equal((await get(w,f,'manifest.json',qaId,post({...headers,Origin:qa}))).status,405);
 let hits=0,context;const host=await createReviewedMapAssets({bundle,bundleDigest,origin:qa,
 authorize:qa5MapAuthorize(f.cfg.authorize,future()),readActive:()=>({status:'verified-active',bundleDigest,releaseDigest,pin:bundle.pin}),readAsset:async path=>{const b=readPublic(path.slice(bundle.prefix.length));return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)},
 scene:async(req,env,c)=>{hits++;context=c;return Response.json({ok:true})}});
 assert.equal((await host.map(f.req(qa,bundle.prefix+path,qaId,post({...headers,Origin:qa})),f.env)).status,200);
 assert.equal(hits,1);assert.equal(context.user,qaId);assert.deepEqual(context.pin,bundle.pin);
 assert.equal((await host.map(f.req(qa,bundle.prefix+path,otherId,post({...headers,Origin:qa})),f.env)).status,401);assert.equal(hits,1);
 f.sql.close();
});
signedTest('grant can expire during original auth/database check and is never cached; no legacy QA mutations bypass',async()=>{
 const f=fixture();let clock=10;const g=qa5MapAuthorize(async(...args)=>{const x=await f.cfg.authorize(...args);clock=20;return x},15,{now:()=>clock});
 assert.equal(await g(f.req(qa,'/open-world'),f.env),null);assert.equal(f.seen.length,0);
 const w=f.worker(future());const old=await w.fetch(f.req(qa,'/api/world/world63/society',qaId,{method:'POST',headers:{Origin:qa,'Content-Type':'application/json'},body:'{}'}),f.env,ctx);
 assert.equal(await old.text(),'original-base:/api/world/world63/society');assert.equal(f.baseCalls.at(-1).method,'POST');assert.equal(f.seen.length,0);
 f.sql.close();
});

test('standalone gate is default-deny, exact current identity only and no database query for wrong user',async()=>{
 let queries=0;const env={XILE_OWNER_UID:ownerId,WORLD63_QA_MANUFACTURING_SCOPE:JSON.stringify(goodScope()),XILE_DB:{prepare(){return {bind(user){queries++;return {first:async()=>({uid:user,cid:roles[qaId],generation:2,admin:0,health:100,deceased:0,lifeStatus:'alive',suspended:0,incident:null})}}}}}};
 const request=(origin=qa)=>new Request(origin+'/open-world');
 const gate=qa5MapAuthorize(async()=>qaId,20,{now:()=>10});assert.equal(await gate(request(),env),qaId);assert.equal(queries,1);
 for(const user of [ownerId,qa1Id,otherId,null])assert.equal(await qa5MapAuthorize(async()=>user,20,{now:()=>10})(request(),env),null);
 assert.equal(await gate(request(main),env),null);for(const expiry of [undefined,Infinity,NaN,10,19.5,QA5_MAP_MAX_UNTIL+1])assert.equal(await qa5MapAuthorize(async()=>qaId,expiry,{now:()=>10})(request(),env),null);assert.equal(queries,1);
});
