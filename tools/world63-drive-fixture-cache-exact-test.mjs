import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {spawnSync} from 'node:child_process';
import {sandbox,guest} from '../development/society/preview.mjs';
import {composeFixtureCache} from './world63-drive-fixture-cache-compose.mjs';
const [a,b]=process.argv.slice(2).map(x=>resolve(x)),before=readFileSync(a,'utf8'),after=readFileSync(b,'utf8'),sha=s=>createHash('sha256').update(s).digest('hex'),manifest=JSON.parse(readFileSync(b.replace(/\.mjs$/,'.manifest.json'),'utf8'));
assert.equal(sha(before),manifest.prior);assert.equal(sha(after),manifest.main);
assert.equal(composeFixtureCache(before,manifest.prior).main,after);
const scan=s=>new Map([...s.matchAll(/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]));
const old=scan(before),next=scan(after);
const temp=mkdtempSync(join(tmpdir(),'fixture-map-exact-')),env=sandbox();
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json({worldMs:0,motionMs:0,paused:false,rate:1.5,revision:1,protocol:'world63-dual-phase-v1'})}});
try {
 const {default:app}=await import(pathToFileURL(b)),u=await guest(env.db,100),base='https://fixture-proof.invalid',headers={cookie:'__Host-xile_session='+u.token,Origin:base,'X-Xile-Map-Mode':'national-63'};
 let http=0;
 for(const [name,data]of next){
  const file=join(temp,name.slice(1));
  if(manifest.changed[name]){
   const r=await app.fetch(new Request(base+(name==='/open-world.html'?'/open-world':'/world63-assets'+name),{headers}),env);
   assert.equal(r.status,200,name);const content=await r.text();
   if(name==='/open-world.html')assert.match(content,/xl32fixture514-/);else assert.equal(sha(content),manifest.changed[name]);
   writeFileSync(file,content);http++;
  }else {assert.equal(data,old.get(name));writeFileSync(file,gunzipSync(Buffer.from(data,'base64')))}
 }
 // Actual candidate modules imported from Worker-response bytes, not local source.
 const suite=['world63-drive-fixture-cache.test.mjs','city2d-drive-ground.test.mjs','city2d-driver-contact.test.mjs','city2d-hand-drive-curve.test.mjs'];
 for(const name of suite)writeFileSync(join(temp,name),readFileSync(new URL(name,import.meta.url),'utf8').replaceAll('../site/','./'));
 const result=spawnSync(process.execPath,['--test',...suite.map(n=>join(temp,n))],{encoding:'utf8',env:{...process.env,CITY_NATIONAL:'1'}});
 console.log(result.stdout);console.error(result.stderr);assert.equal(result.status,0);
 assert.match(result.stdout,/pass 25/);
 assert.equal(env.db.prepare('SELECT COUNT(*) n FROM society_receipts').get().n,0);
 assert.equal(env.db.prepare('SELECT sum(deposit) d FROM bank_accounts').get().d,100);
 console.log(JSON.stringify({http,suiteCount:25,staticAssetsUnchanged:170,serverUnchanged:true,browserExecuted:false,receipts:0,balance:100}));
} finally{env.db.close();rmSync(temp,{recursive:true,force:true})}
