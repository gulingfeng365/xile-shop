
import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {gunzipSync} from 'node:zlib';import {registerHooks} from 'node:module';import {createInterface} from 'node:readline';
process.env.CITY_NATIONAL='1';
const rl=createInterface({input:process.stdin,crlfDelay:Infinity,terminal:false}),raw=[];for await(const l of rl){if(l==='END'){rl.close();break}raw.push(l)}process.stdin.pause();
const packet=JSON.parse(raw.join(''));let main=gunzipSync(Buffer.from(packet.main,'base64')).toString('utf8');assert.equal(createHash('sha256').update(main).digest('hex'),'08ca5e6e16f9172b03ad1aeab7c005365466971eac49ecd958e5312f9dd64620');for(const [i,n,b] of JSON.parse(packet.delta))main=main.slice(0,i)+b+main.slice(i+n);assert.equal(createHash('sha256').update(main).digest('hex'),'f136596d42d7061a79a6ddc858348391307d295c4da52033faa1baf0c2b30993');
const sources=new Map([...main.matchAll(/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)].filter(m=>/\.(?:js|mjs)$/.test(m[1])).map(m=>['xilemem://actual'+m[1],gunzipSync(Buffer.from(m[2],'base64')).toString('utf8')]));
const hook=registerHooks({resolve(specifier,ctx,next){if(specifier.startsWith('xilemem:'))return {url:specifier,shortCircuit:true};if(ctx.parentURL?.startsWith('xilemem:')&&(specifier.startsWith('./')||specifier.startsWith('../')))return {url:new URL(specifier,ctx.parentURL).href,shortCircuit:true};return next(specifier,ctx)},load(url,ctx,next){if(url.startsWith('xilemem:')){const u=new URL(url),s=sources.get(u.protocol+'//'+u.host+u.pathname);if(s===undefined)throw Error(url);return {format:'module',source:s,shortCircuit:true}}return next(url,ctx)}});
const {region,simulate,column,row,originY}=await import('xilemem://actual/city2d-region.js');
const {expand}=await import('xilemem://actual/city2d-roam.js');
const {blocker,streetStops,southFronts}=await import('xilemem://actual/city2d-geometry.js');
const {coreX,coreY}=await import('xilemem://actual/city2d-grid.js');
const {pedestrianRoadPlace,pedestrianWalkingPenalty}=await import('xilemem://actual/city2d-streets.js');
const w=region(simulate(0));w.at(coreX,coreY).stops=streetStops;w.venues.set('school',southFronts[0]);expand(w,0,()=>{});
const {localFootObstacleDetour}=await import('xilemem://actual/city2d-journey-guide.js');
const {pedestrianVehicleBlocked}=await import('xilemem://actual/city2d-traffic.js');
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
const opts={roadPlace:place,groundPassable:groundEdge,edgePassable:groundEdge};assert.equal(localFootObstacleDetour([7843000,8347160],target,opts),null);assert.equal(localFootObstacleDetour([7843154,8347190],target,opts),null);assert.equal(localFootObstacleDetour([7843550,8347160],target,opts),null);console.log("negatives: clear path, road origin, >420u passed");hook.deregister();
