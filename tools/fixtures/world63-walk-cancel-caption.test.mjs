import assert from 'node:assert/strict';
import {test} from 'node:test';
import {patchWalkCancelCaption,undoWalkCancelCaption} from '../world63-walk-cancel-caption-packed.mjs';
import proof from './world63-walk-cancel-caption-r795.json' with {type:'json'};
const guide=Function(proof.guideFunction+'\nreturn journeyGuide;')(),newMessage='已取消步行导航，可继续手动操作。';
function scene(click,cfg={}){
 const fn=Function('journeyGuide','cfg',[
   "const status={textContent:'初始'},journeyStatus={textContent:''},journeyHud={hidden:true},retryJourney={hidden:true},bearing={hidden:true};",
   "const document={activeElement:bearing},events=[],position=[11,15],wallet=100,saved=Object.freeze({position:[11,15],receipt:'existing'}),canvas={focus:()=>events.push('focus')};",
   "const $=id=>id==='bearing'?bearing:id==='status'?status:null;",
   "let waypoint=null,path=null,blockedFootApproach=false,personalWalkActive=false;",
   "const tell=s=>{status.textContent=s;events.push('tell:'+s)};",
   "const setWaypoint=m=>{waypoint=m;bearing.hidden=!m};",
   "const publish="+proof.actualPublish+";",
   "const setMarker=m=>setWaypoint(m),clearMarker=m=>{if(waypoint===m)setWaypoint(null);if(cfg.newDuringCancel){setWaypoint({name:'新任务',transit:true,mode:'步行'});tell('新任务正在准备。')}};",
   "let stops=0,starts=0,autoCalls=0,roadCalls=0,car=!!cfg.entry,drivingRegistered=1,reverse=false,bodyYaw=0,x=11,y=15;",
   "const beginRoad=()=>{roadCalls++};",
   "const transitGuide=journeyGuide({atPlatform:()=>false,canWalk:()=>true,canDepart:()=>true,currentPosition:()=>position,startWalk:()=>cfg.blocked?null:(starts++,path={segment:true}),walkActive:t=>path===t,stopWalk:t=>{if(t===path){path=null;stops++}},setMarker,clearMarker,publish,retryWhen:()=>!!cfg.blocked,blockedRetryDelay:cfg.blocked?6000:0,now:()=>0});",
   "const cancelAutoTrip=()=>{autoCalls++;if(!cfg.auto)return false;transitGuide.cancel();tell('已取消自动出行，可继续手动操作。');return true};",
   "const routeMode=cfg.mode||'步行';",
   "if(cfg.entry)setWaypoint({entry:{vehicle:1,angle:0,destination:2},x:11,y:15});else if(cfg.nonTransit)setWaypoint({name:'普通路标'});else if(cfg.noJob){setWaypoint({name:'旧路标',mode:routeMode,transit:true});journeyStatus.textContent='旧文案';tell('旧文案')}else transitGuide.start({name:'南湾区卫星城1 · 扩建片区'},routeMode,{x:20,y:25},{retryObstructions:routeMode==='步行'});",
   "if(cfg.override)tell(cfg.override);",
   "const initial={status:status.textContent,marker:waypoint?.name,path:!!path,hud:journeyHud.hidden,personalWalkActive,blockedFootApproach};",
   click,
   "bearing.onclick();const after={status:status.textContent,marker:waypoint?.name??null,path:!!path,hud:journeyHud.hidden,retry:retryJourney.hidden,personalWalkActive,blockedFootApproach,stops,starts,autoCalls,roadCalls,focuses:events.filter(x=>x==='focus').length,position:[...position],wallet,saved,events:[...events]};",
   "transitGuide.tick({manual:false});return {initial,after,afterTick:{path:!!path,marker:waypoint?.name??null,starts,stops}};"
 ].join('\n'));
 return fn(guide,cfg)
}
const both=cfg=>[scene(proof.oldClick,cfg),scene(proof.newClick,cfg)];
const withoutCopy=x=>({...x,status:'',events:x.events.filter(e=>!e.startsWith('tell:'))});
test('exact current handler uniquely patched and recovered',()=>{
 const old=proof.oldClick+'\nfunction compass(){',next=proof.newClick+'\nfunction compass(){';
 assert.equal(patchWalkCancelCaption(old),next);assert.equal(undoWalkCancelCaption(next),old);
 assert.throws(()=>patchWalkCancelCaption(old+old));assert.throws(()=>patchWalkCancelCaption(next));
 assert.equal(proof.publishUnchanged,true);assert.equal(proof.exactInverse,true)
});
test('actual current controller reproduces stale footer and candidate clears only that caption after normal walk cancel',()=>{
 const [a,b]=both({});assert.match(a.initial.status,/步行导航中/);assert.equal(a.after.status,a.initial.status);assert.equal(b.after.status,newMessage);
 assert.deepEqual(withoutCopy(a.after),withoutCopy(b.after));assert.deepEqual(b.afterTick,a.afterTick);
 assert.equal(b.after.marker,null);assert.equal(b.after.path,false);assert.equal(b.after.hud,true);assert.equal(b.after.retry,true);
 assert.equal(b.after.personalWalkActive,false);assert.equal(b.after.stops,1);assert.equal(b.after.starts,1);assert.deepEqual(b.after.position,[11,15]);assert.equal(b.after.wallet,100);assert.equal(b.after.saved.receipt,'existing')
});
test('successful pure-walking cancellation may replace its own waiting caption, never an unrelated warning',()=>{
 const [a,b]=both({blocked:true});assert.match(a.initial.status,/前方有障碍/);assert.equal(a.after.status,a.initial.status);assert.equal(b.after.status,newMessage);assert.deepEqual(withoutCopy(a.after),withoutCopy(b.after));
 const [c,d]=both({override:'当前位置同步失败，请稍后重试。'});assert.equal(c.after.status,'当前位置同步失败，请稍后重试。');assert.deepEqual(d,c)
});
test('new action or newer status during cancellation is preserved',()=>{
 const [a,b]=both({newDuringCancel:true});assert.equal(a.after.status,'新任务正在准备。');assert.equal(a.after.marker,'新任务');assert.deepEqual(b,a)
});
test('no live guide job does not fabricate a successful cancellation',()=>{
 const [a,b]=both({noJob:true});assert.equal(a.after.status,'旧文案');assert.equal(a.after.marker,'旧路标');assert.deepEqual(b,a)
});
test('auto trip, transit approach, nontransit marker and vehicle entrance maintain exact original behavior',()=>{
 for(const cfg of [{auto:true},{mode:'公交'},{mode:'地铁'},{nonTransit:true},{entry:true}]){const [a,b]=both(cfg);assert.deepEqual(b,a)}
 const [a]=both({auto:true});assert.equal(a.after.status,'已取消自动出行，可继续手动操作。')
});
