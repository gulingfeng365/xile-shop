
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {registerHooks} from 'node:module';
import {createInterface} from 'node:readline';
import {fixture} from './xl32-g11-growth-replay.mjs';
const rl=createInterface({input:process.stdin,crlfDelay:Infinity,terminal:false}),raw=[];
for await(const line of rl){if(line==='END'){rl.close();break}raw.push(line)}process.stdin.pause();
const packet=JSON.parse(raw.join(''));const sha=s=>createHash('sha256').update(s).digest('hex');
const modules=new Map(packet.mods.map(x=>[x.name,gunzipSync(Buffer.from(x.data,'base64')).toString('utf8')]));
for(const x of packet.mods)assert.equal(sha(modules.get(x.name)),x.sha);
const old=modules.get('worker.js');assert.equal(sha(old),'bd41ba41bdbcf70350521e56216a76bdad01a56662960a41778f31f92ea01942');let main=old;
for(const [i,n,b]of JSON.parse(packet.delta))main=main.slice(0,i)+b+main.slice(i+n);
assert.equal(sha(main),'7aaf3095f632728a52158be0ea4737bdb9dcbb09a679c2bdd8c111514f85cb31');
const re=/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g;
const packed=s=>new Map([...s.matchAll(re)].map(([,n,v])=>[n,v]));
const before=packed(old),after=packed(main),changed=[...after.keys()].filter(n=>after.get(n)!==before.get(n)).sort();
assert.deepEqual([...before.keys()].sort(),[...after.keys()].sort());assert.deepEqual(changed,['/city2d-road-view.js','/city2d.js','/open-world.html']);
assert.equal(old.replace(re,'"$1"'),main.replace(re,'"$1"'));
const unpack=(map,n)=>gunzipSync(Buffer.from(map.get(n),'base64')).toString('utf8');
const norm=s=>s.replace(/(city2d(?:-[\w]+)*\.(?:js|mjs|css))\?v=[\w.-]+/g,'$1');
for(const n of ['/city2d.js','/open-world.html'])assert.equal(norm(unpack(before,n)),norm(unpack(after,n)));
assert.equal(sha(unpack(after,'/city2d-road-view.js')),'632bcd10ef242668aceabde8adbf1afb3d7b10fadde1558ed75a4dc6e1d5f07e');
const sources=new Map;
for(const [host,p]of [['before',before],['after',after]])for(const n of p.keys())if(n.endsWith('.js')||n.endsWith('.mjs'))sources.set('xilemem://'+host+'/site'+n,unpack(p,n));
sources.set('xilemem://after/worker.js',main);for(const [name,s]of modules)if(name!=='worker.js')sources.set('xilemem://after/'+name,s);
const hooks=registerHooks({resolve(specifier,context,nextResolve){
 if(specifier.startsWith('xilemem:'))return {url:specifier,shortCircuit:true};
 if(context.parentURL?.startsWith('xilemem:')&&(specifier.startsWith('./')||specifier.startsWith('../')))return {url:new URL(specifier,context.parentURL).href,shortCircuit:true};
 return nextResolve(specifier,context);
},load(url,context,nextLoad){if(url.startsWith('xilemem:')){
 const u=new URL(url),key=u.origin==='null'?u.protocol+'//'+u.host+u.pathname:u.origin+u.pathname;
 const source=sources.get(key);if(source===undefined)throw Error('missing exact module '+key);
 return {format:'module',source,shortCircuit:true};
}return nextLoad(url,context);}});
console.log('exact composition verified, server unchanged',changed);
const {default:app}=await import('xilemem://after/worker.js');const f=await fixture(app,'base',100);
try{
 const h={'X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+f.actor.token};
 const index=await app.fetch(new Request('https://growth-proof.invalid/open-world',{headers:h}),f.env);
 assert.equal(index.status,200);assert.ok((await index.text()).includes('-xl32roadview514-'));
 for(const n of ['/city2d-road-view.js','/city2d.js']){
  const r=await app.fetch(new Request('https://growth-proof.invalid/world63-assets'+n,{headers:h}),f.env);assert.equal(r.status,200);assert.equal(sha(await r.text()),sha(unpack(after,n)));
 }
 assert.equal(f.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(f.actor.id).deposit,100);console.log('exact Worker 3 synthetic authenticated GET, unchanged balance100');
 const oldReplay=(await import('xilemem://before/site/city2d-road-view.js')).streetReplay;
 const nextReplay=(await import('xilemem://after/site/city2d-road-view.js')).streetReplay;
 let frames=0;
 const project=x=>({person:x.person,cars:x.cars,time:x.time,lights:x.lights,elapsed:x.elapsed,occupied:x.occupied,stats:x.stats});
 for(const scenario of [[0,17],[54,3],[6,12],[0,0]]){
  const a=oldReplay(...scenario,{mixed:true,seconds:5,fps:25}),b=nextReplay(...scenario,{mixed:true,seconds:5,fps:25});
  try{for(let i=0;i<126;i++){const x=a.next(),y=b.next();assert.equal(x.done,y.done);if(x.done)break;assert.equal(y.value.tiles.length,9);assert.deepEqual(project(x.value),project(y.value));frames++}}finally{a.return();b.return()}
  console.log('equal frame scenario',scenario,frames)
 }
 assert.equal(frames,504);
 console.log(JSON.stringify({realWorkerAssetGet:3,simulationComparedFrames:frames,geometryChanged:false,serverUnchanged:true,changed,unchanged:before.size-changed.length,memoryOnly:true,browserExecuted:false}));
}finally{f.db.close();hooks.deregister()}
