import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {fixture} from './xl32-g11-growth-replay.mjs';
import {guest} from '../development/society/preview.mjs';
const dir=resolve(process.argv[2]),base=resolve(process.argv[3]||dir+'/worker.js'),candidate=resolve(process.argv[4]||dir+'/backpack-candidate.mjs');
const manifest=JSON.parse(readFileSync(candidate.replace(/\.mjs$/,'.manifest.json'),'utf8'));
const delta=JSON.parse(readFileSync(candidate.replace(/\.mjs$/,'.delta.json'),'utf8'));
const sha=s=>createHash('sha256').update(s).digest('hex');
const prior=readFileSync(base,'utf8'),next=readFileSync(candidate,'utf8');
assert.equal(sha(prior),manifest.prior);assert.equal(sha(next),manifest.main);
let rebuilt=prior;for(const [i,n,t] of delta)rebuilt=rebuilt.slice(0,i)+t+rebuilt.slice(i+n);
assert.equal(rebuilt,next);
const re=/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g;
const assets=s=>new Map([...s.matchAll(re)].map(([,k,v])=>[k,v]));
const before=assets(prior),after=assets(next);
assert.equal(before.size,manifest.assets);assert.equal(after.size,before.size);
assert.deepEqual([...before.keys()],[...after.keys()]);
const changed=[...after.keys()].filter(k=>before.get(k)!==after.get(k)).sort();
assert.deepEqual(changed,Object.keys(manifest.changed).sort());
assert.equal(before.size-changed.length,manifest.unchanged);
assert.equal(prior.replace(re,'"$1"'),next.replace(re,'"$1"'));
for(const name of ['/city2d-road-view.js','/city2d-streets.js','/city2d-housing-return.js','/city2d-catalog-staffing.js']){
 if(before.has(name))assert.equal(after.get(name),before.get(name));
}
const unpack=(m,k)=>gunzipSync(Buffer.from(m.get(k),'base64')).toString('utf8');
const {default:app}=await import(pathToFileURL(candidate));
const f=await fixture(app,'base',100);
try{
 for(const migration of ['nutrition','practice-rounds'])f.db.exec(readFileSync(new URL('../database/migrations/'+migration+'.sql',import.meta.url),'utf8'));
 const b=await guest(f.db,100), actors=[f.actor,b];
 for(const [actor,sku,name,qty] of [[f.actor,'red-fuji-apples','苹果',4],[b,'tea','茶',2]]){
  f.db.prepare("INSERT INTO orders VALUES(?,?,?,18,'')").run('order-'+actor.id,actor.id,'order');
  f.db.prepare("INSERT INTO order_items VALUES(?,?,?,?,18,?,18)").run(actor.id,'order-'+actor.id,sku,name,qty);
 }
 const request=(actor,path,body)=>app.fetch(new Request('https://growth-proof.invalid'+path,{headers:{
   origin:'https://growth-proof.invalid','X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+actor.token,
   ...(body?{'Content-Type':'application/json'}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{})}),f.env);
 let gets=0;
 const req=async(actor,path,body)=>{const r=await request(actor,path,body);if(!body)gets++;return r};
 const page=await req(f.actor,'/open-world');assert.equal(page.status,200);assert.match(await page.text(),/xl32pack533-/);
 for(const name of changed.filter(n=>n!=='/open-world.html')){
  const r=await req(f.actor,'/world63-assets'+name);assert.equal(r.status,200);assert.equal(sha(await r.text()),manifest.changed[name]);
 }
 const bag=async(actor)=>{let r=await req(actor,'/api/world/world63/society/official-backpack');assert.equal(r.status,200);return (await r.json()).items};
 assert.deepEqual(await bag(f.actor),[{id:'red-fuji-apples',name:'苹果',quantity:4}]);
 assert.deepEqual(await bag(b),[{id:'tea',name:'茶',quantity:2}]);
 const use=async()=>{let r=await req(f.actor,'/api/nutrition',{productId:'red-fuji-apples',quantity:1,requestId:use.id});let data=await r.json();assert.ok([200,201].includes(r.status),JSON.stringify({status:r.status,data}));return data};use.id=randomUUID();
 const first=await use();const replay=await use();assert.equal(first.consumption.quantity,1);assert.equal(first.replayed,false);assert.equal(replay.replayed,true);
 assert.deepEqual(await bag(f.actor),[{id:'red-fuji-apples',name:'苹果',quantity:3}]);
 assert.deepEqual(await bag(b),[{id:'tea',name:'茶',quantity:2}]);
 assert.equal(f.db.prepare("SELECT COUNT(*) AS n FROM nutrition_consumption").get().n,1);
 for(const actor of actors)assert.equal(f.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(actor.id).deposit,100);
 console.log(JSON.stringify({main:manifest.main,gets,syntheticTwoAccountInventory:true,oneConsumptionAndReplay:true,consumptionReceipts:1,balanceUnchanged:true,serverUnchanged:true,browserExecuted:false}));
}finally{f.db.close()}
