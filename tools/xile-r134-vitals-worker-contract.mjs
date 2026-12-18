import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
// Strictly local attestation. Run with local pinned raw/candidate paths; never connects to Cloudflare.
const [base,candidate]=process.argv.slice(2);
if(!base||!candidate)throw new Error('usage: node tools/xile-r134-vitals-worker-contract.mjs <base> <candidate>');
const prev=(await import(pathToFileURL(base).href)).default;
const next=(await import(pathToFileURL(candidate).href)).default;
const h=v=>createHash('sha256').update(v).digest('hex');
const toggles={SOCIETY:'enabled',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_OWNER_ROLLOUT:'owner-approved-v1'};
const token='local-synthetic-vitals-session-61f6b28c';
let queries=0,clocks=0;
const cfg={...toggles,XILE_DB:{
 prepare(sql){assert.match(sql,/SELECT s.user_id FROM sessions s JOIN users/);queries++;
 return {bind(hash,after){assert.equal(hash,h(token));assert.ok(after);return {async first(){return {user_id:'only-synthetic-fixture'}}}}}
 }
},WORLD_CLOCK:{async fetch(){clocks++;return Response.json({protocol:'world63-dual-phase-v1',worldMs:100000,motionMs:1000,paused:false,rate:1.5,revision:1})}}};
function request(w,p,{method='GET',auth=false}={}){
 return w.fetch(new Request('https://xn--fjqs1p.shop'+p,{method,headers:auth?{cookie:'__Host-xile_session='+token}:{}}),cfg,{waitUntil(){}})
}
const assets={
 '/city2d.js':'75c60d27dd722f118828a6bd2461b96aac3fae883a850fd042f63db70f6a7cbb',
 '/city2d-society.js':'04629501d919e1b99d5029ca9e33003967f444e42d0a16247764e2cc66674e60',
 '/city2d-vitals-resume.js':'20c6326dba0c6de2f09bf76e37d8cdd7c26d7a3309286b3bd4b633f5dbae8be3',
};
test('exact pinned base and candidate preserve unauthenticated page gate',async()=>{
 for(const w of [prev,next]){
  const r=await request(w,'/open-world');
  assert.equal(r.status,401);
  assert.equal(r.headers.get('cache-control'),'private, no-store')
 }
 assert.equal(queries,0);assert.equal(clocks,0);
});
test('authenticated synthetic browser entry resolves exact new HTML and versioned imports',async()=>{
 const r=await request(next,'/open-world',{auth:true});
 assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'private, no-store');
 const page=await r.text();
 assert.equal(h(page),'3700c699e8969f95d9a9e32e3f77f49ba2f1d82bc3b58c5703d82a87c2beabd3');
 const entries=[
 ['/city2d.js','w63owner2-bridge-walk-c4086f1-dayjob-unit-vitals-58448ab'],
 ['/city2d-society.js','w63owner2-bridge-walk-1b54df3-vitals-58448ab'],
 ['/city2d-vitals-resume.js','w63owner2-bridge-walk-vitals-58448ab']
 ];
 let prior=page;
 for(const [path,v] of entries){
  assert.ok(prior.includes(path.slice(1)+'?v='+v),path);
  const a=await request(next,'/world63-assets'+path+'?v='+v);
  assert.equal(a.status,200);
  assert.match(a.headers.get('content-type'),/^text\/javascript/);
  assert.equal(a.headers.get('cache-control'),'private, no-store');
  prior=await a.text();assert.equal(h(prior),assets[path]);
 }
 assert.equal(queries,1);assert.equal(clocks,1);
});
test('new module is absent in base, HEAD is empty, POST denied; no persistent writes',async()=>{
 const p='/world63-assets/city2d-vitals-resume.js';
 assert.equal((await request(prev,p)).status,404);
 const head=await request(next,p,{method:'HEAD'});assert.equal(head.status,200);assert.equal(await head.text(),'');
 assert.equal((await request(next,p,{method:'POST'})).status,405);
 assert.equal(queries,1);assert.equal(clocks,1);
});
