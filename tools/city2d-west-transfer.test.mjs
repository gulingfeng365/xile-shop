import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate,originY,width} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {campusFederalBus,campusFederalWalkLimit} from '../site/city2d-campus-federal-bus.js';
import {federalAvenueBus} from '../site/city2d-federal-bus.js';
import {regionalCityBuses} from '../site/city2d-regional-bus.js';
import {rideGroups} from '../site/city2d-through-service.js';
import {lazyCrosstown} from '../site/city2d-crosstown.js';
import {apricotNetwork} from '../site/city2d-apricot-network.js';
import {pedestrianRoadPlace,pedestrianWalkingPenalty} from '../site/city2d-streets.js';
import {createPathBudget} from '../site/city2d-path-budget.js';
import {longWalkingConnection,walkingConnectionDistance,planVerifiedPublicTrip,verifyBusContinuation} from '../site/city2d-traffic-clock.js';

const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const old={x:7844220,y:8347161,name:'大学路站牌'};
const terminal=federalAvenueBus.stops[1],tile=world.at(terminal.i*width,originY(terminal.j));
const [x,y,name]=tile.stops['metro-'+tile.key],west={x,y,name};
assert.equal(name,'喜乐西站');
const request={from:old,to:west,accessUnits:240000},points=new Map();
const services=[campusFederalBus,federalAvenueBus].flatMap(spec=>{
 const api=regionalCityBuses({specs:[spec]});
 api.planningServices(world,request);
 for(let i=0;i<2000&&api.planningPending(world);i++)api.pumpPlanning(world);
 for(const stop of spec.stops){
  const p=api.platform(world,stop.name);
  assert.ok(p);
  points.set(stop.name,{x:p.x,y:p.y,name:stop.name});
 }
 return api.planningServices(world,request);
});
assert.equal(services.length,4);
const floorPoint=n=>points.get(n);
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const roadway=(x,y)=>{
 const place=pedestrianRoadPlace(world.at(x,y),x,y);
 return place==='road'?1:place==='zebra'?.18:0;
};
function options(from,destination){
 const budget=createPathBudget({sliceMs:1000,maxProbes:7000});
 let ordinary=18000,weighted=8000;
 const spend=kind=>kind==='roadside'?weighted-->0:ordinary-->0;
 return {from,destination,services,floorPoint,modes:new Set(['公交']),stopWalkLimit:campusFederalWalkLimit,
  pathBudget:budget,maxWalks:36,
  verifiedWalking:(a,b)=>walkingConnectionDistance(a,b,{width:world.w,walkable,budget}),
  verifiedLongWalking:(a,b)=>longWalkingConnection(a,b,{width:world.w,walkable,roadway,budget,spend})};
}
const scope='isolated-life';
const check={currentScope:scope,floorPoint,serves:leg=>services.includes(leg),
 walk:(a,b)=>walkingConnectionDistance(a,b,{width:world.w,walkable}),
 verifiedLongWalking:(a,b)=>longWalkingConnection(a,b,{width:world.w,walkable,roadway})};
for(const [from,to,first,last] of [[old,west,campusFederalBus,federalAvenueBus],[west,old,federalAvenueBus,campusFederalBus]]){
 test(from.name+' to '+to.name+' proves access, two physical legs and egress before a city-wide search',()=>{
  const cfg=options(from,to),query=cfg.verifiedLongWalking;
  cfg.verifiedLongWalking=(a,b)=>{
   assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<4000);
   return query(a,b);
  };
  const plan=planVerifiedPublicTrip(cfg);
  assert.equal(plan.kind,'bus');
  assert.deepEqual(plan.legs.map(l=>l.line.route),[first.key,last.key]);
  const stop=floorPoint(plan.legs[1].to);
  const final=verifyBusContinuation({...plan,destination:to,scope,index:2,actualAlight:stop},stop,check);
  assert.equal(final.kind,'last');
  assert.deepEqual([final.point.x,final.point.y],[to.x,to.y]);
 });
 test('recheck '+first.name+' actual curb to '+last.name+' after alighting',()=>{
  const outbound=first===campusFederalBus;
  const legs=[first,last].map(l=>services.find(s=>s.line.route===l.key&&s.from===l.stops[outbound?0:1].name));
  const stop=floorPoint(legs[0].to),target=floorPoint(legs[1].from);
  const trip={scope,index:1,legs,destination:to,actualAlight:stop,longEgress:true};
  const verify=(patch={})=>verifyBusContinuation(trip,stop,{...check,...patch});
  const ok=verify();
  assert.equal(ok.kind,'transfer');
  assert.equal(ok.point.name,target.name);
  const proof=ok.point.walkingProof;
  assert.deepEqual(proof.points.at(-1),[target.x,target.y]);
  let [u,v]=[stop.x,stop.y];
  for(const [a,b] of proof.points){
   const n=Math.ceil(Math.hypot(a-u,b-v)/2);
   for(let j=1;j<=n;j++)assert.ok(walkable(u+(a-u)*j/n,v+(b-v)*j/n));
   [u,v]=[a,b];
  }
  assert.equal(verify({currentScope:'different'}).kind,'invalid');
  for(const patch of [{serves:()=>false},{maxTransfer:2500},{verifiedLongWalking:()=>null},
   {verifiedLongWalking:()=>({distance:3300,points:[[target.x-1,target.y]]})}])
   assert.equal(verify(patch).kind,'hold');
 });
}

test('respect direct service, excluded modes, shared route identity and boarding cap',()=>{
 const cfg=options(old,west);
 const through={from:'大学路东站',to:'喜乐西站公交站',line:{route:'fixture-direct',mode:'公交'}};
 const direct=planVerifiedPublicTrip({...cfg,services:[...services,through]});
 assert.deepEqual(direct.legs,[through]);
 for(const patch of [{maxBoardings:1},{modes:new Set(['地铁'])},
  {services:services.map(l=>({...l,line:{...l.line,route:'same'}}))}]){
  const plan=planVerifiedPublicTrip({...options(old,west),...patch});
  assert.ok(!plan.legs||plan.legs.length<2);
 }
});

import {installation,instruction} from '../site/city2d-junction.js';
import {createRoadClearance,ordinaryApproachGuard,junctionTraffic,flows,roadVehicleFootprint,pedestrianVehicleBlocked} from '../site/city2d-traffic.js';
import {createTransitPriority,createAmbientMotion} from '../site/city2d-ambient-motion.js';

test('a long queue beside West Station leaves the station-to-bus walk open',()=>{
 const api=regionalCityBuses({specs:[federalAvenueBus]}),target=points.get('喜乐西站公交站');
 api.planningServices(world,request);
 for(let i=0;i<2000&&api.planningPending(world);i++)api.pumpPlanning(world);
 api.state(world,x,y);
 const tiles=[];
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)tiles.push(world.at(x+i*840,y+j*720));
 const feet={x,y,c:1,s:0,halfLength:8.25,halfWidth:8.25,kind:'pedestrian',level:'surface',roadPlace:pedestrianRoadPlace(tile,x,y)};
 const foot={...feet,x:target.x-50,y:tile.y+404};
 foot.roadPlace=pedestrianRoadPlace(tile,foot.x,foot.y);
 assert.equal(foot.roadPlace,'zebra');
 const footprint=v=>({...roadVehicleFootprint(v),kind:v.bus?'bus':'car',level:'surface',route:v.route});
 const visible=v=>Math.abs(v.x-x)<=720&&Math.abs(v.y-y)<=660;
 const q=junctionTraffic(),clear=createRoadClearance(),priority=createTransitPriority(),move=createAmbientMotion();
 let queued=false;
 for(let time=0;time<=140000;time+=40){
  const rules=new Map();
  for(const item of tiles){
   const node=installation(item);
   if(node?.signal)rules.set(item,{node,...instruction(node,time*50)});
  }
  const actors=q(tiles.flatMap(item=>flows(item,time)),rules,time,world,visible);
  const buses=api.nearby(world,time,x,y),solid=[feet,foot,...buses.map(footprint)];
  const busPriority=priority(buses,time,{world,sample:(_,t)=>api.at(world,t,federalAvenueBus.key),footprint});
  const traffic=move(clear(actors,solid,time,footprint,null,world),time,
   {world,footprint,solid,busPriority,canAdvance:ordinaryApproachGuard(rules),isVisible:visible}).concat(buses);
  queued||=traffic.some(v=>v.route==='h11592/9398/-1'&&v.brake);
  const nearby=traffic.filter(v=>Math.abs(v.x-x)<=410&&Math.abs(v.y-y)<=410).map(footprint);
  assert.equal(pedestrianVehicleBlocked(nearby,x,y,target.x,target.y),false,'blocked at '+time);
 }
 assert.ok(queued);
});

import {readFileSync} from 'node:fs';
const entry=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const effort=new Function('base','destination','walkingStationDistance','transitPlatformPoint','transportStops',
 entry.slice(entry.indexOf(' const walkOf=plan=>'),entry.indexOf(' let chosen=base.plan;'))+'return walkOf(base.plan)');
for(const [from,to] of [[old,west],[west,old]])test('compare rail with the entire verified bus walk from '+from.name,()=>{
 const cfg=options(from,to),plan=planVerifiedPublicTrip(cfg);
 const [a,b]=plan.legs,p=floorPoint(a.to),q=floorPoint(b.from);
 const lower=Math.hypot(p.x-q.x,p.y-q.y)+Math.hypot(from.x-floorPoint(a.from).x,from.y-floorPoint(a.from).y)+
  Math.hypot(to.x-floorPoint(b.to).x,to.y-floorPoint(b.to).y);
 const cost=effort({from,plan},to,cfg.verifiedWalking,s=>s,points);
 assert.ok(Number.isFinite(cost)&&cost>=lower-1e-5,'compared '+cost+' against minimum '+lower);
 assert.equal(cost,plan.walkingDistance);
});

import {findFootPath} from '../site/city2d-journey-guide.js';
import {wards} from '../site/city2d-atlas.js';
import {onRoad} from '../site/city2d-streets.js';
import {destinationAccess} from '../site/city2d-destination-search.js';
const {surveyBusWalks:survey,surveyBoardingWalk}=new Function('findFootPath',entry.slice(entry.indexOf('function* surveyBoardingWalk('),entry.indexOf('function offerAutomaticTrip('))+'return {surveyBusWalks,surveyBoardingWalk}')(findFootPath);
const area=wards.find(q=>q.name==='杏花旧坊'),block=world.at(area.i*width,originY(area.j));
const safeArea=(u,v)=>{
 const tile=world.at(u,v);
 return !!tile&&!tile.lake&&!tile.network?.tunnel&&!pedestrianRoadPlace(tile,u,v)&&!onRoad(tile,u,v);
};
const [ax,ay]=destinationAccess(block.stops['stop'+block.key],walkable,{approximate:true,safeArea}).point;
const goal={name:area.name,x:ax,y:ay};
function surveyPlan(a,b,legs=services,passable=walkable){
 const search=survey(a,b,legs,floorPoint,{width:world.w,roadway,passable,sliceMs:2});
 let q,steps=0;
 do{q=search.next();steps++}while(!q.done&&steps<2000);
 assert.ok(q.done);
 return {plan:q.value,steps};
}
for(const [a,b] of [[old,goal],[goal,old]])test('resumable campus bus survey '+a.name+' to '+b.name,()=>{
 const {plan,steps}=surveyPlan(a,b);
 assert.ok(steps>=3);
 assert.equal(plan?.line.route,campusFederalBus.key);
 assert.ok(plan.walkingDistance<Math.hypot(b.x-a.x,b.y-a.y));
 assert.deepEqual(plan.accessProof.points.at(-1),[floorPoint(plan.from).x,floorPoint(plan.from).y]);
 const stop=floorPoint(plan.to);
 const continuation=verifyBusContinuation({...plan,actualAlight:stop,index:1,scope,destination:b},stop,check);
 assert.equal(continuation.kind,'last');
 assert.equal(continuation.point.x,b.x);
});
test('a disconnected entrance or no operating vehicle offers no campus trip',()=>{
 assert.equal(surveyPlan(old,goal,[]).plan,null);
 assert.equal(surveyPlan(old,goal,services,(u,v)=>u!==goal.x&&walkable(u,v)).plan,null);
});

test('a distant verified route can be previewed without spawning or boarding a local bus',()=>{
 const campus=regionalCityBuses({specs:[campusFederalBus]});
 const regionals=regionalCityBuses({specs:[federalAvenueBus]});
 const local={services:()=>campus.services(world)};
 assert.equal(campus.state(world,goal.x,goal.y),'out-of-area');
 const choose=new Function('silverService','regionalBus','campusFederalValidation','world','regionalPlanningAccess','cross',
  entry.slice(entry.indexOf('function previewBusServices('),entry.indexOf('function offerAutomaticTrip('))+'return previewBusServices')(local,regionals,campus,world,1200,null);
 assert.deepEqual(choose(goal,old),[]);
 for(let n=0;n<2000&&campus.planningPending(world);n++)campus.pumpPlanning(world);
 const available=choose(goal,old);
 assert.equal(available.length,2);
 assert.equal(surveyPlan(goal,old,available).plan?.from,'总统府西北站');
 assert.equal(campus.services(world).length,0);
 assert.equal(campus.at(world,1200,campusFederalBus.key),null);
 campus.planningServices(world);
 assert.equal(campus.services(world).length,0);
});

test('remote approach reload surveys only the selected live direction and cannot mint a local seat',()=>{
 const api=regionalCityBuses({specs:[campusFederalBus]});
 const leg=services.find(l=>l.from==='总统府西北站');
 assert.equal(api.state(world,goal.x,goal.y),'out-of-area');
 const load=()=>api.approachService(world,leg);
 assert.equal(api.approachService(world,{...leg,to:leg.from}),null);
 assert.equal(api.approachService(world,{...leg,line:{...leg.line,route:'missing'}}),null);
 let result=load();
 assert.equal(result,'validating');
 for(let n=0;result==='validating'&&n<2000;n++)result=load();
 assert.equal(result?.from,leg.from);
 assert.equal(result.to,leg.to);
 assert.equal(api.services(world).length,0);
 assert.equal(api.at(world,1200,campusFederalBus.key),null);
 const stop=api.platform(world,leg.from);
 assert.ok(Math.hypot(stop.x-goal.x,stop.y-goal.y)>4000);
 const trip={leg,destination:old,legs:[leg],longEgress:true,state:'verify-approach',scope};
 const timers=[],ctx={
  regionalBus:api,campusFederalValidation:api,world,x:goal.x,y:goal.y,walkable,pedestrianRoadPlace,
  pedestrianWalkingPenalty,transportStops:points,transitPlatformPoint:p=>p,surveyBoardingWalk,
  canvas:{dataset:{}},document:{hidden:false},walkingSheetOpen:()=>false,footRoutePaused:()=>false,
  society:{visualReturnScope:()=>scope,sessionRejected:()=>false,live:()=>true,roadClockPaused:()=>false},
  autoTrip:trip,canPlanAtFeet:()=>true,setTimeout:f=>timers.push(f),
  cross:lazyCrosstown({list:[]},new Map()),apricotLocal:apricotNetwork(),silverRide:null
 };
 const run=new Function(...Object.keys(ctx),
  entry.slice(entry.indexOf('function routeStop('),entry.indexOf('function scopedCityBusBook('))+
  entry.slice(entry.indexOf('function matchingBusLine('),entry.indexOf('const silverService={'))+
  entry.slice(entry.indexOf('function remoteApproachNote('),entry.indexOf('function scheduleQueueSurvey('))+
  'return remoteBusApproach')(...Object.values(ctx));
 let next=run(trip);
 for(let i=0;i<1000&&next==='validating';i++){
  const resume=timers.shift();
  if(resume)resume();
  next=run(trip);
 }
 assert.equal(ctx.canvas.dataset.busApproachStage,'consumed');
 assert.equal(api.services(world).length,0);
 assert.equal(next?.name,leg.from);
 assert.deepEqual(next.walkingProof.points.at(-1),[stop.x,stop.y]);
});

test('a stable preview does not plan every frame, movement, services and confirm do recheck',()=>{
 const simulate=new Function('entryMode',`
 let x=1,y=2,refreshTripPlanning,tripApprovalSerial=1,uiPathBudget,calls=0,closed=false,rev=0;
 const tripApproval={open:true},tripConfirm={},tripSummary={},tripWalkInstead={},canvas={dataset:{}};
 const world={busGroundRevision:()=>rev},society={visualReturnScope:()=>'scope'},canPlanAtFeet=()=>true;
 const createPathBudget=()=>({}),UI_PATH_SLICE_MS=14,setTimeout=f=>f(),sameAutoPlan=()=>true;
 const sampleAutomaticTrip=()=>{calls++;return {from:{x,y},plan:{kind:'walk'}}};
 const closeTripApproval=()=>closed=true,autoTrip=null,guideWalkingDestination=()=>{},unboardedTripCaption=()=>entryMode;
 ${entry.slice(entry.indexOf('function offerAutomaticTrip('),entry.indexOf("tripApproval.addEventListener('close'"))}
 offerAutomaticTrip('街区',300,50,new Set(['步行']));
 for(let i=0;i<120;i++)refreshTripPlanning();
 const initial=calls;
 x++;refreshTripPlanning();rev++;refreshTripPlanning();refreshTripPlanning(true);
 const changes=calls;
 tripConfirm.onclick();
 return {initial,changes,calls,closed};
 `);
 assert.deepEqual(simulate('步行'),{initial:1,changes:4,calls:5,closed:true});
});

test('a cold dialog waits for real service validation before using its one long route preview',()=>{
 const simulate=new Function('surveyBusWalks','services','goal','old','points','world','walkable','pedestrianRoadPlace','pedestrianWalkingPenalty','rideGroups','campusFederalBus','federalAvenueBus','given',`
 const world63OwnerPlay=true,cross=null;
 ${entry.slice(entry.indexOf('function cityBusBook('),entry.indexOf('function continueCityBus('))}
 const oldBusBook=cityBusBook([federalAvenueBus,campusFederalBus]);
 ${entry.slice(entry.indexOf('function cityBusEntry('),entry.indexOf('function throughCityTrip('))}
 const {x,y}=goal,timers=[],setTimeout=f=>timers.push(f),transportStops=points,transitPlatformPoint=p=>p;
 let refreshTripPlanning,tripApprovalSerial=1,uiPathBudget,started=false,ready=false;
 const tripApproval={open:false,showModal(){this.open=true}},tripConfirm={},tripSummary={},tripWalkInstead={},canvas={dataset:{}};
 const society={visualReturnScope:()=>'scope',sessionRejected:()=>false},canPlanAtFeet=()=>true;
 const createPathBudget=()=>({}),UI_PATH_SLICE_MS=14,kilometres=n=>n/24000,regionalPlanningAccess=240000;
 const sampleAutomaticTrip=()=>{started=true;return {from:{x,y},plan:given??{kind:'unavailable'}}};
 const campusFederalValidation={planningPending:()=>started&&!ready},regionalBus={},silverRightSurvey={relevant:()=>false},
 apricotSix=silverRightSurvey,civicValidation={compiled(){},settled(){}},xuelinValidation={state:()=>null},
 civicStopPending=()=>false,unboardedTripCaption=()=>'unavailable',previewBusServices=()=>ready?services:[];
 ${entry.slice(entry.indexOf('function offerAutomaticTrip('),entry.indexOf("tripApproval.addEventListener('close'"))}
 offerAutomaticTrip(old.name,old.x,old.y,new Set(['公交']));
 const drain=()=>{for(let i=0;i<1000&&timers.length;i++)timers.shift()()};
 drain();ready=true;refreshTripPlanning(true);drain();
 return tripSummary.textContent;
 `);
 const summary=simulate(survey,services,goal,old,points,world,walkable,pedestrianRoadPlace,pedestrianWalkingPenalty,rideGroups,campusFederalBus,federalAvenueBus);
 assert.match(summary,/总统府西北站.*学苑联邦 2 路.*大学路东站/);
 const {plan}=surveyPlan(goal,old);
 const legs=[services[0],services[2]];
 const preview=plan=>simulate(survey,services,goal,old,points,world,walkable,pedestrianRoadPlace,pedestrianWalkingPenalty,rideGroups,campusFederalBus,federalAvenueBus,plan);
 const transfer={kind:'bus',legs,walkingDistance:2400};
 assert.match(preview(transfer),/室外步行共约 100 米/);
 assert.doesNotMatch(preview({...transfer,kind:'bus-partial',remaining:6000}),/室外步行共约/);
 assert.doesNotMatch(preview({...transfer,walkingDistance:Infinity}),/室外步行共约/);
 assert.ok(summary.includes('室外步行共约 '+Math.round(plan.walkingDistance/24)+' 米'));
});

import {landmarks} from '../site/city2d-institutions.js';
const residence={name:'银杏路的家',x:streetStops.home[0],y:streetStops.home[1]};
const palaceSite=landmarks.find(p=>p.name==='总统府');
const door=world.at(palaceSite.i*width,originY(palaceSite.j)).stops[palaceSite.id];
const palace={name:palaceSite.name,x:door[0],y:door[1]};
for(const [a,b] of [[residence,palace],[palace,residence],[residence,goal],[goal,residence]])
 test('two long walks around one operating bus '+a.name+' to '+b.name,()=>{
  const {plan}=surveyPlan(a,b);
  assert.equal(plan?.line.route,campusFederalBus.key);
  assert.ok(plan.accessProof.distance>1700&&plan.lastWalkDistance>1700);
  assert.ok(plan.walkingDistance<Math.hypot(a.x-b.x,a.y-b.y));
  const stop=floorPoint(plan.to);
  const end=verifyBusContinuation({...plan,actualAlight:stop,index:1,scope,destination:b},stop,check);
  assert.equal(end.kind,'last');
  assert.deepEqual([end.point.x,end.point.y],[b.x,b.y]);
 });

test('duplicate platform pairs cannot exhaust all four survey candidates',()=>{
 const service=services.find(s=>s.from==='大学路东站');
 const blocked=Array.from({length:4},(_,i)=>({from:'closed',to:'near',line:{mode:'公交',route:'fixture'+i}}));
 const lookup=n=>n==='closed'?{x:old.x+1,y:old.y}:n==='near'?goal:floorPoint(n);
 const scan=survey(old,goal,[...blocked,service],lookup,{width:world.w,roadway,
  passable:(u,v)=>!(u===old.x+1&&v===old.y)&&walkable(u,v)});
 let q;
 do{q=scan.next()}while(!q.done);
 assert.equal(q.value?.line.route,campusFederalBus.key);
});

test('regional shortlist keeps access at both ends of a long rural trip within 16 surveys',()=>{
 const specs=Array.from({length:24},(_,i)=>({key:'r'+i,stops:[],bounds:{west:i*100,east:i*100,north:0,south:0}}));
 const api=regionalCityBuses({specs,make:({specs:[s]})=>({state:()=>'ready',services:()=>[s.key]})});
 const a={x:0,y:0},b={x:2300,y:0};
 for(const [from,to] of [[a,b],[b,a]]){
  const request={from,to,accessUnits:2300};
  api.planningServices(world,request);api.pumpPlanning(world);
  const lines=api.planningServices(world,request);
  assert.equal(new Set(lines).size,16);
  assert.ok(lines.includes('r0')&&lines.includes('r23'));
 }
 assert.deepEqual(api.planningServices(world,{from:{x:3000,y:0},to:{x:4000,y:0},accessUnits:10}),[]);
});

test('manual stop menu selects the requested direction without navigation or a default ride',async()=>{
 const src=await (await import('node:fs/promises')).readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
 const code=src.slice(src.indexOf('function manualBusChoices()'),src.indexOf('function updateStationPrompt()'));
 const leg=(route,from='甲',to='乙')=>({from,to,line:{name:route+'路',route}});
 const a=leg('2'),b=leg('5'),c=leg('5','甲','丙');
 let services=[a,b,b,c,leg('5','乙','甲')],rows,chosen,open=false,here=true;
 const fields={title:{},body:{},visit:{removeAttribute(){}},rides:{replaceChildren(...items){rows=items}}};
 const context={world63OwnerPlay:true,cross:null,apricotLocal:{},world:{},path:[],indoor:()=>false,society:{live:()=>true,trafficTime:()=>100},stationWaitText:({route},t)=>route==="5"&&t===100?" · 已到站":"",
  paused:()=>open,routeStop:n=>n,transportStops:{get:n=>n},arrivedAtTransitPlatform:n=>here&&n==='甲',
  silverService:{services:()=>services,wait:l=>chosen=l},clearInput(){},$:id=>fields[id],tell(){},
  setInterval:()=>1,modal:{addEventListener(){},close(){open=false},showModal(){open=true}},button:(label,click)=>({textContent:label,click,style:{}})};
 const menu=Function(...Object.keys(context),'let busWait,silverRide,coastRide,autoTrip,car,cab,cycleRide,passage,bridgeRide;'+code+';return openManualBusMenu')(...Object.values(context));
 menu();
 assert.deepEqual(rows.map(r=>r.textContent),['2路 · 开往 乙','5路 · 开往 乙 · 已到站','5路 · 开往 丙 · 已到站','暂不乘车']);
 assert.equal(chosen,undefined);
 rows.at(-1).click();assert.equal(chosen,undefined);
 menu();services=[a,b];rows[2].click();assert.equal(chosen,undefined);
 menu();here=false;rows[1].click();assert.equal(chosen,undefined);
 here=true;menu();rows[1].click();assert.equal(chosen,b);assert.equal(open,false);
});

test('selected bus owns the only board button even beside other vehicles',async()=>{
 const src=await (await import('node:fs/promises')).readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
 const code=src.slice(src.indexOf('function syncStreetActions()'),src.indexOf('function installStreetActions()'));
 const board={},host={};
 const sync=Function('$','busWait','const world63OwnerPlay=true,indoor=()=>false,car=false,streetTramRide=false,silverRide=false,canvas={dataset:{}},nearbyBoardableBus=()=>true;'+code+';syncStreetActions()');
 const find=id=>id==='streetBoard'?board:host;
 sync(find,{});assert.ok(host.hidden&&board.hidden);
 sync(find,null);assert.ok(!host.hidden&&!board.hidden);
});

test('same NPC boards, travels and alights on shared bus even on route change',async()=>{
 const {scheduledBusRiders}=await import('../site/city2d-npc-street-mobility.js');
 const bus={vehicleId:'shared',route:'2',arrivalPhase:30000,atStop:'甲',nextStop:'乙',footX:5,footY:5,doorX:10,doorY:10,stopped:true};
 for(const fps of [15,30,60,120]){
  const sample=(t,fields={})=>scheduledBusRiders([{...bus,legElapsed:t,...fields}],10000+t);
  const person=sample(4000+1000/fps).people[0];
  assert.equal(person.travel,'上车');
  assert.equal(sample(12000,{stopped:false}).onboard[0].id,person.id);
  const arrived=sample(21000,{route:'3',atStop:'乙',nextStop:'丙',legElapsed:1000,arrivalPhase:50000});
  assert.equal(arrived.people[0].id,person.id);
  assert.equal(arrived.people[0].travel,'下车');
  assert.equal(arrived.people[0].stop,'乙');
  assert.equal(sample(5000,{doors:0}).people.length,0);
  assert.equal(sample(5000,{stopped:false}).people.length,0);
  assert.equal(scheduledBusRiders([{...bus,legElapsed:5000},{...bus,vehicleId:'other',legElapsed:5000}],15000).people.length,2);
 }
});

test('roof sign follows current route, never the shared vehicle or a made-up number',async()=>{
 const src=await (await import('node:fs/promises')).readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
 const sign=Function(src.slice(src.indexOf('function busSignText('),src.indexOf('let signCache='))+';return busSignText')();
 const names=new Map([['a','联邦大道 1 路'],['b','学苑联邦 2 路']]);
 const bus={vehicleId:'same',route:'a',name:'旧车次'};
 assert.equal(sign(bus,names),'联邦大道1路');
 assert.equal(sign({...bus,route:'b'},names),'学苑联邦2路');
 assert.equal(sign({name:'社区接驳'},names),'社区接驳');
 assert.equal(sign({},names),'非载客');
});

test('civic and Xuelin holds unload once and stay empty before departure',async()=>{
 const {scheduledBusRiders}=await import('../site/city2d-npc-street-mobility.js');
 const {civicFeederAt}=await import('../site/city2d-apricot-civic-bus.js');
 const {xuelinBusAt}=await import('../site/city2d-xuelin-bus.js');
 const route={key:'test',cycleMs:38000,stations:['甲','乙'].map(name=>({name,footX:5,footY:2,doorX:0,doorY:2})),
  legs:[0,1].map(i=>({travel:10000,poses:[{travel:0,x:i,y:0,length:0,angle:0},{travel:10000,x:1-i,y:0,length:1,angle:0}]}))};
 for(const [at,end] of [[t=>civicFeederAt(t,{period:50000,hold:12000,offset:0,route}),50000],
  [t=>xuelinBusAt(t,{proof:true,period:50000,departures:[0],local:route}),38000]]){
  const sample=t=>scheduledBusRiders([at(t)],t);
  const rider=sample(end-1000).onboard[0];
  assert.equal(sample(end+1000).people[0].id,rider.id);
  assert.equal(sample(end+1000).people[0].travel,'下车');
  assert.equal(sample(end+7000).onboard.length+sample(end+7000).people.length,0);
  assert.equal(sample(end+13000).people.length,0);
  assert.equal(sample(end+17000).people[0].travel,'上车');
 }
});
