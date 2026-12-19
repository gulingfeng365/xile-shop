import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {journeyGuide,navigationFrameSlot} from '../site/city2d-journey-guide.js';
const map=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const begin=map.indexOf('function updateAutoTrip(){'),end=map.indexOf('const tripApproval=',begin);
assert.ok(begin>=0&&end>begin);
const source=map.slice(begin,end);
const suspension=map.match(/suspended:([^,\n]+),\s*arrivalHeld:mode=>mode!=='步行'/)?.[1];
assert.ok(suspension);
const realFrom={x:7895327.5,y:8366920};
const station={name:'杏花北苑西南站',point:{x:7895460,y:8367329}};
const from=()=>({...realFrom});
function exercise(gate,hiddenTick){
 const document={hidden:false},pos=from(),state={value:'approach'},voice=[];
 const stop='杏花北苑西南站';
 const autoTrip={state:'approach',leg:{from:stop}};
 const status={textContent:''},canvas={dataset:{}},hud={hidden:false};
 const pending=new Map();let stepId=0,frames=0,clock=0,anchor=0,starts=0,stillWaiting=0,waitCount=0,canceled=0;
 const routePosition=()=>Math.hypot(pos.x-station.point.x,pos.y-station.point.y)<.15;
 const chooseSuspended=Function('document','autoTrip','walkingSheetOpen','return '+gate)(document,autoTrip,()=>false);
 const guide=journeyGuide({canWalk:()=>!document.hidden,atPlatform:routePosition,currentPosition:()=>[pos.x,pos.y],
  startWalk:()=>++starts,walkActive:()=>true,stopWalk:()=>{},setMarker:()=>{},clearMarker:()=>{},
  retryWhen:()=>true,now:()=>clock,suspended:chooseSuspended,publish:q=>{
   state.value=q?.state??'cleared';
   status.textContent=q?.state==='directions'?'可接管继续步行':q?.state==='waiting'?'前方有障碍，正在绕行或等待空出。':'';
  }});
 const env={document,autoTrip,canvas,walkingSheetOpen:()=>false,transitGuide:guide,journeyHud:hud,journeyStatus:status,
  transportStops:new Map([[stop,station]]),transitPlatformPoint:v=>v.point,
  arrivedAtTransitPlatform:routePosition,silverService:{wait:()=>{assert(routePosition());waitCount++;return true}},
  tell:s=>voice.push(s),cancelAutoTrip:()=>{canceled++;guide.cancel();},readPos:()=>pos};
 const tick=Function(...Object.keys(env),'let {x,y}=readPos();'+source+';return ()=>{({x,y}=readPos());updateAutoTrip()}')(...Object.values(env));
 const loop=navigationFrameSlot({request:cb=>{pending.set(++stepId,cb);return stepId;},cancel:id=>pending.delete(id),
  reset:()=>{anchor=clock;},advance:t=>{frames++;tick();guide.tick({manual:false});}});
 guide.start(station,'步行',station.point,{retryObstructions:true});
 assert.equal(starts,1);assert(guide.obstruct(1,{x:pos.x+5,y:pos.y}));
 assert.equal(state.value,'waiting');
 if(hiddenTick){
  document.hidden=true;clock=12000;tick();guide.tick({manual:false});stillWaiting=state.value==='waiting';
 }
 document.hidden=false;clock=12100;loop.resume();
 assert.equal(anchor,clock);
 const [resumed]=pending.values();resumed(clock+16);
 assert.equal(frames,1);assert.deepEqual(pos,realFrom);assert.equal(waitCount,0);
 if(canceled)return {canceled,stillWaiting,starts,waitCount};
 assert.equal(autoTrip.state,'approach');assert.equal(state.value,'walking');assert.equal(starts,2);
 Object.assign(pos,station.point);tick();
 assert.equal(autoTrip.state,'wait');assert.equal(waitCount,1);assert.deepEqual(voice,['已到 杏花北苑西南站，正在候车。']);
 return {canceled,stillWaiting,starts,waitCount};
}
assert.deepEqual(exercise('walkingSheetOpen',true),{canceled:1,stillWaiting:false,starts:1,waitCount:0});
assert.deepEqual(exercise(suspension,true),{canceled:0,stillWaiting:true,starts:2,waitCount:1});
assert.deepEqual(exercise(suspension,false),{canceled:0,stillWaiting:0,starts:2,waitCount:1});
console.log('Isolated R137 guide: hidden callback preserves retry on the same existing bus approach; actual curb required before waiting');
