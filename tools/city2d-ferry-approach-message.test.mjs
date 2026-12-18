import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {journeyGuide} from '../site/city2d-journey-guide.js';

const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const start=source.indexOf(' publish:update=>{',source.indexOf('const transitGuide=world63OwnerPlay?'));
const end=source.indexOf('\n}):null;',start);
assert.ok(start>0&&end>start);
const publishFrom=source.slice(start,end);
function simulatedApproach({coast=true,stage='coast-approach',station='晓港北湾海港码头'}={}){
 const notices=[];
 const hud={},status={},retry={};
 const point={x:140,y:80,name:'晓港北湾海港码头',exactFootPoint:true};
 const trip={coast,state:stage,plan:{board:point},destination:{name:'岸上目的地',x:560,y:600}};
 const publish=new Function('autoTrip','journeyHud','journeyStatus','retryJourney','tell','return ({'+publishFrom+'}).publish')(
  trip,hud,status,retry,message=>notices.push(message));
 let pathAvailable=false;
 let moved=false;
 let initialCalls=0,repeatCalls=0;
 const guide=journeyGuide({atPlatform:()=>false,canWalk:()=>true,currentPosition:()=>[135,80],
  startWalk:()=>{initialCalls++;return null},
  continueWalk:marker=>{repeatCalls++;assert.deepEqual([marker.x,marker.y],[point.x,point.y]);
   if(pathAvailable)moved=true;
   return pathAvailable?[[point.x,point.y]]:null},
  walkActive:()=>true,stopWalk(){},setMarker(){},clearMarker(){},publish,
  retryWhen:()=>false,blockedRetryDelay:6000,blockedRetryLimit:Infinity,now:()=>0});
 const started=guide.start({name:station,point},'步行',point,{retryObstructions:true});
 return {notices,hud,status,retry,started,trip,point,tryAgain:()=>{pathAvailable=true;return guide.retry()},
  calls:()=>({initialCalls,repeatCalls,moved})};
}
test('blocked ferry access states the real failure and retries the same starting berth',()=>{
 const r=simulatedApproach();
 assert.equal(r.started,true); // A real guide keeps the job even without an initial path.
 assert.equal(r.hud.hidden,false);
 assert.equal(r.retry.hidden,false);
 assert.match(r.notices.at(-1),/通往始发码头栈桥.*原渡轮计划已保留.*重新找路/);
 assert.deepEqual(r.calls(),{initialCalls:1,repeatCalls:0,moved:false});
 const original=r.trip.plan;
 assert.equal(r.tryAgain(),true);
 assert.deepEqual(r.calls(),{initialCalls:1,repeatCalls:1,moved:true});
 assert.equal(r.trip.plan,original);
 assert.equal(r.trip.state,'coast-approach');
 assert.match(r.status.textContent,/步行导航中/);
 assert.equal(r.retry.hidden,true);
});
test('generic walking, egress and another station do not claim an active ferry approach',()=>{
 for(const options of [{coast:false},{stage:'coast-egress'},{station:'其他街道站点'}]){
  const r=simulatedApproach(options);
  assert.match(r.status.textContent,/暂时没有可走的路/);
  assert.doesNotMatch(r.status.textContent,/始发码头|原渡轮计划/);
  assert.equal(r.retry.hidden,false);
 }
});
