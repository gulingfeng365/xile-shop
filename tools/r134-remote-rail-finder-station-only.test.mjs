// node --experimental-vm-modules --test tools/r134-remote-rail-finder-station-only.test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
process.env.CITY_NATIONAL='1';
const read=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8'),mods=new Map();
function module(n){if(!mods.has(n))mods.set(n,new vm.SourceTextModule(read(n),{identifier:n}));return mods.get(n)}
async function load(n){const m=module(n);if(m.status==='unlinked')await m.link(p=>module(p.replace(/^\.\//,'').split('?')[0]));
 if(m.status==='linked')await m.evaluate();return m.namespace}
const {currentTripPlanner}=await load('city2d-traffic-clock.js');
const {hasOrdinaryRail,terminals,connections}=await load('city2d-hubs.js');
const {transitPlatformKind}=await load('city2d-transit.js');
const {region,simulate,width,column,row,originY}=await load('city2d-region.js');
const {expand}=await load('city2d-roam.js');
const {metro2AutoJourney}=await load('city2d-corridors.js');
const {blocker}=await load('city2d-geometry.js');
const {unboardedTripCaption}=await load('city2d-destination-search.js');
const {kilometres}=await load('city2d-grid.js');
const src=read('city2d.js');
const part=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert.ok(i>=0&&j>i);return s.slice(i,j)};
const w=region(simulate(0));expand(w,0,()=>{});
const getStation=target=>terminals.find(s=>s.mode==='高铁'&&s.name===target);
const platform=new Function('transitPlatformKind','world','width','column','row','originY','hasOrdinaryRail',
 'const street={};'+part(src,'function transitPlatformPoint(','function arrivedAtTransitPlatform(')+';return transitPlatformPoint'
 )(transitPlatformKind,w,width,column,row,originY,hasOrdinaryRail);

test('intercity 云埠东站 finder does not auto board or buy a railway ticket',()=>{
 const remote=getStation('云埠东站'),origin=getStation('喜乐西站');
 const p=platform(remote,'高铁'),at=platform(origin,'高铁');
 assert.ok(p&&at);
 assert.equal(p.id,'metro-'+p.tile.key);
 assert.equal(p.tile.terminal.name,remote.name);
 assert.equal(p.checkpoint,'service','manual hall service remains a separate interaction');
 assert.equal(blocker('street',p.x,p.y,w,true),undefined,'displayed point is a walkable outdoor frontage');
 assert.ok(kilometres(Math.hypot(at.x-p.x,at.y-p.y))>2);
 const g101=connections.find(r=>r.name==='G101'),k102=connections.find(r=>r.name==='K102');
 assert.ok(g101.path.includes(remote.name));
 assert.equal(hasOrdinaryRail(remote.name),false);
 assert.ok(k102.path.includes(origin.name));assert.equal(platform(origin,'普通铁路').checkpoint,'ordinaryRail');
 const cells={
  travel:{open:true,close(){this.open=false}},autoPublicTrip:{checked:true},tripIntro:{},
  navigator:{open:false,showModal(){this.open=true},close(){this.open=false}},
  summary:{},confirm:{},walk:{}
 };
 const chosen=new Set(['公交','地铁']);
 const calls=[];
 const e={cells,chosen,at,metro2AutoJourney,kilometres,unboardedTripCaption,currentTripPlanner,calls};
 const ui=new Function('e',`
  const {cells,chosen,at,metro2AutoJourney,kilometres,unboardedTripCaption,currentTripPlanner,calls}=e;
  const $=id=>cells[id],regionalBus={},campusFederalValidation={planningPending:()=>false},silverRightSurvey={relevant:()=>false},apricotSix={relevant:()=>false},
   xuelinValidation={state:()=>null},civicValidation={compiled:()=>null,settled:()=>false},coastService=null,world={};
  const regionalPlanningAccess=12000,[x,y]=[at.x,at.y],society={live:()=>true,trafficTime:()=>1000},coastScope=()=>null,
   walkingStationDistance=()=>null,newLongWalkingBudget=()=>null,metroStreetGate=()=>null,planCoastAutoTrip=()=>null;
  const tripPlanner=currentTripPlanner(()=>[x,y],()=>({services:[],floorPoint:()=>null,verifiedWalking:walkingStationDistance}));
  const tripApproval=cells.navigator,tripConfirm=cells.confirm,tripWalkInstead=cells.walk,tripSummary=cells.summary;
  const document={querySelectorAll:()=>[...chosen].map(value=>({value}))};
  const transitGuide=null,canPlanAtFeet=()=>true,blockIndoorFinderRoute=()=>false,guideWalkingDestination=(...args)=>calls.push(['walk',...args]);
  const car=false,cab=false,cycleRide=false,passage=false,silverRide=false,bridgeRide=false,coastRide=false;
  let autoTrip=null,refreshTripPlanning=null;
  `+part(src,'function sampleAutomaticTrip(','tripApproval.addEventListener')+
  part(src,'function selectFormalDestination(','function resolveMapAccess')+';return selectFormalDestination')(e);
 ui(remote.name,[p.x,p.y]);
 assert.equal(cells.navigator.open,true);
 assert.equal(cells.confirm.hidden,true,'no executable public plan without verified services');
 assert.equal(cells.walk.hidden,false);
 assert.equal(calls.length,0,'viewing does not move, buy a ticket or board');
 assert.doesNotMatch(cells.summary.textContent,/买票|购票|自动上高铁|自动上火车/);
 cells.walk.onclick();
 assert.deepEqual(calls,[['walk',remote.name,p.x,p.y]],'walking alternative uses the exact same station entrance');
 assert.equal(cells.navigator.open,false);
 cells.autoPublicTrip.checked=false;ui(remote.name,[p.x,p.y]);
 assert.deepEqual(calls.at(-1),['walk',remote.name,p.x,p.y],'only-walk uses the same physical entrance');
 assert.match(src,/高铁和普通火车只导航到车站，须在站内自行检票乘车/);
 assert.match(src,/if\(inMetro\(\)&&k!=='exit'\)\{openTransit\(metro,k==='ordinaryRail'\?'普通铁路'/);
});
