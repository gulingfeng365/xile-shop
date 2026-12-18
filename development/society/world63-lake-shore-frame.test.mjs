import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

// Game-only. Exercise actual 63-city core terrain, click, steer and frame code.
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
 const control={textContent:'辅助回岸',addEventListener(_label,fn){this.click=fn}},panel={},status={};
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
  panel,segments,messages,down,document};
 `);
const start={x:ax+420,y:ay+343};
const setup=(trained=false)=>make({world,origin:start,trained,ge:mapDeps});

test('a click chooses a shore target; actual map frame stepping reaches dry land without teleport',()=>{
 for(const trained of [false,true]){
  const q=setup(trained);
  assert.equal(q.water(),'deep');
  q.click();
  assert.deepEqual(q.position(),start);
  assert.ok(q.goal()&&blocker('street',q.goal().x,q.goal().y,world,true)===undefined);
  q.frame(0);assert.deepEqual(q.position(),start,'zero time must not move or cancel');
  q.frame(300);
  assert.ok(q.segments.length>=2&&q.water()!=='dry');
  for(let t=316;t<20_000&&q.water()!=='dry';t+=16)q.frame(t);
  assert.equal(q.water(),'dry');
  assert.equal(q.goal(),null);
  assert.equal(q.panel.hidden,true);
  assert.ok(q.segments.length>8);
  assert.ok(q.segments.some(s=>s.after==='shore'));
  assert.ok(q.segments.every(s=>s.dt<=.04+1e-9&&s.travel>0&&world.at(s.x,s.y).key===lake.key));
  assert.ok(q.segments.every(s=>s.travel<=s.dt*footGait({seconds:s.dt}).pace*lakePace({kind:s.before},trained)+1e-8));
  assert.ok(q.segments.every(s=>blocker('street',s.x,s.y,world,true,true)===undefined));
  assert.ok(q.segments.every((s,i,r)=>i===0||s.x0===r[i-1].x&&s.y0===r[i-1].y));
  assert.equal(q.messages.filter(s=>s==='已回到岸上。').length,1);
  const stopped=q.position();q.frame(20_020);assert.deepEqual(q.position(),stopped);
  console.log(JSON.stringify({trained,steps:q.segments.length,travel:q.segments.reduce((a,s)=>a+s.travel,0),maxStep:Math.max(...q.segments.map(s=>s.travel)),gameTile:lake.key,finishedDry:true}));
 }
});
test('an obstruction introduced after route choice stops in place rather than passing through',()=>{
 const q=setup();
 q.click();assert.ok(q.goal());
 const fakeFixture=[395,318,50,50];
 lake.boxes.push(fakeFixture);
 try{
  q.frame(16);
  assert.deepEqual(q.position(),start);assert.equal(q.goal(),null);assert.equal(q.water(),'deep');
  assert.ok(q.messages.some(s=>s.includes('方向被挡住')));
  assert.ok(!q.messages.includes('已回到岸上。'));
 }finally{assert.equal(lake.boxes.pop(),fakeFixture);}
});
test('cancel and pause are not arrivals and never jump the character',()=>{
 const q=setup();q.click();q.document.hidden=true;q.frame(16);
 assert.equal(q.water(),'deep');assert.deepEqual(q.position(),start);assert.ok(q.goal());
 q.document.hidden=false;q.click();
 assert.equal(q.goal(),null);q.frame(32);assert.deepEqual(q.position(),start);
 assert.ok(!q.messages.includes('已回到岸上。'));
});
