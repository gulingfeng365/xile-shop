// CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-qinghe-live-transfer-window.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {interlinedCityBus,qingheSpecs} from '../site/city2d-interlined-bus.js';
import {walkingConnectionDistance,verifyBusContinuation} from '../site/city2d-traffic-clock.js';
import {streetBusStandingPoint,visibleStreetBusBoarding} from '../site/city2d-traffic.js';
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const dispatch=interlinedCityBus(),[four,five]=['清河北苑 4 路','清河北苑 5 路'].map(n=>qingheSpecs.find(s=>s.name===n));
const B=four.bounds,center={x:(B.east+B.west)/2,y:(B.north+B.south)/2};
for(let n=0;n<2400&&dispatch.state(world,center.x,center.y)==='validating';n++)dispatch.pump(world,center);
assert.equal(dispatch.state(world,center.x,center.y),'operating');
const [first,second]=[four,five].map((s,i)=>dispatch.services(world).find(l=>l.line.route===s.key&&(i?l.from==='清河北苑':l.to==='清河北苑')));
const p=Math.ceil(dispatch.nextArrival(world,0,four.key,first.from))+1;
const before=dispatch.at(world,p,four.key),exitAt=Math.ceil(before.arrivalPhase)+1;
const old=dispatch.at(world,exitAt,five.key),foot=streetBusStandingPoint(old);
assert.equal(old.stopped,true);assert.equal(old.atStop,second.from);assert.equal(before.vehicleId,old.vehicleId);
const endpoint=streetBusStandingPoint(dispatch.at(world,Math.ceil(old.arrivalPhase)+1,five.key));
const destination={...endpoint,name:'清河北苑东站'},actualAlight={...foot,name:second.from};
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const walk=(a,b)=>walkingConnectionDistance(a,b,{width:world.w,walkable});
let now=exitAt+9001,walks=0,boardingWrites=0,msg='';
const later=dispatch.nextArrival(world,now,five.key,second.from);
assert.ok(later>now);assert.equal(dispatch.at(world,now,five.key)?.stopped,false);
const renewed=dispatch.at(world,later+.01,five.key);
assert.equal(renewed.stopped,true);assert.equal(renewed.atStop,second.from);
assert.equal(renewed.vehicleId,old.vehicleId);assert.notEqual(renewed.cycle,old.cycle);
const map=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const cut=(a,b)=>{const i=map.indexOf(a),j=map.indexOf(b,i);assert.ok(i>=0&&j>i);return map.slice(i,j)};
const scope='read-only-role',trip={state:'resume-connector',scope,legs:[first,second],index:1,actualAlight,destination};
const phase=()=>now,free=()=>false,station=new Map([[second.from,{name:second.from,point:foot}]]);
const obs=new Map([[five.key,old]]);
const ctx={document:{hidden:false},canvas:{dataset:{}},world,walkingSheetOpen:free,x:foot.x,y:foot.y,stampApricotBoarding:free,
 busSeatScope:(a,b)=>a===b?'same':'changed',society:{trafficTime:phase,visualReturnScope:()=>scope,
  sessionRejected:free,roadClockPaused:free,live:()=>true,boardingIssue:()=>''},silverTraffic:(key,t)=>dispatch.at(world,t??now,key),
 busCaption:{textContent:''},busHud:{},busCancel:{},busBoard:{},busLastWalk:{},federalBoardPrompt:{},federalHere:()=>null,
 transportStops:station,transitPlatformPoint:s=>s?.point,
 arrivedAtTransitPlatform:s=>s?.name===second.from,verifyBusContinuation,walkingStationDistance:walk,
 campusFederalWalkLimit:(_n,n)=>n,newLongWalkingBudget:()=>null,canPlanAtFeet:()=>true,paused:free,inDetention:free,indoor:free,
 startAutoWalk:q=>{walks++;return q.x===foot.x&&q.y===foot.y},tell:x=>{msg=x},transitGuide:{cancel(){}},
 journeyHud:{hidden:true},apricotBus:{},silverRightBus:{key:'silver'},world63OwnerPlay:true,civicFeeder:{key:'civic'},
 apricotLocal:{nextArrival:()=>null},qingheBus:dispatch,regionalBus:{nextArrival:()=>null},campusFederalValidation:{nextArrival:()=>null},xuelinValidation:{nextArrival:()=>null},
 renderedBuses:obs,walkable,roadBodies:[],visibleStreetBusBoarding,pocketModalOpen:free,$:()=>null,
 rememberStreetView:()=>{boardingWrites++;throw Error('must not board test passenger')},
};
const app=Function(...Object.keys(ctx),'trip',`let autoTrip=trip,busWait=null,silverRide=null,car=null,cab=null,cycleRide=null,passage=null,coastRide=null;
 const silverService={serves:leg=>dispatchServices(leg),wait(leg){if(!dispatchServices(leg))return false;
  busWait={from:leg.from,to:leg.to,line:leg.line,route:leg.line.route,planned:leg};return true}};
 const dispatchServices=leg=>qingheBus.services(world).some(row=>row.line.route===leg.line.route&&row.from===leg.from&&row.to===leg.to);
`+cut('function canEnterSilver(','function refreshBoardedBusClock(')+cut('function updateSilverBus(','function matchingBusLine(')+
 cut('function updateAutoTrip(','const tripApproval=')+`return {step:updateAutoTrip,frame:updateSilverBus,
 check:()=>canEnterSilver(silverTraffic(busWait.route)),tryBoard:enterSilverBus,state:()=>({trip:autoTrip,wait:busWait,ride:silverRide})}`)(...Object.values(ctx),trip);
app.step();assert.equal(trip.state,'approach');assert.equal(walks,1);
app.step();assert.equal(trip.state,'wait');assert.equal(app.state().wait.from,second.from);assert.equal(app.state().wait.to,second.to);
app.frame();assert.equal(app.state().ride,null);assert.equal(trip.destination,destination);
assert.match(ctx.busCaption.textContent,/等候开往.*预计等候/);
assert.equal(app.tryBoard(),false);assert.equal(boardingWrites,0);
now=later+.01;assert.equal(app.check(),false,'next eligible physical window requires the new cycle on screen');
obs.set(five.key,renewed);assert.equal(app.check(),true,'new actual window is legally eligible, without triggering button');
assert.equal(app.state().ride,null);assert.equal(boardingWrites,0);
console.log(JSON.stringify({oldCycle:old.cycle,newCycle:renewed.cycle,missed:exitAt+9001,next:later,destination:trip.destination.name,foot:[foot.x,foot.y],boardingWrites}));
