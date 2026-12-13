import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
const source=await fs.readFile(new URL('worker-guard.js',import.meta.url),'utf8');
const key=await webcrypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...await webcrypto.subtle.exportKey('jwk',key.publicKey),kid:'fixtureKey'};
const host='https://preview.xile-shop.pages.dev', team='xile-ci.cloudflareaccess.com',aud='ab'.repeat(32),goodNames=['XILE_DB','XILE_WORLD_DB','XILE_ELECTION_DB'];
let calls=[];
const fetchMock=async url=>{assert.equal(url,'https://'+team+'/cdn-cgi/access/certs');return Response.json({keys:[jwk]});};
const guard=Function('fetch',`const XILE_PREVIEW_BUILD='${'a'.repeat(40)}';const pages_template_worker_default={fetch(){return new Response("APP")}};\n`+source.replace('export default xilePreviewWorker;','return xilePreviewWorker;'))(fetchMock);
function env(bad=null){
 return Object.fromEntries([['XILE_PREVIEW_MODE','isolated-preview-only'],['XILE_PREVIEW_ACCESS_TEAM',team],['XILE_PREVIEW_ACCESS_AUD',aud],...goodNames.map(n=>[n,{prepare(q){calls.push(n);assert.match(q,/FROM xile_preview_identity/);return {first:async()=>({binding:bad===n?'PRODUCTION':n})}}}])]);
}
const encoded=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
async function token(extra={}){
 const msg=encoded({alg:'RS256',kid:'fixtureKey'})+'.'+encoded({aud:[aud],iss:'https://'+team,exp:Math.floor(Date.now()/1000)+60,...extra});
 return msg+'.'+Buffer.from(await webcrypto.subtle.sign('RSASSA-PKCS1-v1_5',key.privateKey,new TextEncoder().encode(msg))).toString('base64url');
}
const make=async (path,body={},base=host)=>new Request(base+path,{headers:{'Cf-Access-Jwt-Assertion':await token(body)}});
test('guest gets no asset or database access',async()=>{calls=[];assert.equal((await guard.fetch(new Request(host+'/'),env())).status,404);assert.equal(calls.length,0);});
test('valid JWT and three independent markers',async()=>{const r=await guard.fetch(await make('/api/preview-health'),env());assert.deepEqual(await r.json(),{build:'a'.repeat(40),scope:'isolated-preview-only',databases:3});});
test('reject even signed requests to production or foreign hosts',async()=>{for(const h of ['https://xile-shop.pages.dev','https://xn--fjqs1p.shop','https://xile-shop.pages.dev.other.test'])assert.equal((await guard.fetch(await make('/',{},h),env())).status,404);});
test('valid identity never permits a misbound GET or POST',async()=>{assert.equal((await guard.fetch(await make('/api/session'),env('XILE_DB'))).status,404);const r=await make('/api/elections');assert.equal((await guard.fetch(new Request(r,{method:'POST'}),env('XILE_ELECTION_DB'))).status,404);});
test('wrong audience and expiry are denied',async()=>{assert.equal((await guard.fetch(await make('/',{aud:['ba'.repeat(32)]}),env())).status,404);assert.equal((await guard.fetch(await make('/',{exp:3}),env())).status,404);});
