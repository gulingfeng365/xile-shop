import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

// Game-only. Distinct west/north and east/south actual entries plus immediate control state. No other prior lake fixtures are run.
process.env.CITY_NATIONAL='1';
const [{blocker,lakeFooting,lakePace,lakeReturnPoint,suppressPassByPrompt},{simulate,region},{expand},{coreI,coreJ,streetTop},
 {footGait,streetMovementInput},{superWalkPaces}]=await Promise.all([
 import('../../site/city2d-geometry.js'),import('../../site/city2d-region.js'),
 import('../../site/city2d-roam.js'),import('../../site/city2d-grid.js'),
 import('../../site/city2d-journey-guide.js'),import('../../site/city2d-super-walk.js')
]);
const map=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
function exact(a,b){
 assert.equal(map.split(a).length,2,a);
 const line=map.indexOf(a),end=map.indexOf(b,line+a.length);
 assert.ok(end>line,b);
 return map.slice(line,end);
}
const stepLoop=exact(' const active=!footRoutePaused()&&(shoreAssist&&canAssistShore()','  rememberStreetView(previousStreetMovement&&!wasMoving);');
const world=expand(region(simulate(12)),12,()=>{});
const ax=(coreI+1)*840,ay=streetTop(coreJ+1),lake=world.at(ax+420,ay+343);
assert.ok(lake.lake,'use actual map terrain, not a generic stub lake');
const mapDeps={blocker,lakeFooting,lakePace,lakeReturnPoint,suppressPassByPrompt,footGait,streetMovementInput,superWalkPaces};
const make=new Function('env',
 `const {world,origin,trained,ge}=env,{blocker,lakeFooting,lakePace,lakeReturnPoint,suppressPassByPrompt,footGait,streetMovementInput,superWalkPaces}=ge;
 let x=origin.x,y=origin.y,dir=0,phase=0,last=0,walkingMarch=0,nav='',path=[],stickPointer=null,staggerUntil=0,air=-10000;
 let running=false,watching=false,autoWalk=false,stride,exerting=false,wasMoving=false,sprintedThisFrame=false,frameSprintSeconds=0,footPaceThisFrame=0;
 const stick=[0,0],down=new Set(),document={hidden:false},canvas={dataset:{}};
 const roadBodies=[],roadWalkers=[],car=false,cab=false,cycleRide=false,bridgeRide=false,passage=false,trainRide=false,silverRide=false,coastRide=false,roadTrip=false;
 const world63ScopedPlay=true,world63OwnerPlay=true,coastService=false,perspective=null,waypoint=null;
 const indoor=()=>false,paused=()=>document.hidden,inDetention=()=>false,angle=()=>0;
 const society={tradeSnapshot:()=>({me:{sceneCondition:{swimTrained:trained}}}),roadClockPaused:()=>false,ownerSuperWalkAllowed:()=>false};
 const gear={superWalkEquipped:()=>false},local=()=>world.at(x,y).stops,near=()=>null,here=()=>String(world.at(x,y).key);
 const messages=[],refresh=()=>{},destinations=()=>{},tell=value=>messages.push(value),clearInput=()=>down.clear();
 const rotate=(a,b,r)=>[a*Math.cos(r)-b*Math.sin(r),a*Math.sin(r)+b*Math.cos(r)];
 let buttonText='辅助回岸';const labels=[],requests=[];
 const control={get textContent(){return buttonText},set textContent(v){buttonText=v;labels.push(v)},addEventListener(_label,fn){this.click=fn}},panel={},status={};
 society.compete=cmd=>{requests.push(cmd);throw Error('local shore guidance must not perform a gameplay request')};
 const $=id=>id==='world63LakeAssist'?control:id==='world63LakeStatus'?status:id==='world63Lake'?panel:{textContent:''};
 `+exact('function walkable(x,y,i=+indoor()){','const pois=')+
 exact("function stop(){path=[];nav='';refresh()}","\n")+'\n'+
 exact('function manualLakeFooting(){','let walkingMarch=0;')+
 exact('function update(dt){','let size,cam,lastTick,lastPaint')+
 exact('function footRoutePaused(){','const transitGuide=world63OwnerPlay?')+
 `const originalUpdate=update,segments=[];
 update=dt=>{const x0=x,y0=y,before=manualLakeFooting()?.kind??'dry';originalUpdate(dt);
  const travel=Math.hypot(x-x0,y-y0);
  if(travel>0)segments.push({x0,y0,x,y,dt,travel,before,after:manualLakeFooting()?.kind??'dry'});
 };
 function frame(t) {`+stepLoop+`
  showLakeStatus(manualLakeFooting());
 }
 return {click:()=>control.click(),frame,position:()=>({x,y}),goal:()=>shoreAssist,water:()=>manualLakeFooting()?.kind??'dry',
  panel,control,labels,requests,segments,messages,down,document};
 `);

const entries=[{from:{x:ax+301,y:ay+312},half:'north-west'},{from:{x:ax+514,y:ay+400},half:'south-east'}];
const box=world.at(ax+420,ay+343);
const begin=(entry,trained=false)=>make({world,origin:entry.from,trained,ge:mapDeps});

test('two different actual deep-water entries arrive at different walkable banks through the existing button and frames',()=>{
 const finished=[];
 for(const [i,entry] of entries.entries()){
  assert.equal(lakeFooting(box,entry.from.x,entry.from.y)?.kind,'deep',entry.half);
  assert.equal(blocker('street',entry.from.x,entry.from.y,world,true,true),undefined);
  const q=begin(entry,i===1);
  q.frame(0);assert.equal(q.panel.hidden,false);assert.equal(q.control.textContent,'辅助回岸');
  q.click();const chosen=q.goal();assert.ok(chosen);assert.deepEqual(q.position(),entry.from);
  assert.equal(world.at(chosen.x,chosen.y).key,box.key);
  assert.equal(blocker('street',chosen.x,chosen.y,world,true),undefined);
  for(let t=16;q.water()!=='dry'&&t<16000;t+=16)q.frame(t);
  assert.equal(q.water(),'dry',entry.half);assert.equal(q.goal(),null);assert.equal(q.panel.hidden,true);
  const landing=q.position();assert.equal(world.at(landing.x,landing.y).key,box.key);
  assert.equal(blocker('street',landing.x,landing.y,world,true),undefined);
  assert.ok(q.segments.some(s=>s.after==='shore'));
  assert.ok(q.segments.every((s,i,a)=>blocker('street',s.x,s.y,world,true,true)===undefined&&
   (i===0?s.x0===entry.from.x&&s.y0===entry.from.y:a[i-1].x===s.x0&&a[i-1].y===s.y0)));
  assert.ok(Math.hypot(landing.x-entry.from.x,landing.y-entry.from.y)>5);
  assert.equal(q.messages.filter(s=>s==='已回到岸上。').length,1);
  q.click();q.frame(17000);q.frame(18000);
  assert.deepEqual(q.position(),landing);assert.equal(q.messages.filter(s=>s==='已回到岸上。').length,1);
  assert.deepEqual(q.requests,[]);finished.push(landing)
 }
 assert.ok(Math.hypot(finished[0].x-finished[1].x,finished[0].y-finished[1].y)>60,'distinct reachable shores');
});

test('start and cancel publish the actionable label immediately, without an in-between animation frame',()=>{
 const q=begin(entries[0]);q.frame(0);
 q.click();assert.ok(q.goal());assert.equal(q.control.textContent,'取消辅助','old control still presents a second start');
 assert.deepEqual(q.position(),entries[0].from);
 q.click();assert.equal(q.goal(),null);assert.equal(q.control.textContent,'辅助回岸');
 assert.deepEqual(q.labels,['取消辅助','辅助回岸']);
 q.frame(1000);assert.deepEqual(q.labels,['取消辅助','辅助回岸'],'ordinary paints must not re-announce');
 assert.equal(q.water(),'deep');assert.deepEqual(q.position(),entries[0].from);
 assert.ok(q.messages.every(s=>s!=='已回到岸上。'));assert.deepEqual(q.requests,[])
});
