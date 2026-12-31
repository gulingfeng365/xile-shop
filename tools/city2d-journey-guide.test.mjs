import test from 'node:test';
import assert from 'node:assert/strict';
import {journeyGuide} from '../site/city2d-journey-guide.js';
const station={name:'银杏路站'};
function fixture(){
 const c={pos:[0,0],run:true,walking:null,ready:false,views:[],markers:[],stops:0,purchases:0};
 const engine=journeyGuide({
  atPlatform:()=>c.ready,canWalk:()=>c.run,currentPosition:()=>c.pos,
  startWalk:point=>(c.walking=point),walkActive:point=>c.walking===point,
  stopWalk:point=>{if(c.walking===point){c.walking=null;c.stops++}},
  setMarker:p=>c.markers.push(p),clearMarker:p=>c.markers=c.markers.filter(q=>q!==p),
  publish:s=>c.views.push(s?.state??null)
 });
 return {engine,c,action:{onArrival:()=>c.purchases++}};
}
test('an opted-in callback runs once only at the verified platform and never changes coordinates',()=>{
 const {engine,c,action}=fixture();
 engine.start(station,'公交',{x:200,y:60},action);
 engine.tick();assert.deepEqual(c.pos,[0,0]);assert.equal(c.purchases,0);
 c.pos=[200,60];engine.tick();assert.equal(c.purchases,0);
 c.ready=true;engine.tick();engine.tick();
 assert.deepEqual(c.views,['walking','arrived']);assert.equal(c.stops,1);
 assert.equal(c.purchases,1);assert.equal(c.markers.length,0)
});
test('pause and a distant station offer direction only, with no automatic movement or boarding',()=>{
 const {engine,c,action}=fixture();c.run=false;
 engine.start(station,'公交',{x:180,y:240},action);
 c.ready=true;engine.tick();
 assert.deepEqual(c.views,['directions','arrived']);assert.equal(c.walking,null);assert.equal(c.purchases,0);
 engine.cancel();c.ready=false;c.run=true;
 engine.start(station,'公交',{x:5000,y:0});
 assert.equal(c.views.at(-1),'directions');assert.equal(c.walking,null)
});
test('manual control or a blocked pedestrian route drops opt-in and preserves directions',()=>{
 const {engine,c,action}=fixture();
 engine.start(station,'公交',{x:300,y:0},action);
 engine.tick({manual:true});assert.equal(c.walking,null);
 assert.equal(c.views.at(-1),'directions');
 c.ready=true;engine.tick();assert.equal(c.purchases,0);
 c.ready=false;engine.start(station,'公交',{x:300,y:0},action);
 c.walking=null;engine.tick();assert.equal(c.views.at(-1),'blocked');
 c.ready=true;engine.tick();assert.equal(c.purchases,0);
 assert.equal(engine.cancel(),true);assert.equal(c.views.at(-1),null)
});
test('an exterior terminal door is not proof of reaching its interior checkpoint',()=>{
 const {engine,c}=fixture();
 engine.start(station,'高铁',{x:300,y:0,checkpoint:'service'});
 c.pos=[300,0];c.walking=null;engine.tick();assert.equal(c.views.at(-1),'entrance');
 c.ready=true;engine.tick();assert.equal(c.views.at(-1),'arrived');
});

test('paused shared world permits local walking, but never triggers the departure callback',()=>{
 const station={name:'银杏路站'};
 let at=false,travel=false,position=[0,0],marker,arrivals=0;
 const nav=journeyGuide({
  atPlatform:()=>at,canWalk:()=>true,canDepart:()=>false,currentPosition:()=>position,
  startWalk:point=>(travel=point),walkActive:point=>travel===point,stopWalk:()=>{travel=false},
  setMarker:p=>marker=p,clearMarker:()=>{marker=null},publish:()=>{}
 });
 nav.start(station,'公交',{x:120,y:60},{onArrival:()=>arrivals++});
 assert.equal(marker.x,120);assert.ok(travel);assert.equal(arrivals,0);
 position=[120,60];at=true;nav.tick();
 assert.equal(travel,false);assert.equal(arrivals,0);assert.equal(marker,null);
});

test('a long local walk continues one bounded segment at a time; stop/arrival never invents positions',async()=>{
 const {nextFootSegment}=await import('../site/city2d-journey-guide.js');
 let from=[0,0], token, boarded=0, computed=0, outputs=[];
 const target={x:5900,y:0};
 const segment=point=>token=nextFootSegment({from,target:point,plan:(x,y)=>{
  assert.ok(Math.hypot(x-from[0],y-from[1])<=1350.0001);
  computed++;
  return [[...from],[x,y]]
 }});
 const guide=journeyGuide({
  atPlatform:()=>Math.hypot(from[0]-target.x,from[1]-target.y)<26,
  canWalk:()=>true,canDepart:()=>false,currentPosition:()=>from,
  startWalk:segment,continueWalk:segment,
  walkActive:t=>t===token&&!!t?.length,
  segmentEnded:t=>t===token&&!t.length,
  stopWalk:()=>{},setMarker:()=>{},clearMarker:()=>{},publish:v=>outputs.push(v?.state),
 });
 guide.start({name:'目的地'},'步行',target,{onArrival:()=>boarded++});
 assert.deepEqual(from,[0,0]);
 for(let n=0;n<5;n++){
  assert.ok(token?.length);
  from=token.at(-1);token.length=0;guide.tick()
 }
 assert.deepEqual(from,[5900,0]);
 assert.equal(computed,5);
 assert.deepEqual(outputs,['walking','arrived']);
 assert.equal(boarded,0);
});

test('short tap routes around a rotated truck in a street between buildings',async()=>{
 const {findFootPath}=await import('../site/city2d-journey-guide.js');
 const {pedestrianVehicleBlocked,roadVehicleFootprint}=await import('../site/city2d-traffic.js');
 const start=[75,100],dest=[339,100]; // 11 m at the actual world scale
 const body=roadVehicleFootprint({x:199,y:100,angle:Math.PI/2+0.1,style:'truck'});
 const staticRoad=(x,y)=>x>=40&&x<=390&&y>=34&&y<=184;
 const swept=(a,b,x,y)=>!pedestrianVehicleBlocked([body],a,b,x,y);
 const includesTruck=path=>path.some(([x,y],i)=>i>0&&!swept(...path[i-1],x,y));
 const original=findFootPath(start,dest,{width:840,passable:staticRoad,cell:10,maxNodes:3500});
 assert.ok(includesTruck(original),'Old map tap route passed through the vehicle');
 const clear=(x,y)=>staticRoad(x,y)&&
  (Math.abs((x-body.x)*body.c+(y-body.y)*body.s)>body.halfLength+7||
   Math.abs((y-body.y)*body.c-(x-body.x)*body.s)>body.halfWidth+7);
 const corrected=findFootPath(start,dest,{width:840,passable:clear,edgePassable:swept,cell:10,maxNodes:3500});
 assert.ok(corrected.length);
 assert.equal(includesTruck(corrected),false);
 assert.ok(corrected.some(([,y])=>Math.abs(y-100)>55),'Walker detours beyond a real truck end');
 assert.ok(Math.hypot(corrected.at(-1)[0]-dest[0],corrected.at(-1)[1]-dest[1])<12);
 assert.equal(swept(...start,...dest),false,'The direct physical walk is still blocked');
});
test('temporary blockage recalculates from actual feet but manual control cancels all retries',()=>{
 let now=0,pos=[0,0],path,plans=0,clear=false,states=[];
 const goal={x:260,y:0},set=()=>path=[[...pos],[goal.x,goal.y]];
 const guide=journeyGuide({
  atPlatform:()=>false,canWalk:()=>true,currentPosition:()=>pos,
  startWalk:set,continueWalk:()=>{plans++;return clear?set():null},
  walkActive:t=>t===path&&!!path,stopWalk:t=>{if(t===path)path=null},
  setMarker:()=>{},clearMarker:()=>{},publish:s=>states.push(s?.state),now:()=>now
 });
 guide.start({name:'巷子对面'},'步行',goal,{retryObstructions:true});
 pos=[70,0]; assert.equal(guide.obstruct(path),true);
 assert.equal(path,null);assert.equal(states.at(-1),'waiting');
 guide.tick();assert.equal(plans,0);
 now=250;guide.tick();assert.equal(plans,1);assert.equal(path,null);
 clear=true;now=500;guide.tick();assert.equal(plans,2);
 assert.deepEqual(path[0],[70,0]);assert.equal(states.at(-1),'walking');
 assert.equal(guide.obstruct(path),true);
 guide.tick({manual:true});assert.equal(states.at(-1),'directions');
 now=2000;guide.tick();assert.equal(plans,2);assert.equal(path,null);
});
test('vehicle-closed corridor gets bounded retries; transport routes never opt into this mechanism',()=>{
 let now=0, plans=0,states=[];
 const guide=journeyGuide({
  atPlatform:()=>false,canWalk:()=>true,currentPosition:()=>[0,0],now:()=>now,
  startWalk:()=>null,continueWalk:()=>{plans++;return null},walkActive:()=>false,stopWalk:()=>{},
  setMarker:()=>{},clearMarker:()=>{},publish:s=>states.push(s?.state),retryWhen:()=>true
 });
 guide.start({name:'阻塞巷口'},'步行',{x:260,y:0},{retryObstructions:true});
 assert.equal(states.at(-1),'waiting');
 for(let i=0;i<8;i++){now+=250;guide.tick()}
 assert.equal(plans,4);assert.equal(states.at(-1),'blocked');
 guide.start({name:'站台'},'公交',{x:260,y:0},{retryObstructions:true});
 assert.equal(states.at(-1),'blocked');assert.equal(plans,4);
});

test('national street: an approaching car interrupts a walking route; retry as its rear passes the destination',{skip:process.env.CITY_NATIONAL!=='1'},async()=>{
 const {region,simulate}=await import('../site/city2d-region.js');
 const {expand}=await import('../site/city2d-roam.js');
 const {blocker}=await import('../site/city2d-geometry.js');
 const {flows,roadVehicleFootprint,pedestrianVehicleBlocked}=await import('../site/city2d-traffic.js');
 const {findFootPath,nextFootSegment}=await import('../site/city2d-journey-guide.js');
 const world=region(simulate(0)); expand(world,0,()=>{});
 const target={x:7843740,y:8347280}, tile=world.at(target.x,target.y);
 let pos=[target.x,target.y-70],now=0,path;
 const views=[],attempts=[];
 const blocked=(a,b,x,y)=>pedestrianVehicleBlocked(flows(tile,now).map(roadVehicleFootprint),a,b,x,y);
 const plan=()=>{
  attempts.push(now);
  const bodies=flows(tile,now).map(roadVehicleFootprint);
  return path=nextFootSegment({from:pos,target,plan:(x,y)=>findFootPath(pos,[x,y],{
    width:world.w,maxNodes:3500,cell:10,
    passable:(u,v)=>!blocker('street',u,v,world,true)&&!bodies.some(b=>{
      const dx=u-b.x,dy=v-b.y;
      return Math.abs(dx*b.c+dy*b.s)<=b.halfLength+7&&Math.abs(dy*b.c-dx*b.s)<=b.halfWidth+7
    }),
    edgePassable:(a,b,u,v)=>!blocker('street',(a+u)/2,(b+v)/2,world,true)&&!pedestrianVehicleBlocked(bodies,a,b,u,v)
  })});
 };
 const guide=journeyGuide({
  atPlatform:()=>Math.hypot(pos[0]-target.x,pos[1]-target.y)<16&&!blocked(...pos,target.x,target.y),
  canWalk:()=>true,currentPosition:()=>pos,now:()=>now,startWalk:plan,continueWalk:plan,
  retryWhen:point=>blocked(...pos,point.x,point.y),
  walkActive:t=>t===path&&!!t?.length,segmentEnded:t=>t===path&&!t?.length,stopWalk:()=>{path=null},setMarker:()=>{},clearMarker:()=>{},publish:s=>views.push(s?.state)
 });
 guide.start({name:'银杏路'},'步行',target,{retryObstructions:true});
 assert.equal(views.at(-1),'walking');assert.deepEqual(path[3],[target.x,target.y-40]);pos=path[3];
 // Locate the close/open transition in the real signal-paced traffic
 // phase. Do not encode the old constant-speed pose at 1250 ms.
 const stemIsBlocked=()=>blocked(...pos,target.x,target.y);
 while(now<5000&&!stemIsBlocked())now+=25;
 assert.ok(now<5000,'The approaching lane car never entered the pedestrian crossing');
 while(now<5000&&stemIsBlocked())now+=25;
 assert.ok(now<5000,'The same traffic phase never cleared the pedestrian crossing');
 // The crossing lasts less than 1,200 ms at the current traffic pace.
 // Start exactly three real retries before the observed rear clearance.
 const clearAt=now,intercept=clearAt-3*250;
 now=intercept;
 assert.ok(now>0&&stemIsBlocked(),'The pedestrian route was not intercepted before retrying');
 assert.equal(guide.obstruct(path),true);assert.equal(views.at(-1),'waiting');
 now+=250;assert.ok(stemIsBlocked());guide.tick();assert.equal(path,null);
 now+=250;assert.ok(stemIsBlocked());guide.tick();assert.equal(views.at(-1),'waiting');
 now+=250;assert.equal(now,clearAt);assert.equal(stemIsBlocked(),false);guide.tick();assert.equal(views.at(-1),'walking');
 assert.deepEqual(attempts,[0,intercept+250,intercept+500,intercept+750]);assert.deepEqual(path[0],pos);
 for(let frame=0;frame<24&&views.at(-1)!=='arrived';frame++){
  if(path?.length){
   const next=path.shift();
   assert.ok(Math.hypot(next[0]-pos[0],next[1]-pos[1])<=10);
   assert.equal(blocked(...pos,...next),false);pos=next;
  }
  now+=50;guide.tick();
 }
 assert.equal(views.at(-1),'arrived');
 assert.ok(Math.hypot(pos[0]-target.x,pos[1]-target.y)<16);
});
