
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fixture} from './xl32-g11-growth-replay.mjs';
const dir=resolve(process.argv[2]||'');
const expected={
'worker.js':'ea9fd78e81a3cbcd835e8d560d8bead994977434bf709865110e725ae96e9a76',
'pop-catalog-staffing-runtime.mjs':'1a1675838d34b998dec827d0a0d6ba6be958d26f10a8998fd1cdb30e74196bcc',
'pop-lifecycle-pilot-runtime.mjs':'c74c373a3909955635659e242eb1e3794d31e7b5c725e42ee78a0c1c8fdfb035',
'pop-named-market-runtime.mjs':'385ebef1ae9becbf3b7e5f912eff68d6734640e552c9e23468395d2d06a8baf8',
'pop-pilot-runtime.mjs':'0c523b87806b466bb3d2266887cfeb465db5e31d1a041a83c877ab2ba3f56803',
'pop-retail-pilot-runtime.mjs':'bafb9515349e165291d41c397690e87177c732599d7ed5d600b0fecf584f141c',
'pop-service-pilot-runtime.mjs':'b75ab454bd50ba5b6de41c10469e416e1abba01686db0af837e9c45f3ed34eb5'};
const sha=s=>createHash('sha256').update(s).digest('hex');
const modules=new Map(Object.keys(expected).map(name=>[name,readFileSync(resolve(dir,name),'utf8')]));
for(const [name,s] of modules)assert.equal(sha(s),expected[name]);
const old=modules.get('worker.js');let main=old;const deltas=JSON.parse(readFileSync(new URL('./world63-roadview-r515-delta.json',import.meta.url),'utf8'));
for(const [i,n,b]of deltas)main=main.slice(0,i)+b+main.slice(i+n);
assert.equal(sha(main),'504e9fda23445138bfe17a3f60fb01f911370d15020e4fe114ff00ebe1686f9d');
assert.equal(main,readFileSync(resolve(dir,'candidate.mjs'),'utf8'));
const re=/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g;
const packed=s=>new Map([...s.matchAll(re)].map(([,n,v])=>[n,v]));
const before=packed(old),after=packed(main),changed=[...after.keys()].filter(n=>after.get(n)!==before.get(n)).sort();
assert.deepEqual([...before.keys()].sort(),[...after.keys()].sort());assert.deepEqual(changed,['/city2d-road-view.js','/city2d.js','/open-world.html']);
assert.equal(old.replace(re,'"$1"'),main.replace(re,'"$1"'));
const unpack=(map,n)=>gunzipSync(Buffer.from(map.get(n),'base64')).toString('utf8');
const norm=s=>s.replace(/(city2d(?:-[\w]+)*\.(?:js|mjs|css))\?v=[\w.-]+/g,'$1');
for(const n of ['/city2d.js','/open-world.html'])assert.equal(norm(unpack(before,n)),norm(unpack(after,n)));
assert.equal(sha(unpack(after,'/city2d-road-view.js')),'893fa9d3800b6b4fa2ac2cb70be1482b6efa4c5a993807cc8da0a80d5ee72336');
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
 for(const n of ['/city2d-road-view.js','/city2d.js','/city2d-housing-return.js','/city2d-society.js']){
  const r=await app.fetch(new Request('https://growth-proof.invalid/world63-assets'+n,{headers:h}),f.env);assert.equal(r.status,200);assert.equal(sha(await r.text()),sha(unpack(after,n)));
 }
 assert.equal(f.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(f.actor.id).deposit,100);console.log('exact Worker 5 synthetic authenticated GET, unchanged balance100');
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
 console.log(JSON.stringify({realWorkerAssetGet:5,simulationComparedFrames:frames,geometryChanged:false,serverUnchanged:true,changed,unchanged:before.size-changed.length,memoryOnly:true,browserExecuted:false}));
}finally{f.db.close();hooks.deregister()}
