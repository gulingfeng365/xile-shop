import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
process.env.CITY_NATIONAL='1';
const root=process.env.NATIONAL_FOOT_MAP_ROOT??new URL('../site/',import.meta.url).pathname;
const get=name=>import(new URL(name,'file://'+(root.endsWith('/')?root:root+'/')).href);
const {expand}=await get('city2d-roam.js'),{region,simulate}=await get('city2d-region.js'),{blocker}=await get('city2d-geometry.js'),
 {pedestrianRoadPlace,pedestrianWalkingPenalty}=await get('city2d-streets.js'),{findFootPath}=await get(process.env.FOOT_GUIDE_MODULE??'city2d-journey-guide.js'),
 {lazyCrosstown}=await get('city2d-crosstown.js'),{federalAvenueBus}=await get('city2d-federal-bus.js'),{campusFederalBus}=await get('city2d-campus-federal-bus.js'),
 {throughCandidates}=await get('city2d-through-service.js');
const source=fs.readFileSync(process.env.FULL_WALK_SOURCE??new URL('../site/city2d.js',import.meta.url),'utf8');
const cut=(start,end)=>{const i=source.indexOf(start),j=source.indexOf(end,i+1);return source.slice(i,j<0?source.length:j)};
const generator=cut('function* surveyBoardingWalk','function previewBusServices').split('function offerAutomaticTrip')[0];
const offer=cut('function offerAutomaticTrip',"tripApproval.addEventListener('close'");
const map=expand(region(simulate(0)),0,()=>{}),walk=(x,y)=>!blocker('street',x,y,map,true),road=(x,y)=>pedestrianRoadPlace(map.at(x,y),x,y),
 options={width:map.w,passable:walk,roadway:(x,y)=>road(x,y)==='road'?1:road(x,y)==='zebra'?.18:0,walkCost:(x,y)=>pedestrianWalkingPenalty(map.at(x,y),x,y)};
const context=vm.createContext({performance,findFootPath});vm.runInContext(generator,context);
const go=(a,b,services=[],platform=()=>null)=>{const search=context.surveyBusWalks(a,b,services,platform,options);let frames=0,t=performance.now(),max=0,r;do{const now=performance.now();r=search.next();max=Math.max(max,performance.now()-now);frames++;assert.ok(frames<10000)}while(!r.done);return {plan:r.value,frames,elapsed:performance.now()-t,max}};
const west={x:7893290,y:8346600},foot={x:7895325,y:8350027},door={x:7895350,y:8350028};
function check(a,b,p){
 assert.equal(p.kind,'walk');assert.equal(p.liveWalkSurvey,true);assert.ok(p.walkingProof.points.length);
 let u=a.x,v=a.y,dist=0;
 for(const [x,y] of p.walkingProof.points){const d=Math.hypot(x-u,y-v),n=Math.max(1,Math.ceil(d/2));for(let k=1;k<=n;k++)assert.ok(walk(u+(x-u)*k/n,v+(y-v)*k/n));dist+=d;u=x;v=y}
 assert.equal(u,b.x);assert.equal(v,b.y);assert.ok(Math.abs(dist-p.walkingProof.distance)<1e-6);
}
test('actual freight and west-station signed-map routes: bounded full proof in both directions',()=>{
 for(const [a,b] of [[foot,west],[west,door]]){const {plan,frames,elapsed,max}=go(a,b);assert.ok(plan,'original no-bus survey discarded full walk');check(a,b,plan);assert.ok(frames>1);console.log({points:plan.walkingProof.points.length,distance:plan.walkingProof.distance,frames,elapsed,max})}
});
test('actual line 2 East Li to East Garden keeps its known operating same-run priority',()=>{
 const old={list:[federalAvenueBus,campusFederalBus].map((g,i)=>({city:0,number:i+1,hub:g.stops[0].name,legs:[{key:g.key,from:g.stops[0].name,to:g.stops.at(-1).name}],stops:g.stops}))};
 const cross=lazyCrosstown(old,new Map()),line=cross.number(0,2),a=cross.station('大学路东·东里东行'),b=cross.station('大学路东·东园东行');
 const from=cross.point(a),to=cross.point(b);assert.ok(walk(from.x,from.y));assert.ok(walk(to.x,to.y));
 const services=throughCandidates(cross,from,to,72000);
 const plan=go(from,to,services,name=>{const s=cross.station(name);if(!s)return null;const p=cross.point(s);return walk(p.x,p.y)?p:null}).plan;
 assert.equal(plan.kind,'bus');assert.equal(plan.from,a.name);assert.equal(plan.to,b.name);assert.ok(plan.legs.length>=1);
 assert.ok(line.legs.some(l=>l.key===plan.line.route));assert.ok(plan.walkingDistance<1);console.log({line:line.id,route:plan.line.route,from:plan.from,to:plan.to,legs:plan.legs.length,walking:plan.walkingDistance});
});
function dialog(){
 const scheduled=[],calls=[],modeSet=new Set(['公交']);let scope='role-first',revision=2;
 const ctx=vm.createContext({performance,findFootPath,x:foot.x,y:foot.y,world:{w:map.w,at:(x,y)=>map.at(x,y),busGroundRevision:()=>revision},
  canPlanAtFeet:()=>true,walkable:walk,pedestrianRoadPlace,pedestrianWalkingPenalty,society:{visualReturnScope:()=>scope,sessionRejected:()=>false,live:()=>true,boardingIssue:()=>null},
  tripApprovalSerial:0,tripApproval:{open:false,showModal(){this.open=true}},tripConfirm:{},tripWalkInstead:{},tripSummary:{},canvas:{dataset:{}},
  setTimeout:fn=>scheduled.push(fn),document:{querySelectorAll:()=>[]},UI_PATH_SLICE_MS:14,uiPathBudget:null,createPathBudget:()=>({}),
  sampleAutomaticTrip:()=>({from:{x:ctx.x,y:ctx.y},plan:{kind:'pending'}}),
  transitPlatformPoint:()=>null,routeStop:()=>null,previewBusServices:()=>[],regionalBus:{planningPending:()=>false},campusFederalValidation:{planningPending:()=>false},
   regionalPlanningAccess:72000,silverRightSurvey:{relevant:()=>false},world63OwnerPlay:true,apricotSix:{},xuelinValidation:{state:()=>''},civicValidation:{compiled:()=>null,settled:()=>true},civicStopPending:()=>false,apricotLocal:{pendingOrigin:()=>false},column:()=>0,row:()=>0,
  kilometres:v=>v/24000,unboardedTripCaption:(name,kind)=>kind,sameAutoPlan:(a,b)=>a.kind===b.kind,
  closeTripApproval:()=>{ctx.tripApproval.open=false;ctx.tripApprovalSerial++},autoTrip:null,cancelAutoTrip:()=>{},guideWalkingDestination:(...args)=>calls.push(['live',...args]),startAutoWalk:(...args)=>calls.push(['proof',...args]),tell:msg=>calls.push(['tell',msg])});
 vm.runInContext(generator+'\n'+offer,ctx);ctx.offerAutomaticTrip('喜乐西站',west.x,west.y,modeSet);
 return {ctx,calls,modeSet,scope:v=>scope=v,rev:v=>revision=v,step:()=>scheduled.shift()?.(),run(){let n=0;while(scheduled.length){scheduled.shift()();assert.ok(++n<10000)}return n},scheduled}
}
test('confirmation survives a second exhausted UI budget and goes through ordinary live dynamic guide',()=>{
 const d=dialog();d.run();assert.equal(d.ctx.tripConfirm.hidden,false);assert.equal(d.ctx.tripSummary.textContent.includes('walk'),true);
 d.ctx.tripConfirm.onclick();assert.deepEqual(d.calls,[['live','喜乐西站',west.x,west.y]]);
});
test('completed dialog proof is invalidated by scope, precise position, scene, revision, selected modes or cancellation',()=>{
 for(const change of [d=>d.scope('role-next'),d=>d.ctx.x++,d=>d.ctx.world={...d.ctx.world},d=>d.rev(3),d=>d.modeSet.add('地铁'),d=>{d.ctx.tripApprovalSerial++;d.ctx.tripApproval.open=false}]){
  const d=dialog();d.run();assert.equal(d.ctx.tripConfirm.hidden,false);
  change(d);
  // A cancelled dialog has no reachable button in the UI; retained callback also must not move.
  if(d.ctx.tripApproval.open)d.ctx.tripConfirm.onclick();else d.ctx.refreshTripPlanning();
  assert.equal(d.calls.some(c=>c[0]==='live'||c[0]==='proof'),false);
 }
});
