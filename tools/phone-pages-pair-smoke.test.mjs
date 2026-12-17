import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {phonePagesPairSmoke} from './phone-pages-pair-smoke.mjs';

const fixtures=Object.fromEntries(await Promise.all(
 ['phone.html','phone.js','phone-own-call-receipt.js'].map(async name=>['/'+name,
  await readFile(new URL('../site/'+name,import.meta.url),'utf8')])
));
const privateHeaders={'Cache-Control':'private, no-store','Vary':'Cookie'};
const json=(label,status,headers=privateHeaders)=>Response.json({error:label},{status,headers});
function fixture(api,pages){
 const seen=[];
 return {seen,request:async (url,options)=>{
  assert.equal(url.origin,'https://xn--fjqs1p.shop');
  assert.equal(options.credentials,'omit');assert.equal(options.redirect,'manual');assert.equal(options.body,undefined);
  assert.equal(new Headers(options.headers).get('cookie'),null);
  assert.equal(new Headers(options.headers).get('origin'),null);
  seen.push([options.method,url.pathname+url.search]);
  if(url.pathname.startsWith('/api/')){
   assert.equal(url.pathname+url.search,'/api/world/world63/society?feed=own-call-receipt');
   assert.equal(new Headers(options.headers).get('x-xile-map-mode'),'national-63');
   if(options.method==='GET')return api==='foreign-login'?json('另一服务需要登录。',401):json('请先登录官网账号。',401);
   assert.equal(options.method,'OPTIONS');
   if(api==='legacy')return json('请求方法不支持。',405,{...privateHeaders,Allow:'GET, POST'});
   if(api==='foreign-405')return json('方法不支持。',405,{...privateHeaders,Allow:'GET'});
   return json('仅允许读取。',405,{...privateHeaders,Allow:'GET'});
  }
  assert.equal(options.method,'GET');
  if(url.pathname==='/phone')return new Response(pages==='old'?'<script src="/phone.js?v=47"></script>':fixtures['/phone.html'],
    {headers:{'Content-Type':'text/html; charset=utf-8'}});
  const payload=fixtures[url.pathname];
  assert.equal(typeof payload,'string');
  const wrong=url.pathname.includes('own-call')&&(pages==='stale-module'||pages==='spa-fallback');
  return new Response(wrong?payload+' ':payload,
   {headers:{'content-type':wrong&&pages==='spa-fallback'?'text/html':'text/javascript; charset=utf-8'}});
 }}
}
test('new Worker and exact Pages assets pass; the probe never sends a session, body or mutating method',async()=>{
 const f=fixture('new','new'),r=await phonePagesPairSmoke(f.request);
 assert.deepEqual(r,{ok:true,api:'ready',pages:'ready',anonymousGET:401,anonymousOPTIONS:405,allowedMethods:['GET'],
  pagesStatuses:[200,200,200],acceptance:'public-read-only-probe'});
 assert.deepEqual(f.seen.map(x=>x[0]),['GET','OPTIONS','GET','GET','GET']);
});
test('two correct status codes alone cannot accept an older or unrelated Worker',async()=>{
 for(const candidate of ['legacy','foreign-login','foreign-405']){
  const f=fixture(candidate,'new'),r=await phonePagesPairSmoke(f.request);
  assert.equal(r.ok,false);assert.equal(r.pages,'ready');assert.equal(r.anonymousGET,401);assert.equal(r.anonymousOPTIONS,405);
  assert.equal(r.api,candidate==='legacy'?'legacy-router':'unverified')
 }
});
test('API-first preflight works before any Pages asset is read or accepted',async()=>{
 const f=fixture('new','old');
 const api=await phonePagesPairSmoke(f.request,{apiOnly:true});
 assert.equal(api.ok,true);assert.equal(api.pages,'not-checked');assert.equal(f.seen.length,2);
 const pairs=await phonePagesPairSmoke(f.request);
 assert.equal(pairs.ok,false);assert.equal(pairs.pages,'old-or-mismatched');
});
test('200 is not enough: wrong bytes or a Pages HTML fallback block release pairing',async()=>{
 for(const state of ['stale-module','spa-fallback']){
  const f=fixture('new',state);const paired=await phonePagesPairSmoke(f.request);
  assert.equal(paired.api,'ready');assert.deepEqual(paired.pagesStatuses,[200,200,200]);
  assert.equal(paired.pages,'old-or-mismatched');assert.equal(paired.ok,false)
 }
});
