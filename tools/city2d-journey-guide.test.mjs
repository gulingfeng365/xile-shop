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
