
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {registerHooks} from 'node:module';
import {createInterface} from 'node:readline';
import {fixture} from './xl32-g11-growth-replay.mjs';
process.env.CITY_NATIONAL='1';
const rl=createInterface({input:process.stdin,crlfDelay:Infinity,terminal:false}),raw=[];
for await(const line of rl){if(line==='END'){rl.close();break}raw.push(line)}process.stdin.pause();
const packet=JSON.parse(raw.join(''));const sha=s=>createHash('sha256').update(s).digest('hex');
const modules=new Map(packet.mods.map(x=>[x.name,gunzipSync(Buffer.from(x.data,'base64')).toString('utf8')]));
for(const x of packet.mods)assert.equal(sha(modules.get(x.name)),x.sha);
const old=modules.get('worker.js');assert.equal(sha(old),'a75565b77456077dcf630325e7b2377b8f2cbaa85ae77a027b0c1c9f66128002');let main=old;
for(const [i,n,b]of JSON.parse(packet.delta))main=main.slice(0,i)+b+main.slice(i+n);
assert.equal(sha(main),'c957d1b14472b98202189761a7a527e152942252d4f149387d70fe10e1100afd');
const re=/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g;
const packed=s=>new Map([...s.matchAll(re)].map(([,n,v])=>[n,v]));
const before=packed(old),after=packed(main),changed=[...after.keys()].filter(n=>after.get(n)!==before.get(n)).sort();
assert.deepEqual([...before.keys()].sort(),[...after.keys()].sort());assert.deepEqual(changed,['/city2d-journey-guide.js','/city2d-routine.js','/city2d-society.js','/city2d-traffic-clock.js','/city2d-transit.js','/city2d.js','/open-world.html']);
assert.equal(old.replace(re,'"$1"'),main.replace(re,'"$1"'));assert.equal(modules.size,7);assert.equal(sha(modules.get('pop-catalog-staffing-runtime.mjs')),'1a1675838d34b998dec827d0a0d6ba6be958d26f10a8998fd1cdb30e74196bcc');
const unpack=(map,n)=>gunzipSync(Buffer.from(map.get(n),'base64')).toString('utf8');
const norm=s=>s.replace(/(city2d(?:-[\w]+)*\.(?:js|mjs|css))\?v=[\w.-]+/g,'$1');
for(const n of changed.filter(n=>!['/city2d.js','/city2d-journey-guide.js'].includes(n)))assert.equal(norm(unpack(before,n)),norm(unpack(after,n)));
assert.equal(sha(unpack(after,'/city2d-journey-guide.js')),'407e58c76a9a1450d3af34dcc7d29a1e2fb2564f81dcf08c88e993ddaea2e1e9');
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
 assert.equal(index.status,200);assert.ok((await index.text()).includes('-local-foot-'));
 for(const n of [...changed.filter(n=>n!='/open-world.html'),'/city2d-housing-return.js']){
  const r=await app.fetch(new Request('https://growth-proof.invalid/world63-assets'+n,{headers:h}),f.env);assert.equal(r.status,200);assert.equal(sha(await r.text()),sha(unpack(after,n)));
 }
 assert.equal(f.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(f.actor.id).deposit,100);console.log('exact Worker 8 synthetic authenticated GET, unchanged balance100');

 assert.equal(after.get('/city2d-housing-return.js'),before.get('/city2d-housing-return.js'));
 const housingRefs=s=>s.match(/city2d-housing-return\.js\?v=[\w.-]+/g)||[];
 assert.deepEqual(housingRefs(unpack(after,'/city2d.js')),housingRefs(unpack(before,'/city2d.js')));
 console.log(JSON.stringify({realWorkerAssetGet:8,housingAssetByteIdentical:true,housingReferencesPreserved:true,geometryChanged:false,serverUnchanged:true,changed,unchanged:before.size-changed.length,memoryOnly:true,browserExecuted:false}));
const {region,simulate,column,row,originY}=await import('xilemem://after/site/city2d-region.js');
const {expand}=await import('xilemem://after/site/city2d-roam.js');
const {blocker,streetStops,southFronts}=await import('xilemem://after/site/city2d-geometry.js');
const {coreX,coreY}=await import('xilemem://after/site/city2d-grid.js');
const {pedestrianRoadPlace,pedestrianWalkingPenalty}=await import('xilemem://after/site/city2d-streets.js');
const w=region(simulate(0));w.at(coreX,coreY).stops=streetStops;w.venues.set('school',southFronts[0]);expand(w,0,()=>{});
const {localFootObstacleDetour}=await import('xilemem://after/site/city2d-journey-guide.js');
const {pedestrianVehicleBlocked}=await import('xilemem://after/site/city2d-traffic.js');
const ground=(x,y)=>!blocker('street',x,y,w,true),place=(x,y)=>pedestrianRoadPlace(w.at(x,y),x,y);
const groundEdge=(a,b,u,v)=>{const n=Math.max(1,Math.ceil(Math.hypot(u-a,v-b)/2));for(let i=1;i<=n;i++)if(!ground(a+(u-a)*i/n,b+(v-b)*i/n))return false;return true};
const actors=[{x:7843130,y:8347190,c:1,s:0,halfLength:40,halfWidth:18,kind:'car',id:'synthetic',level:'surface'}];
const npc=[{x:7843120,y:8347195,c:1,s:0,halfLength:7,halfWidth:7,kind:'pedestrian',id:'synthetic',level:'surface'}];
const target=[7842890,8347160];
for(const from of [[7843240,8347160],[7843154,8347160],[7843150,8347160],[7843154,8347155],[7843154,8347164]]){
 const t=performance.now();
 const opts={roadPlace:place,groundPassable:groundEdge,edgePassable:groundEdge};
 const r=localFootObstacleDetour(from,target,opts),m=performance.now()-t;
 const car=localFootObstacleDetour(from,target,{...opts,edgePassable:(a,b,u,v)=>groundEdge(a,b,u,v)&&!pedestrianVehicleBlocked(actors,a,b,u,v)}),person=localFootObstacleDetour(from,target,{...opts,edgePassable:(a,b,u,v)=>groundEdge(a,b,u,v)&&!pedestrianVehicleBlocked(npc,a,b,u,v)});
 assert.equal(r.waiting,false);assert.deepEqual(r.path.at(-1),target);assert.equal(groundEdge(...from,...target),false);let p=from,road=0,steps=0;
 for(const q of r.path){assert(p[0]===q[0]||p[1]===q[1]);const d=Math.hypot(q[0]-p[0],q[1]-p[1]),n=Math.ceil(d/2); for(let i=0;i<n;i++){const h=(i+.5)/n,k=place(p[0]+(q[0]-p[0])*h,p[1]+(q[1]-p[1])*h);assert.notEqual(k,'zebra');if(k==='road')road+=d/n;}const n2=Math.ceil(d/4);let a=p;for(let i=1;i<=n2;i++){const b=[p[0]+(q[0]-p[0])*i/n2,p[1]+(q[1]-p[1])*i/n2];assert(groundEdge(...a,...b));a=b;steps++;}p=q;}
 assert(road<=112);assert.deepEqual(car,{path:null,waiting:true});assert.deepEqual(person,{path:null,waiting:true});console.log(JSON.stringify({from,path:r.path,ms:m,road,steps,car,person}));
}
const opts={roadPlace:place,groundPassable:groundEdge,edgePassable:groundEdge};assert.equal(localFootObstacleDetour([7843000,8347160],target,opts),null);assert.equal(localFootObstacleDetour([7843154,8347190],target,opts),null);assert.equal(localFootObstacleDetour([7843550,8347160],target,opts),null);console.log("negatives: clear path, road origin, >420u passed");
}finally{f.db.close();hooks.deregister()}
