// In-memory exact deployed Worker test. stdin: JSON line {modules:[{name,hash,encoded:{base64}}], assets, candidateSha}; no production data.
import vm from 'node:vm';import {gunzipSync} from 'node:zlib';import {createHash,webcrypto} from 'node:crypto';import {DatabaseSync} from 'node:sqlite';import assert from 'node:assert/strict';
const sha=s=>createHash('sha256').update(s).digest('hex');const chunks=[];
for await (const c of process.stdin){chunks.push(c);if(c.includes(10))break}
const input=JSON.parse(Buffer.concat(chunks).toString('utf8')),defs=new Map();
for(const m of input.modules){const raw=gunzipSync(Buffer.from(m.encoded.base64,'base64'));assert.equal(sha(raw),m.hash,m.name);defs.set(m.name,raw.toString('utf8'))}
assert.equal(defs.size,12);assert.equal(sha(defs.get('worker.js')),input.candidateSha);
const ctx=vm.createContext({Request,Response,Headers,URL,URLSearchParams,TextDecoder,TextEncoder,Blob,ReadableStream,WritableStream,TransformStream,CompressionStream,DecompressionStream,crypto:webcrypto,atob,btoa,console,setTimeout,clearTimeout,structuredClone,fetch:async()=>{throw Error('unexpected outbound fetch')}});
const modMap=new Map();
const resolve=specifier=>specifier.replace(/^\.\//,'');
const linker=async(specifier)=>{const m=modMap.get(resolve(specifier));if(!m)throw Error('unknown module '+specifier);return m};
for(const [name,code] of defs){modMap.set(name,new vm.SourceTextModule(code,{context:ctx,identifier:name,importModuleDynamically:async s=>{const m=await linker(s);if(m.status==='unlinked')await m.link(linker);if(m.status==='linked')await m.evaluate();return m}}))}
const main=modMap.get('worker.js');await main.link(linker);await main.evaluate();const app=main.namespace.default;assert.equal(typeof app.fetch,'function');
const sqlite=new DatabaseSync(':memory:');sqlite.exec('CREATE TABLE users(id TEXT PRIMARY KEY);CREATE TABLE sessions(token_hash TEXT,user_id TEXT,expires_at TEXT);CREATE TABLE society_world(singleton INTEGER,version INTEGER,body TEXT);INSERT INTO society_world VALUES(1,534,NULL)');
const token='district-static-qa-token';sqlite.prepare('INSERT INTO users VALUES(?)').run('qa');sqlite.prepare('INSERT INTO sessions VALUES(?,?,?)').run(sha(token),'qa','2099-01-01T00:00:00Z');
let sessionReads=0;
const DB={prepare(sql){if(/\b(?:UPDATE|DELETE|INSERT|REPLACE)\b/i.test(sql))throw Error('unexpected production-like write: '+sql.slice(0,80));return {bind(...args){return {first:async()=>{if(sql.includes('FROM sessions')){sessionReads++;return sqlite.prepare(sql).get(...args)??null}return null},all:async()=>({results:[]}),run:async()=>{throw Error('unexpected write')}}},first:async()=>null,all:async()=>({results:[]})}}};
const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',XILE_DB:DB,WORLD_CLOCK:{fetch:async()=>Response.json({ok:true,worldMs:1804568300000,serverMs:1798211063492,paused:false,rate:1.5,protocol:'world63-dual-phase-v1',motionMs:36754492623,revision:3,offsetMinutes:480})}};
const base='https://xn--fjqs1p.shop',cookie='__Host-xile_session='+token,context={waitUntil(){},passThroughOnException(){}};
const req=(path,signed=true,method='GET')=>app.fetch(new Request(base+path,{method,headers:signed?{Cookie:cookie,'X-Xile-Map-Mode':'national-63'}:{}}),env,context);
const staticResults=[];
for(const a of input.assets){if(a.path==='/open-world.html')continue;const path='/world63-assets'+a.path+'?v=fixture';
 const r=await req(path);assert.equal(r.status,200,a.path);assert.match(r.headers.get('content-type')??'',/javascript/);
 const body=await r.text();assert.equal(sha(body),a.sha,a.path);const head=await req(path,true,'HEAD');assert.equal(head.status,200);assert.equal(await head.text(),'');
 staticResults.push({asset:a.path,status:r.status,sha:sha(body),head:head.status});
}
assert.equal((await req('/world63-assets/no-such-infill.js')).status,404);
assert.equal((await req('/world63-assets/city2d-district-infill.js',true,'POST')).status,405);
const parent=gunzipSync(Buffer.from(input.parentPacked.base64,'base64')).toString('utf8');assert.equal(sha(parent),'66070dd7d3d3f1ffc3723e9035ab69666adf9e97f5e80c374c9497880f83fa3d');
const packed=Object.fromEntries([...parent.matchAll(/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]));
for(const path of ['/city2d-grid.js','/city2d-residential-units.js','/city2d-geometry.js','/city2d-formal-population-panel.js']){
 if(!packed[path])continue;
 const expected=sha(gunzipSync(Buffer.from(packed[path],'base64'))),r=await req('/world63-assets'+path);
 assert.equal(r.status,200,path);assert.equal(sha(await r.text()),expected,path);
 staticResults.push({asset:path,status:r.status,sha:expected,unchanged:true});
}
const no=await req('/open-world',false);assert.equal(no.status,401);
const pg=await req('/open-world');assert.equal(pg.status,200);const html=await pg.text();assert.ok(html.includes('districtInfill692-8e069f14'));assert.ok(sessionReads>0);
assert.equal(sqlite.prepare('SELECT count(*) n FROM users').get().n,1);assert.equal(sqlite.prepare('SELECT version FROM society_world').get().version,534);
console.log(JSON.stringify({main:input.candidateSha,modules:defs.size,allExact:true,staticResults,signedPageStatus:pg.status,unsignedPageStatus:no.status,sessionReads,fixtureUnchanged:true,productionWrites:0}));sqlite.close();
