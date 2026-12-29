import test from 'node:test';
import assert from 'node:assert/strict';
process.env.CITY_NATIONAL='1';
const root=process.env.NATIONAL_FOOT_MAP_ROOT??new URL('../site/',import.meta.url).pathname;
const get=name=>import(new URL(name,'file://'+(root.endsWith('/')?root:root+'/')).href);
const {expand}=await get('city2d-roam.js'),{region,simulate,originY,width}=await get('city2d-region.js'),
 {address}=await get('city2d-jobs.js'),{blocker}=await get('city2d-geometry.js'),
 {pedestrianRoadPlace,pedestrianWalkingPenalty}=await get('city2d-streets.js'),
 {pedestrianVehicleBlocked}=await get('city2d-traffic.js'),
 {longWalkingConnection}=await get('city2d-traffic-clock.js'),
 {createProgressFootQueue,journeyGuide,frontageWalk}=await get(process.env.FOOT_GUIDE_MODULE??'city2d-journey-guide.js');
const map=expand(region(simulate(0)),0,()=>{}),freight=address(0,8),ft=map.at(freight.i*width+420,originY(freight.j)+350),
 door=ft.stops[freight.id].slice(0,2),west=[7893290,8346600],
 target={x:west[0],y:west[1]},walk=(x,y)=>!blocker('street',x,y,map,true),
 road=(x,y)=>pedestrianRoadPlace(map.at(x,y),x,y),cost=(x,y)=>pedestrianWalkingPenalty(map.at(x,y),x,y);
const ground=(a,b,u,v)=>{const n=Math.max(1,Math.ceil(Math.hypot(u-a,v-b)/2));for(let i=1;i<=n;i++)if(!walk(a+(u-a)*i/n,b+(v-b)*i/n))return false;return true};
const emptyProof=(a,b)=>longWalkingConnection({x:a[0],y:a[1]},{x:b[0],y:b[1]},{width:map.w,walkable:walk,roadway:(x,y)=>road(x,y)==='road'?1:road(x,y)==='zebra'?.18:0,walkCost:cost});
function npc(x,y){return {kind:'pedestrian',x,y,c:1,s:0,halfLength:4,halfWidth:4}}
function fixture(){
 let bodies=[];const queue=createProgressFootQueue(),context={owner:{},scene:map,from:door.slice(),target},edge=(a,b,u,v)=>ground(a,b,u,v)&&!pedestrianVehicleBlocked(bodies,a,b,u,v),options={passable:walk,roadPlace:road,walkCost:cost,edgePassable:edge};
 function finish(){for(let i=0;i<5000&&!queue.advance(context);i++){}assert.equal(queue.pending(context),false)}
 function verified(path){return Array.isArray(path)&&path.length>0&&path.every((p,i)=>edge(...(i?path[i-1]:door),...p))}
 return {queue,context,options,edge,finish,verified,block(){bodies=[[16,0],[-16,0],[0,16],[0,-16]].map(([x,y])=>npc(door[0]+x,door[1]+y))},blockFirst(path){let p=path[0];bodies=[npc((p[0]+door[0])/2,(p[1]+door[1])/2)]},clear(){bodies=[]}}
}
test('real national freight and west station doors and both signed-map static directions',()=>{
 assert.deepEqual(freight,{i:9399,j:11597,id:'district-0-8',name:'喜乐城货运站'});
 assert.deepEqual(door,[7895350,8350028]);
 const station=map.at(...west);assert.deepEqual(station.stops['metro-241469164'].slice(0,2),west);
 for(const p of [door,west]){assert.equal(walk(...p),true);assert.equal(road(...p),null)}
 const front=frontageWalk(door,target,{roadPlace:road,clear:ground});assert.ok(front?.length);
 assert.ok(front.every((p,i)=>ground(...(i?front[i-1]:door),...p)&&road(...p)==null));
 for(const [a,b]of [[door,west],[west,door]]){const proof=emptyProof(a,b);assert.ok(proof?.points?.length);assert.deepEqual(proof.points.at(-1),b);assert.ok(proof.distance>Math.hypot(b[0]-a[0],b[1]-a[1]));assert.ok(proof.points.every((p,i)=>ground(...(i?proof.points[i-1]:a),...p)));console.log('static verified',a,b,proof.distance,proof.points.length)}
});
test('first actual freight-origin escape search fails on synthetic NPC crowd; normal same-foot retry can search after clearance',()=>{
 const f=fixture();f.block();assert.ok(f.queue.request(f.context,f.options));
 const pending=f.queue.take(f.context);assert.equal(pending.pending,true);
 f.finish();const failed=f.queue.take(f.context);assert.equal(failed.failed,true);assert.equal(failed.path,null);
 f.clear();assert.equal(f.queue.take(f.context),null);
 assert.ok(f.queue.request(f.context,f.options));f.finish();const result=f.queue.take(f.context);
 assert.equal(result.failed,false);assert.ok(f.verified(result.path));assert.ok(road(...result.path.at(-1))==null);
 console.log('fresh escape',JSON.stringify(result.path));
});
test('completed actual static escape invalidated by a new dynamic body is rejected, not reused; later retry can recompute',()=>{
 const f=fixture();assert.ok(f.queue.request(f.context,f.options));f.finish();const old=f.queue.take(f.context);
 assert.ok(f.verified(old.path));f.blockFirst(old.path);assert.equal(f.verified(old.path),false);
 f.clear();assert.equal(f.queue.take(f.context),null);assert.ok(f.queue.request(f.context,f.options));f.finish();const next=f.queue.take(f.context);
 assert.ok(f.verified(next.path));assert.equal(f.queue.take(f.context),null);
});
test('same original guide waiting/replan loop resumes only after current real swept path can be established',()=>{
 const f=fixture();f.block();let now=0,active=null,marker=null,updates=[];
 const start=()=>{
  const prior=f.queue.take(f.context);
  if(prior?.pending)return null;
  if(prior?.path&&f.verified(prior.path))return active=prior.path;
  if(!prior)f.queue.request(f.context,f.options);
  return null
 };
 const guide=journeyGuide({atPlatform:()=>false,canWalk:()=>true,currentPosition:()=>door,startWalk:start,continueWalk:start,walkActive:path=>active===path,stopWalk:()=>{active=null},setMarker:p=>marker=p,clearMarker:()=>{marker=null},publish:x=>updates.push(x?.state??null),retryWhen:()=>true,blockedRetryDelay:6000,blockedRetryLimit:Infinity,
  planningPending:()=>f.queue.pending(f.context),advancePlanning:()=>f.queue.advance(f.context),now:()=>now});
 assert.ok(guide.start({name:'喜乐西站'},'步行',target,{retryObstructions:true}));
 for(let i=0;i<5000&&f.queue.pending(f.context);i++)guide.tick();
 assert.equal(active,null);assert.equal(updates.at(-1),'waiting');
 // No artificial move, no new timer, just the next existing retry tick.
 f.clear();now+=6000;
 guide.tick();for(let i=0;i<5000&&f.queue.pending(f.context);i++)guide.tick();
 assert.ok(active&&f.verified(active));assert.equal(updates.at(-1),'walking');assert.ok(marker)
});