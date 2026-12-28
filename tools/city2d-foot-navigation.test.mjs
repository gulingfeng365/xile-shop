import {test} from 'node:test';
import assert from 'node:assert/strict';
import {walkingOverlaySuspends,footGait,journeyGuide,findFootPath,streetMovementInput} from '../site/city2d-journey-guide.js';

test('automatic and direct walking use the same gait and fatigue limits',()=>{
 for(const stride of [null,{walk:83,speed:219,canRun:true},{walk:70,speed:170,canRun:false}]){
  for(const wantsRun of [true,false]){
   const g=footGait({wantsRun,moving:true,stride});
   assert.equal(g.pathPace,g.pace);
   assert.equal(g.sprint,wantsRun&&(stride?.canRun??true));
   const want=g.sprint?(stride?.speed??325)*80/315:(stride?.walk??160)*36/155;
   assert.ok(Math.abs(g.pace-want)<1e-8);
  }
 }
 assert.equal(footGait({wantsRun:true,moving:false}).sprint,false);
 assert.equal(footGait({wantsRun:true,moving:true,outside:false}).sprint,false);
 assert.equal(footGait({moving:true,formal:false}).pathPace,160*1.29);
 const typical={walk:155,speed:315,canRun:true};
 assert.equal(footGait({moving:true,stride:typical}).pace,36);
 assert.equal(footGait({moving:true,stride:typical,wantsRun:true}).pace,80);
 assert.equal(footGait({moving:true,stride:typical,outside:false}).pace,155);
});

// Mirror the map's actual move axes. Opening a sheet or losing visibility
// does not press a movement key or push the stick.
const movement=(stick=[0,0],pressed=[])=>({manual:streetMovementInput(stick,new Set(pressed)).some(Boolean)});

test('a prolonged blockage keeps the waypoint; a later clearance resumes without re-click',()=>{
 let now=0,token=null,blocked=false,hidden=false,feet=[12,20];
 const target={x:60,y:20},views=[],plans=[];
 const plan=()=>{plans.push([now,...feet]);return token=blocked?null:[[...feet],[target.x,target.y]]};
 const guide=journeyGuide({canWalk:()=>!hidden,suspended:()=>hidden,currentPosition:()=>feet,
  atPlatform:()=>false,now:()=>now,startWalk:plan,continueWalk:plan,walkActive:t=>t===token&&!!t,
  stopWalk:()=>{token=null},setMarker:()=>{},clearMarker:()=>{},publish:x=>views.push(x?.state),
  blockedRetryDelay:2500,blockedRetryLimit:4
 });
 guide.start({name:'站前路'},'步行',target,{retryObstructions:true});
 const onFoot=token;hidden=true;guide.tick(movement());
 assert.equal(token,onFoot);assert.equal(views.at(-1),'walking');hidden=false;
 feet=[20,20];blocked=true;assert.equal(guide.obstruct(token),true);
 for(let i=1;i<=4;i++){now=i*250;guide.tick()}
 assert.equal(views.at(-1),'blocked');
 hidden=true;now=3500;guide.tick();
 assert.deepEqual(plans.map(x=>x[0]),[0,250,500,750,1000]);
 hidden=false;blocked=false;guide.tick();
 assert.deepEqual(token,[[20,20],[60,20]]);
 assert.deepEqual(plans.at(-1),[3500,20,20]);
 assert.equal(views.at(-1),'walking');
});

test('persistent wall automatically reroutes when an alternate exists; otherwise manual retry is available',()=>{
 let now=0,token,closed=false,allClosed=false;
 const from=[10,40],target={x:80,y:40},views=[];
 const plan=()=>token=findFootPath(from,[target.x,target.y],{width:100,cell:5,maxNodes:400,
  passable:(x,y)=>x>=0&&x<=90&&y>=15&&y<=60&&(!closed||x<35||x>50||!allClosed&&y>=50)
 })?.filter(()=>true);
 const validPlan=()=>{const result=plan();if(!result?.length)return token=null;return result};
 const guide=journeyGuide({canWalk:()=>true,currentPosition:()=>from,atPlatform:()=>false,
  startWalk:validPlan,continueWalk:validPlan,walkActive:t=>t===token&&!!t,stopWalk:()=>{token=null},
  setMarker:()=>{},clearMarker:()=>{},publish:x=>views.push(x?.state),now:()=>now});
 guide.start({name:'绕行'},'步行',target,{retryObstructions:true});
 assert.ok(token.every(([,y])=>y===40));
 closed=true;guide.obstruct(token);now=250;guide.tick();
 assert.ok(token.some(([x,y])=>x>=35&&x<=50&&y>=50));
 allClosed=true;guide.obstruct(token);
 for(let i=0;i<4;i++){now+=250;guide.tick()}
 assert.equal(views.at(-1),'blocked');
 allClosed=false;assert.equal(guide.retry(),true);
 assert.equal(views.at(-1),'walking');
 assert.ok(token.some(([x,y])=>x>=35&&x<=50&&y>=50));
});

test('opening inventory preserves an in-flight route and its arrival callback',()=>{
 let inventoryOpen=false,feet=[10,20],active=null,reached=0,cancels=0;const views=[];
 const guide=journeyGuide({
  canWalk:()=>!inventoryOpen,suspended:()=>inventoryOpen,currentPosition:()=>feet,
  atPlatform:()=>feet[0]===60,startWalk:()=>active=[[10,20],[60,20]],walkActive:p=>p===active,
  stopWalk:()=>{active=null;cancels++},setMarker:()=>{},clearMarker:()=>{},publish:v=>views.push(v?.state)
 });
 guide.start({name:'保留出行'},'步行',{x:60,y:20},{onArrival:()=>reached++});
 const plan=active;inventoryOpen=true;guide.tick();guide.tick(movement());
 assert.equal(active,plan);assert.equal(cancels,0);assert.equal(views.at(-1),'walking');
 inventoryOpen=false;guide.tick();assert.equal(active,plan);
 feet=[60,20];guide.tick();assert.equal(reached,1)
});

test('real manual movement during a suspension revokes the route and its pending arrival',()=>{
 for(const command of [movement([0,0],['ArrowRight']),movement([0,-1])]){
  assert.equal(command.manual,true);
  let suspended=false,at=false,active=null,arrivals=0,stops=0;
  const views=[];
  const guide=journeyGuide({
   canWalk:()=>!suspended,suspended:()=>suspended,currentPosition:()=>[10,20],
   atPlatform:()=>at,startWalk:()=>active=[[10,20],[60,20]],walkActive:p=>p===active,
   stopWalk:()=>{active=null;stops++},setMarker:()=>{},clearMarker:()=>{},publish:v=>views.push(v?.state)
  });
  guide.start({name:'手动接管'},'步行',{x:60,y:20},{onArrival:()=>arrivals++,retryObstructions:true});
  const plan=active;suspended=true;guide.tick(movement());
  assert.equal(active,plan);assert.equal(stops,0);assert.equal(views.at(-1),'walking');
  guide.tick(command);
  assert.equal(active,null);assert.equal(stops,1);assert.equal(views.at(-1),'directions');
  assert.equal(guide.retry(),false);
  at=true;guide.tick();suspended=false;guide.tick();
  assert.equal(arrivals,0);assert.equal(active,null);assert.equal(stops,1);
 }
});

test('photo and street-context sheets pause the actual approach token until browser returns, not a boarded action',()=>{
 let active,arrivals=0,plans=0;
 const point={x:50,y:80};
 const dialogs=new Set(),lookup=id=>({open:dialogs.has(id)});
 const suspended=()=>walkingOverlaySuspends(lookup,false);
 const canWalk=()=>!dialogs.size;
 const seen=[];
 let atPlatform=false;
 const trip=journeyGuide({atPlatform:()=>atPlatform,canWalk,suspended,currentPosition:()=>[10,20],
  startWalk:()=>{plans++;return active=[[20,35],[50,80]]},
  walkActive:token=>token===active,stopWalk:()=>active=null,
  setMarker:()=>{},clearMarker:()=>{},publish:v=>seen.push(v?.state)});
 trip.start({name:'真实车站'},'公交',point,{onArrival:()=>arrivals++});
 const routeToken=active;
 for(const dialog of ['photo','placeNote','armory']){
  dialogs.add(dialog);trip.tick();
  assert.equal(active,routeToken);assert.equal(plans,1);assert.deepEqual(seen,['walking']);
  atPlatform=true;trip.tick();assert.equal(arrivals,0);
  atPlatform=false;dialogs.delete(dialog);trip.tick();
 }
 atPlatform=true;trip.tick();
 assert.equal(arrivals,1);assert.equal(seen.at(-1),'arrived');
});
