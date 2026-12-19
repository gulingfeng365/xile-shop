// CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-apricot6-wait-seat-context.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {simulate,region} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {apricotBus,apricotBusAt,compileApricotBus,apricotBusNextArrival} from '../site/city2d-physical-bus.js';
import {streetBusStandingPoint,visibleStreetBusBoarding} from '../site/city2d-traffic.js';
import {createTrafficClock} from '../site/city2d-traffic-clock.js';
import {busSeatScope} from '../site/city2d-bus-continuation.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const route=compileApricotBus(world),[first,second]=route.stations.map(s=>s.name);
assert.deepEqual([first,second],['杏花北苑','杏花北苑西南站']);
const clock=createTrafficClock(),data=phase=>({protocol:'world63-dual-phase-v1',motionMs:phase,worldMs:1800000000000+phase,revision:19,rate:1.5,paused:false});
const now=1000;let scope=null,denied=false,routeAvailable=true,footAtStop=true;
const performance={now:()=>now},ambientRoadClock=clock;
const societySource=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8');
const anchor=societySource.match(/ const busDispatchTime=.*;/)?.[0];
assert.ok(anchor&&societySource.includes('trafficTime,busDispatchTime,roadVisualTime'));
const society={trafficTime:()=>clock.phase(now),busDispatchTime:Function('ambientRoadClock','performance',anchor+'return busDispatchTime')(ambientRoadClock,performance),
 live:()=>true,boardingIssue:()=>'',visualReturnScope:()=>scope,sessionRejected:()=>denied};
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const block=(a,b)=>{const lo=source.indexOf(a),hi=source.indexOf(b,lo+a.length);assert.ok(lo>=0&&hi>lo);return source.slice(lo,hi)};
const providers={apricotBus,apricotBusNextArrival,society,world,document:{hidden:false},
 getApricotRoute:()=>routeAvailable?route:null,silverTraffic:(key,t)=>apricotBusAt(t,routeAvailable?route:null),
 silverRightBus:{key:'silver'},civicFeeder:{key:'civic'},civicValidation:{},federalHere:()=>null,
 arrivedAtTransitPlatform:()=>footAtStop,transportStops:new Map(route.stations.map(s=>[s.name,s])),
 apricotLocal:{nextArrival:()=>null},qingheBus:{nextArrival:()=>null},regionalBus:{nextArrival:()=>null},
 campusFederalValidation:{nextArrival:()=>null},xuelinValidation:{nextArrival:()=>null},
 busCaption:{textContent:''},busBoard:{hidden:false},busCancel:{hidden:true},busHud:{hidden:false},federalBoardPrompt:{},
 renderedBuses:new Map(),walkable:(x,y)=>!blocker('street',x,y,world,true),roadBodies:[],paused:()=>false,indoor:()=>false,inDetention:()=>false,
 visibleStreetBusBoarding,busSeatScope,pocketModalOpen:()=>false,
};
const app=Function(...Object.keys(providers),
 `let busWait,autoTrip=null,silverRide=null,car=null,cab=null,cycleRide=null,passage=null,x=0,y=0,writes=0;
 const rememberStreetView=()=>{writes++;throw Error('must not board in this read-only test')};
 const $=()=>null;
 `+block(source.includes('function apricotWaitSeatAuthorized(')?'function apricotWaitSeatAuthorized(':'function canEnterSilver(','function refreshBoardedBusClock(')
  +block('function updateSilverBus(','function matchingBusLine(')
  +`return {set(from,to,automatic=false){const leg={from,to,line:{label:apricotBus.name},route:apricotBus.key};busWait={...leg,planned:leg};autoTrip=automatic?{state:'wait',leg}:null;},
       at(q){({x,y}=q)},step:updateSilverBus,tryBoard:enterSilverBus,busDispatchHold,
       state:()=>({busWait,autoTrip,writes,caption:busCaption.textContent,board:!busBoard.hidden,cancel:!busCancel.hidden})}`
 )(...Object.values(providers));

const phase=Math.ceil(route.legs[0].travel+9000)+100;
const actual=apricotBusAt(phase,route);assert.equal(actual.atStop,second);
assert.equal(clock.observe(data(phase),now),true);
app.set(second,first);app.at(streetBusStandingPoint(actual));
providers.renderedBuses.set(apricotBus.key,actual);
const waiting=app.state().busWait;
const invalid=[null,'malformed','a'.repeat(64)];
for(const p of invalid){
 scope=p;denied=p?.length===64;
 app.step();const state=app.state();
 assert.equal(state.board,false,'signed identity missing/rejected must not offer board');
 assert.equal(state.cancel,true);
 assert.match(state.caption,/核对当前角色/);
 assert.equal(app.tryBoard(),false);
 assert.equal(app.state().busWait,waiting);
 assert.equal(app.state().writes,0);
}
denied=false;scope='a'.repeat(64);
app.step();assert.equal(app.state().board,true);
assert.match(app.state().caption,/已停稳开门/);
app.at({x:actual.x+500,y:actual.y+500});app.step();assert.equal(app.state().board,false);
assert.equal(app.state().busWait,waiting);assert.equal(app.state().writes,0);
console.log('Apricot 6 same actual curb/vehicle: signed context missing, malformed or rejected hides board before actions; accepted scope preserves original physical gate.');
