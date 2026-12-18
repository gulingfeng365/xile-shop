// CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-apricot6-wait-dispatch.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {simulate,region} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {apricotBus,apricotBusAt,compileApricotBus,apricotBusNextArrival} from '../site/city2d-physical-bus.js';
import {streetBusStandingPoint,visibleStreetBusBoarding} from '../site/city2d-traffic.js';
import {createTrafficClock,roadVisualStaleMs,departureIssue} from '../site/city2d-traffic-clock.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const route=compileApricotBus(world),[first,second]=route.stations.map(s=>s.name);
assert.deepEqual([first,second],['杏花北苑','杏花北苑西南站']);
const legacy=createTrafficClock();assert.equal(legacy.observe({worldMs:3500000,paused:false},10),true);
assert.equal(legacy.dispatchPhase(11),70001);assert.equal(legacy.dispatchPhase(10+roadVisualStaleMs),null);
const clock=createTrafficClock(),data=phase=>({protocol:'world63-dual-phase-v1',motionMs:phase,worldMs:1800000000000+phase,revision:19,rate:1.5,paused:false});
let now=1000,issue='',routeAvailable=true,footAtStop=true;
const performance={now:()=>now},ambientRoadClock=clock;
const societySource=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8');
const anchor=societySource.match(/ const busDispatchTime=.*;/)?.[0];
assert.ok(anchor&&societySource.includes('trafficTime,busDispatchTime,roadVisualTime'));
const society={trafficTime:()=>clock.phase(now),busDispatchTime:Function('ambientRoadClock','performance',anchor+'return busDispatchTime')(ambientRoadClock,performance),
 live:()=>true,boardingIssue:()=>issue,visualReturnScope:()=>true,sessionRejected:()=>false};
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const block=(a,b)=>{const lo=source.indexOf(a),hi=source.indexOf(b,lo+a.length);assert.ok(lo>=0&&hi>lo);return source.slice(lo,hi)};
assert.match(source,/tell\(autoTrip\.leg\.line\?\.route===apricotBus\.key&&busDispatchHold\(autoTrip\.leg\.from\)\?/);
const providers={apricotBus,apricotBusNextArrival,society,world,document:{hidden:false},
 getApricotRoute:()=>routeAvailable?route:null,silverTraffic:(key,t)=>apricotBusAt(t,routeAvailable?route:null),
 silverRightBus:{key:'silver'},civicFeeder:{key:'civic'},civicValidation:{},federalHere:()=>null,
 arrivedAtTransitPlatform:()=>footAtStop,transportStops:new Map(route.stations.map(s=>[s.name,s])),
 apricotLocal:{nextArrival:()=>null},qingheBus:{nextArrival:()=>null},regionalBus:{nextArrival:()=>null},
 campusFederalValidation:{nextArrival:()=>null},xuelinValidation:{nextArrival:()=>null},
 busCaption:{textContent:''},busBoard:{hidden:false},busCancel:{hidden:true},busHud:{hidden:false},federalBoardPrompt:{},
 renderedBuses:new Map(),walkable:(x,y)=>!blocker('street',x,y,world,true),roadBodies:[],paused:()=>false,indoor:()=>false,inDetention:()=>false,
 visibleStreetBusBoarding,busSeatScope:()=> 'same',pocketModalOpen:()=>false,
};
const app=Function(...Object.keys(providers),
 `let busWait,autoTrip=null,silverRide=null,car=null,cab=null,cycleRide=null,passage=null,x=0,y=0,writes=0;
 const rememberStreetView=()=>{writes++;throw Error('must not board in this read-only test')};
 const $=()=>null;
 `+block('function canEnterSilver(','function refreshBoardedBusClock(')
  +block('function updateSilverBus(','function matchingBusLine(')
  +`return {set(from,to,automatic=false){const leg={from,to,line:{label:apricotBus.name},route:apricotBus.key};busWait={...leg,planned:leg};autoTrip=automatic?{state:'wait',leg}:null;},
       at(q){({x,y}=q)},step:updateSilverBus,tryBoard:enterSilverBus,busDispatchHold,
       state:()=>({busWait,autoTrip,writes,caption:busCaption.textContent,board:!busBoard.hidden,cancel:!busCancel.hidden})}`
 )(...Object.values(providers));
function assertHold(label=/本站班次暂未核实/){
 app.step();const before=app.state();assert.match(before.caption,label);
 assert.equal(before.board,false);assert.equal(before.cancel,true);
 assert.equal(app.tryBoard(),false);assert.equal(app.state().busWait,before.busWait);
 assert.equal(app.state().writes,0);return before;
}

app.set(first,second);assertHold();
assert.equal(app.busDispatchHold(first),true);
const start=Math.ceil(route.legs[0].travel+9000)+100;
assert.equal(apricotBusAt(start,route).atStop,second);
assert.equal(clock.observe(data(start),now),true);
app.step();
assert.match(app.state().caption,/在 杏花北苑 等候开往 杏花北苑西南站 的.*实车 · 预计等候/);
assert.equal(app.state().board,false);assert.equal(app.busDispatchHold(first),false);
app.set(second,first);
const actual=apricotBusAt(start,route);app.at(streetBusStandingPoint(actual));providers.renderedBuses.set(apricotBus.key,actual);app.step();
assert.match(app.state().caption,/已停稳开门 · 开往 杏花北苑/);
assert.equal(app.state().board,true); // legacy visible-door gate only, no action invoked

// Force legacy extrapolation to an exact later opening at the same genuine stop.
const elapsed=Math.max(1,Math.ceil((roadVisualStaleMs+1)/route.cycleMs))*route.cycleMs;
now+=elapsed;const displayOnly=apricotBusAt(clock.phase(now),route);assert.equal(displayOnly.atStop,second);
providers.renderedBuses.set(apricotBus.key,displayOnly);
app.set(second,first,true);const stopped=assertHold();
assert.equal(stopped.autoTrip.state,'wait');
assert.equal(stopped.busWait.from,second);assert.equal(stopped.busWait.to,first);
assert.equal(clock.observe(data(50),now),false);assertHold(); // rejected old source cannot refresh age
const newer=start+Math.ceil(elapsed);
const paused={...data(newer),paused:true,rate:0,revision:20};
assert.equal(clock.observe(paused,now),true);
issue=departureIssue(200,{me:{},paused:true,trafficClock:paused});assertHold(/正式世界已暂停/);
const running={...data(newer),revision:21};
assert.equal(clock.observe(running,now),true);issue='';
app.set(first,second);app.step();assert.match(app.state().caption,/预计等候/);
routeAvailable=false;assertHold();routeAvailable=true;
clock.observe(null,0);assertHold();
footAtStop=false;app.step();assert.equal(app.state().busWait,null);
console.log('Apricot 6: genuine both stops; fresh ETA and visible right-stop check; expired/missing/paused/rollback/no-route hold without boarding/writes');
