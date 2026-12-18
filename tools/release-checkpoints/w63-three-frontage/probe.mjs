import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
const [before,after,dir]=process.argv.slice(2),baseline=(await import(pathToFileURL(before))).default,candidate=(await import(pathToFileURL(after))).default;
const expected=JSON.parse(await readFile(dir+'/manifest.json','utf8'));
const setup={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_DB:{prepare(){assert.fail('fixture must not read a real account')}},WORLD_CLOCK:{fetch(){assert.fail('fixture must not access the clock')}}};
// Call the bundled Worker directly; no browser, DNS or outbound request.
const fetch=(worker,path,{method='GET',rollout=true}={})=>worker.fetch(new Request('https://xile-test.invalid'+path,{method,headers:{'X-Xile-Map-Mode':'national-63'}}),rollout?setup:{...setup,WORLD63_OWNER_ROLLOUT:'disabled'});
const hash=b=>createHash('sha256').update(b).digest('hex');
const path='/world63-assets/city2d-building-frontage.js?v=w63owner2-bridge-walk';
assert.equal((await fetch(baseline,path)).status,404);
const fresh=await fetch(candidate,path);
assert.equal(fresh.status,200);
assert.match(fresh.headers.get('content-type'),/^text\/javascript/i);
assert.match(fresh.headers.get('content-security-policy'),/script-src 'self'/);
assert.match(fresh.headers.get('content-security-policy'),/connect-src 'none'/);
assert.equal(hash(Buffer.from(await fresh.arrayBuffer())),expected.normalizedAssetSHA256['city2d-building-frontage.js']);
const head=await fetch(candidate,path,{method:'HEAD'});assert.equal(head.status,200);assert.equal(await head.text(),'');
const post=await fetch(candidate,path,{method:'POST'});assert.equal(post.status,405);assert.equal(post.headers.get('allow'),'GET, HEAD');
assert.equal((await fetch(candidate,path,{rollout:false})).status,404);
const equal=[];
for(const k of ['/open-world','/api/world/world63/home-build','/world63-assets/city2d-build.css','/world63-assets/city2d-build-model.js','/world63-assets/city2d-home-interior.js','/world63-assets/city2d-official-backpack.js','/world63-assets/does-not-exist.js']){
 const a=await fetch(baseline,k), b=await fetch(candidate,k);
 assert.equal(b.status,a.status,k);assert.equal(b.headers.get('content-type'),a.headers.get('content-type'),k);
 assert.equal(b.headers.get('content-security-policy'),a.headers.get('content-security-policy'),k);
 assert.equal(hash(Buffer.from(await b.arrayBuffer())),hash(Buffer.from(await a.arrayBuffer())),k);
 equal.push({path:k,actual:b.status});
}
for(const n of Object.keys(expected.normalizedAssetSHA256)){
 const r=await fetch(candidate,'/world63-assets/'+n+'?v=w63owner2-bridge-walk');assert.equal(r.status,200,n);
 assert.equal(hash(Buffer.from(await r.arrayBuffer())),expected.normalizedAssetSHA256[n],n);
}
console.log(JSON.stringify({newAsset:{get:200,head:200,post:405,baseline:404,disabled:404},equal,verifiedAssets:Object.keys(expected.normalizedAssetSHA256),accountAccesses:0,dnsRequests:0}));
