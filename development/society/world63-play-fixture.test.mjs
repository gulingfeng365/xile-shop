import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {test} from 'node:test';
import {national} from '../../site/city2d-grid.js';
import {streetStops} from '../../site/city2d-geometry.js';

const origin='http://127.0.0.1:24680', api='/api/world/world63/society';
const build=fileURLToPath(new URL('../../tools/build-city2d-worker.py',import.meta.url));
const command={type:'shop',firm:6,price:18,request:'fixture-buy-idempotent'};
function request(f,path,{issued,mode='national-63',body,host=origin,owner=origin}={}){
 return f.fetch(new Request(host+path,{method:body?'POST':'GET',headers:{
  Origin:owner,'Content-Type':'application/json',...(mode?{'X-Xile-Map-Mode':mode}:{}),
  ...(issued?{Cookie:issued}:{})
 },...(body?{body:JSON.stringify(body)}:{})}))
}
async function login(f){
 const response=await request(f,'/fixture-login');
 assert.equal(response.status,302);
 assert.equal(response.headers.get('location'),'/open-world');
 const cookie=response.headers.get('set-cookie');
 assert.match(cookie,/^__Host-xile_session=[^;]+; Secure; HttpOnly; SameSite=Lax; Path=\/$/);
 return cookie.split(';')[0]
}

test('fixture only accepts loopback, nationally compiled routes and the official-shaped synthetic cookie',async()=>{
 const code=execFileSync('python',[build,'--world63-play-fixture'],{encoding:'utf8',maxBuffer:12_000_000});
 const transformed=code.replace("'./world63-play-fixture.mjs'",JSON.stringify(new URL('./world63-play-fixture.mjs',import.meta.url).href));
 const {default:make}=await import('data:text/javascript;base64,'+Buffer.from(transformed).toString('base64'));
 assert.throws(()=>make({origin:'https://production.example'}));
 if(!national){
  assert.throws(()=>make({origin}),/CITY_NATIONAL/);
  return
 }
 const external=globalThis.fetch;
 globalThis.fetch=()=>{throw Error('No network allowed in test')};
 const f=make({origin}),paused=make({origin,paused:true});
 try{
  assert.equal(f.scheduled,undefined);
  assert.equal((await request(f,'/fixture-login',{host:'https://outside.invalid'})).status,404);
  assert.equal((await request(f,'/open-world')).status,401);
  assert.equal((await request(f,api)).status,401);
  const issued=await login(f);
  assert.equal((await request(f,api,{issued:issued.replace('__Host-xile_session','trial_id')})).status,401);
  assert.deepEqual(f.audit(),{users:1,world:0,receipts:0,positions:0});
  const page=await request(f,'/open-world',{issued});
  const html=await page.text();
  assert.equal(page.status,200);
  assert.match(html,/<html data-module="open-world" data-nation="63"/);
  assert.match(html,/<body data-world63-fixture-play>/);
  assert.match(html,/\/world63-assets\/city2d.js\?v=w63play1/);
  assert.match(page.headers.get('content-security-policy'),/connect-src http:\/\/127.0.0.1:24680\/api\/world\/world63\/society http:\/\/127.0.0.1:24680\/api\/world\/world63\/society\/presence;/);
  for(const path of ['/life','/city2d','/city2d.js','/city-lab','/explore','/api/world/society','/api/world/society/presence'])
   assert.equal((await request(f,path,{issued,body:{room:'street',x:160,y:200}})).status,404,path);
  for(const mode of ['', 'legacy']){
   assert.equal((await request(f,api,{issued,mode,body:command})).status,403);
   assert.equal((await request(f,api+'/presence',{issued,mode,body:{room:'street',x:160,y:200}})).status,403);
  }
  assert.equal((await request(f,api,{issued,body:command,owner:'http://127.0.0.1:9999'})).status,403);
  assert.deepEqual(f.audit(),{users:1,world:0,receipts:0,positions:0});

  const before=await (await request(f,api,{issued})).json();
  assert.equal(before.preview,true);
  assert.deepEqual(before.me.bag,{});
  assert.equal(before.account.deposit,2000);
  const [x,y]=streetStops.home;
  const pos=await request(f,api+'/presence',{issued,body:{room:'street',x,y}});
  assert.equal(pos.status,200);
  assert.equal(f.audit().positions,1);
  const purchase=await request(f,api,{issued,body:command});
  assert.equal(purchase.status,200);
  const bought=await purchase.json();
  assert.equal(bought.account.deposit,1982);
  assert.equal(bought.me.bag['6'],1);
  const replay=await (await request(f,api,{issued,body:command})).json();
  assert.equal(replay.replay,true);
  assert.equal(replay.account.deposit,1982);
  assert.equal(replay.me.bag['6'],1);
  assert.equal(f.audit().receipts,1);
  const second=await login(f);
  const other=await (await request(f,api,{issued:second})).json();
  assert.equal(other.account.deposit,2000);
  assert.deepEqual(other.me.bag,{});
  assert.equal((await request(f,'/api/world/transit',{issued})).status,404);
  assert.equal((await request(f,'/api/world/transit',{issued,body:{op:'reserve'}})).status,404);

  const frozen=await login(paused);
  const rejected=await request(paused,api,{issued:frozen,body:command});
  assert.equal(rejected.status,409);
  assert.match((await rejected.json()).error,/世界时钟已暂停/);
  const skipped=await request(paused,api+'/presence',{issued:frozen,body:{room:'street',x,y}});
  assert.equal(skipped.status,200);
  assert.equal((await skipped.json()).paused,true);
  assert.deepEqual(paused.audit(),{users:1,world:0,receipts:0,positions:0});
 }finally{globalThis.fetch=external;f.close();paused.close()}
});

test('explicit isolated play shares the existing bank, market, jobs and actor-scoped quotes', {skip:!national},async()=>{
 const {world63PlayFixture}=await import('./world63-play-fixture.mjs');
 const f=world63PlayFixture({},{origin,linked:true});
 const local=async()=>{
  const r=await request(f,'/fixture-login'),cookie=r.headers.get('set-cookie');
  assert.match(cookie,/^trial_id=[^;]+; HttpOnly; SameSite=Lax; Path=\/$/);
  return cookie.split(';')[0]
 };
 try{
  const issued=await local(),second=await local();
  const read=async cookie=>{
   const r=await request(f,api+'?crew=0',{issued:cookie});
   const text=await r.text();assert.equal(r.status,200,text.slice(0,140));return JSON.parse(text)
  };
  const v=await read(issued),peer=await read(second);
  assert.ok(v.finance.credit.verified&&v.homeMarket&&v.career&&v.labor&&v.activities);
  assert.notEqual(v.linked.scope,peer.linked.scope);
  const body={type:'finance',scope:v.linked.scope,tick:v.tick,revision:v.finance.revision,
   ...v.finance.offers.find(q=>q.op==='save'),request:'local-term-001'};
  assert.equal((await request(f,api,{issued:second,body})).status,409);
  const response=await request(f,api,{issued,body});
  assert.equal(response.status,200);
  assert.equal((await read(issued)).account.deposit,1900);
  assert.equal((await read(second)).account.deposit,2000);
  assert.equal(f.audit().receipts,1)
 }finally{f.close()}
});
