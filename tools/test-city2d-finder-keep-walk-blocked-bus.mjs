// CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-finder-keep-walk-blocked-bus.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {simulate,region,column,row} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {apricotBus,compileApricotBus} from '../site/city2d-physical-bus.js';
import {currentTripPlanner,walkingConnectionDistance} from '../site/city2d-traffic-clock.js';
import {unboardedTripCaption} from '../site/city2d-destination-search.js';
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const section=(a,b)=>{const start=source.indexOf(a),end=source.indexOf(b,start+a.length);assert.ok(start>=0&&end>start,a);return source.slice(start,end)};
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const route=compileApricotBus(world),[north,south]=route.stations;
assert.equal(south.name,'杏花北苑西南站');
const stops=new Map([north,south].map(r=>[r.name,r]));
const go={name:north.name,x:north.footX,y:north.footY};
const start=[7895327.5,8366920];
const platform=({name})=>{const r=stops.get(name);return r?{x:r.footX,y:r.footY}:null};
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const verifiedWalking=(a,b)=>walkingConnectionDistance(a,b,{width:world.w,walkable});
const line={name:apricotBus.name,label:apricotBus.name,mode:'公交',route:apricotBus.key};
const leg={from:south.name,to:north.name,line};
const realPlanner=currentTripPlanner(()=>start,()=>({services:[leg],floorPoint:n=>platform({name:n}),verifiedWalking}));
const survey=realPlanner.sample(go,new Set(['公交']));assert.equal(survey.plan.kind,'bus');assert.equal(survey.plan.from,south.name);
const openDlg={open:false,showModal(){this.open=true},close(){this.open=false}};
let modes=['公交'],approach=null,waitCount=0,notes=[];
const noPending={planningPending:()=>false,relevant:()=>false,state:()=> 'ready',compiled:()=>null,settled:()=>true};
const tripConfirm={},tripWalkInstead={},tripSummary={};
const provider={tripApproval:openDlg,tripConfirm,tripWalkInstead,tripSummary,regionalBus:noPending,campusFederalValidation:noPending,
 silverRightSurvey:noPending,apricotSix:noPending,xuelinValidation:noPending,civicValidation:noPending,regionalPlanningAccess:null,
 world,unboardedTripCaption,canPlanAtFeet:()=>true,sampleAutomaticTrip:(p,m)=>realPlanner.sample(p,m),
 tell:t=>notes.push(t),guideWalkingDestination:()=>{throw Error('must not replace existing walk without explicit choice')},
 society:{visualReturnScope:()=> '7'.repeat(64),live:()=>true,boardingIssue:()=>''},transportStops:stops,transitPlatformPoint:platform,
 document:{hidden:false,querySelectorAll:()=>modes.map(value=>({value}))},canvas:{dataset:{}},walkingSheetOpen:()=>false,indoor:()=>false,
 inDetention:()=>false,column,row,journeyHud:{hidden:true},journeyStatus:{},kilometres:v=>v/24000,
 intended:()=>{waitCount++},walkStart:p=>{approach=p;return true}};
const app=Function(...Object.keys(provider),`
 const roadBodies=[];let path=[],waypoint=null,autoTrip=null,refreshTripPlanning=null,x=0,y=0;
 let car=null,cab=null,silverRide=null,cycleRide=null,bridgeRide=null,passage=null;
 const transitGuide={cancel(){}},cancelAutoTrip=()=>{autoTrip=null};
 function startAutoWalk(p){path=[[p.x,p.y]];waypoint={name:p.name,transit:true,mode:'步行'};return walkStart(p)}
 const silverService={wait(l){if(!arrivedAtTransitPlatform(transportStops.get(l.from),'公交'))return false;intended();return true}};
 `+(source.includes('function footSegmentOccupied(')?section('function footSegmentOccupied(','function startFootSegment('):'')
 +section('function arrivedAtTransitPlatform(','const journeyHud=')
 +section('function updateAutoTrip(','const tripApproval=')
 +section('const sameAutoPlan=','tripApproval.addEventListener(\'close\',()=>{refreshTripPlanning')
 +`return {seed(p){[x,y]=p;autoTrip=null;path=[[x,y+8]];waypoint={name:'杏花人家往原目的地',transit:true,mode:'步行'}},
   choices(){return {path,waypoint,trip:autoTrip}},offer:offerAutomaticTrip,step:updateAutoTrip,
   feet(p){x=p.x;y=p.y},bodies(v){roadBodies.splice(0,roadBodies.length,...v)}};
 `)(...Object.values(provider));

app.seed(start);const old=app.choices();
const foot=platform(south);assert.ok(walkable(foot.x,foot.y));
const cover={...foot,level:'surface',c:1,s:0,halfLength:43,halfWidth:18};
app.bodies([cover]);
app.offer(go.name,go.x,go.y);assert.equal(openDlg.open,true);assert.equal(app.choices().path,old.path);
tripConfirm.onclick();
assert.equal(openDlg.open,true,'failed bus confirmation must not destroy the preview or the older walk');
assert.match(tripSummary.textContent,/原步行路线保留/);assert.equal(app.choices().path,old.path);
assert.equal(app.choices().waypoint,old.waypoint);assert.equal(approach,null);assert.equal(waitCount,0);
// A coincident vehicle at a separate elevation cannot cover the ground curb.
app.bodies([{...cover,level:'underpass'}]);tripConfirm.onclick();
assert.equal(openDlg.open,false);assert.equal(app.choices().trip.state,'approach');
assert.deepEqual([approach.x,approach.y],[foot.x,foot.y]);assert.equal(waitCount,0);
app.step();assert.equal(waitCount,0);app.feet(foot);app.step();
assert.equal(waitCount,1);assert.equal(app.choices().trip.state,'wait');
assert.ok(notes.at(-1).includes('正在候车'));assert.ok(notes.every(n=>!/已上|已下车|已到目的地/.test(n)));

// Production exposes no taxi selection. Empty actual checkbox input never calls a taxi,
// confirms a bus, or stops a walk just by previewing and closing.
assert.match(source,/const connected=new Set\(\['公交','地铁'\]\);/);
modes=[];app.seed(start);const noService=app.choices();
app.offer(go.name,go.x,go.y);
assert.equal(app.choices().path,noService.path);
assert.doesNotMatch(tripSummary.textContent,/已叫|派车|预计上车/);
openDlg.close();assert.equal(app.choices().waypoint,noService.waypoint);assert.equal(waitCount,1);
console.log('Exact map survey: Apricot 6 genuine Finder leg, blocked curb keeps existing walk, available curb enters wait only after real standing point; no official taxi option.');

