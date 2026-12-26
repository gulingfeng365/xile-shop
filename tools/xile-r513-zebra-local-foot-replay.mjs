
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
const old=modules.get('worker.js');assert.equal(sha(old),'0c7ebda8a3ceccd4e3982db939610ed71f6d113f64576b833d24de5acaf83cf7');let main=old;
for(const [i,n,b]of JSON.parse(packet.delta))main=main.slice(0,i)+b+main.slice(i+n);
assert.equal(sha(main),'ee823efb2aee6da480d703b5050dc452c60794ae69818a2c18d2581e9ffbec29');
const re=/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g;
const packed=s=>new Map([...s.matchAll(re)].map(([,n,v])=>[n,v]));
const before=packed(old),after=packed(main),changed=[...after.keys()].filter(n=>after.get(n)!==before.get(n)).sort();
assert.deepEqual([...before.keys()].sort(),[...after.keys()].sort());assert.deepEqual(changed,["/city2d-ambient-motion.js","/city2d-apricot-civic-bus.js","/city2d-apricot-lines.js","/city2d-apricot-network.js","/city2d-apricot-previous.js","/city2d-apricot-short-bus.js","/city2d-apricot-transfer.js","/city2d-art.js","/city2d-aviation.js","/city2d-birth-trial.js","/city2d-boulevard.js","/city2d-bus-continuation.js","/city2d-bus-schedule.js","/city2d-cab.js","/city2d-campus-federal-bus.js","/city2d-coast-ferry.js","/city2d-combat-parking.js","/city2d-crowd.js","/city2d-depot-bays.js","/city2d-drive-ground.js","/city2d-everyday.js","/city2d-footbridge-nav.js","/city2d-footfall.js","/city2d-geometry.js","/city2d-hubs.js","/city2d-incident.js","/city2d-interlined-bus.js","/city2d-isolated-lake-ui.js","/city2d-journey-guide.js","/city2d-junction.js","/city2d-life.js","/city2d-npc-activity.js","/city2d-npc-street-mobility.js","/city2d-orbit.js","/city2d-perspective.js","/city2d-physical-bus.js","/city2d-pocket.js","/city2d-private-motion-ui.js","/city2d-region.js","/city2d-regional-bus.js","/city2d-road-camera.js","/city2d-road-view.js","/city2d-roam.js","/city2d-routine.js","/city2d-society.js","/city2d-streets.js","/city2d-terminal.js","/city2d-traffic-clock.js","/city2d-traffic-desk.js","/city2d-traffic.js","/city2d-transit.js","/city2d-waypoint.js","/city2d-xuelin-bus.js","/city2d.js","/open-world.html"]);
assert.equal(old.replace(re,'"$1"'),main.replace(re,'"$1"'));assert.equal(modules.size,7);assert.equal(sha(modules.get('pop-catalog-staffing-runtime.mjs')),'1a1675838d34b998dec827d0a0d6ba6be958d26f10a8998fd1cdb30e74196bcc');
const unpack=(map,n)=>gunzipSync(Buffer.from(map.get(n),'base64')).toString('utf8');
const norm=s=>s.replace(/(city2d(?:-[\w]+)*\.(?:js|mjs|css))\?v=[\w.-]+/g,'$1');
for(const n of changed.filter(n=>!['/city2d.js','/city2d-journey-guide.js','/city2d-streets.js'].includes(n)))assert.equal(norm(unpack(before,n)),norm(unpack(after,n)));
assert.equal(sha(unpack(after,'/city2d-journey-guide.js')),'c1c6d9d9e7178ada272ca82760e87d91cacce2afed3f50883c804b945d4d5388');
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
 assert.equal(index.status,200);assert.ok((await index.text()).includes('-zebra-foot-'));
 for(const n of ['/city2d.js','/city2d-journey-guide.js','/city2d-streets.js','/city2d-geometry.js','/city2d-traffic.js','/city2d-society.js','/city2d-housing-return.js']){
  const r=await app.fetch(new Request('https://growth-proof.invalid/world63-assets'+n,{headers:h}),f.env);assert.equal(r.status,200);assert.equal(sha(await r.text()),sha(unpack(after,n)));
 }
 assert.equal(f.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(f.actor.id).deposit,100);console.log('exact Worker 8 synthetic authenticated GET, unchanged balance100');

 assert.equal(after.get('/city2d-housing-return.js'),before.get('/city2d-housing-return.js'));
 const housingRefs=s=>s.match(/city2d-housing-return\.js\?v=[\w.-]+/g)||[];
 assert.deepEqual(housingRefs(unpack(after,'/city2d.js')),housingRefs(unpack(before,'/city2d.js')));
 console.log(JSON.stringify({realWorkerAssetGet:8,housingAssetByteIdentical:true,housingReferencesPreserved:true,geometryBehaviorChanged:false,serverUnchanged:true,changed,unchanged:before.size-changed.length,memoryOnly:true,browserExecuted:false}));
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
{
const {surveyedZebraExit:oldExit}=await import('xilemem://before/site/city2d-streets.js');
const {surveyedZebraExit:newExit}=await import('xilemem://after/site/city2d-streets.js');
const {pedestrianVehicleBlocked}=await import('xilemem://after/site/city2d-traffic.js');
const from=[7842801,8345803],tile=w.at(...from),ground=(x,y)=>!blocker('street',x,y,w,true),place=(x,y)=>pedestrianRoadPlace(w.at(x,y),x,y);
const edge=(a,b,u,v)=>{const n=Math.max(1,Math.ceil(Math.hypot(u-a,v-b)/2));for(let i=1;i<=n;i++)if(!ground(a+(u-a)*i/n,b+(v-b)*i/n))return false;return true};
const body=(u,v,half=7)=>({x:u,y:v,c:1,s:0,halfLength:half,halfWidth:half,kind:'pedestrian',level:'surface'});
const config=actors=>({groundPassable:edge,edgePassable:(a,b,u,v)=>edge(a,b,u,v)&&!pedestrianVehicleBlocked(actors,a,b,u,v),nearbyRoad:true});
const clear=newExit(tile,from,config([]));assert.deepEqual(clear,oldExit(tile,from,config([])));assert.deepEqual(clear.point,[7842821,8345803]);
let changed=0;for(const xy of [[7842831,8345803],[7842821,8345816],[7842821,8345790],[7842821,8345803],[7842801,8345803]]){
 const actors=[body(...xy)],old=oldExit(tile,from,config(actors)),res=newExit(tile,from,config(actors));
 if(old.waiting&&!res.waiting){changed++;let a=from;for(const b of [res.approach,res.point].filter(Boolean)){assert(config(actors).edgePassable(...a,...b));let d=Math.hypot(b[0]-a[0],b[1]-a[1]),steps=Math.ceil(d/2);for(let i=1;i<=steps;i++)assert.notEqual(place(a[0]+(b[0]-a[0])*i/steps,a[1]+(b[1]-a[1])*i/steps),'road');a=b;}assert.equal(place(...res.point),null);}
 console.log(JSON.stringify({xy,old,res}));
}
assert(changed>=1);const block=[body(7842821,8345803,26)];assert.deepEqual(newExit(tile,from,config(block)),{point:null,waiting:true});assert.deepEqual(newExit(tile,from,config([])),clear);
console.log(JSON.stringify({changed,fullyBlocked:'waiting',cleared:'original exit restored'}));
}
}finally{f.db.close();hooks.deregister()}
