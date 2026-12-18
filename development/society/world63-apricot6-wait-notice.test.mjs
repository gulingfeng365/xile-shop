import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker,streetStops} from '../../site/city2d-geometry.js';
import {apricotBus,apricotBusAt,apricotBusNextArrival,compileApricotBus} from '../../site/city2d-physical-bus.js';
import {streetBusStandingPoint,visibleStreetBusBoarding} from '../../site/city2d-traffic.js';
import {busSeatScope} from '../../site/city2d-bus-continuation.js';

const source=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const extract=(first,next)=>source.slice(source.indexOf('function '+first+'('),source.indexOf('function '+next+'('));
const gate=extract('canEnterSilver','enterSilverBus');
const hud=extract('updateSilverBus','matchingBusLine');
const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const route=compileApricotBus(world);
assert.ok(route);
const bus=apricotBusAt(100,route),foot=streetBusStandingPoint(bus);
assert.ok(foot);
const walkable=(x,y)=>!blocker('street',x,y,world,true);
assert.equal(visibleStreetBusBoarding(bus,bus,foot.x,foot.y,{walkable,bodies:[]}),true);
const run=new Function('details','apricotBus','apricotBusAt','apricotBusNextArrival',
 'busSeatScope','visibleStreetBusBoarding','route','world','foot','walkable',
 `
 let {phase,scope,rendered,issue,routeAvailable}=details;
 let busWait={from:route.stations[0].name,to:route.stations[1].name,
  line:{label:apricotBus.name},route:apricotBus.key,planned:{}};
 const initialWait=busWait,x=foot.x,y=foot.y;
 const busCaption={textContent:''},busBoard={hidden:false},busCancel={hidden:true},federalBoardPrompt={};
 const federalHere=()=>null,arrivedAtTransitPlatform=()=>true,transportStops=new Map();
 const society={live:()=>true,trafficTime:()=>phase,visualReturnScope:()=>scope,boardingIssue:()=>issue,sessionRejected:()=>false};
 const getApricotRoute=()=>routeAvailable?route:null;
 const silverTraffic=(k,t=phase)=>k===apricotBus.key?apricotBusAt(t,getApricotRoute()):null;
 const renderedBuses=new Map(rendered?[[rendered.route,rendered]]:[]);
 const off={nextArrival:()=>null},apricotLocal=off,qingheBus=off,regionalBus=off,campusFederalValidation=off,xuelinValidation=off;
 const silverRightBus={},civicFeeder={},roadBodies=[];
 const document={hidden:false},world63OwnerPlay=true,car=false,cab=false,cycleRide=null,passage=null,
  silverRide=null,autoTrip=null,paused=()=>false,indoor=()=>false,inDetention=()=>false;
 ${gate}
 ${hud}
 updateSilverBus();
 return {...busCaption,board:!busBoard.hidden,cancel:!busCancel.hidden,retained:busWait===initialWait}
`);
const show=(extra={})=>run({phase:100,scope:'a'.repeat(64),rendered:bus,issue:'',routeAvailable:true,...extra},
 apricotBus,apricotBusAt,apricotBusNextArrival,busSeatScope,visibleStreetBusBoarding,route,world,foot,walkable);
test('real apron: only confirmed authority and the exact stopped bus show board',()=>{
 const ready=show();
 assert.equal(ready.board,true);
 assert.match(ready.textContent,/已停稳开门/);
 const unbound=show({scope:null});
 assert.equal(unbound.board,false);
 assert.match(unbound.textContent,/无法核对当前角色/);
 assert.equal(unbound.cancel,true);
 assert.equal(unbound.retained,true);
 const wrongCycle=show({rendered:{...bus,cycle:bus.cycle+1}});
 assert.equal(wrongCycle.board,false);
 assert.doesNotMatch(wrongCycle.textContent,/已停稳开门/);
});
test('route or current motion missing reports unavailable, ordinary moving bus still waits',()=>{
 const missing=show({routeAvailable:false});
 assert.equal(missing.board,false);
 assert.equal(missing.cancel&&missing.retained,true);
 assert.match(missing.textContent,/班次暂不可用/);
 assert.match(show({phase:null}).textContent,/班次暂不可用/);
 assert.match(show({phase:11000,rendered:null}).textContent,/等候开往/);
 assert.equal(show({phase:11000,rendered:null}).board,false);
 assert.equal(show({issue:'正式世界已暂停'}).textContent,'正式世界已暂停');
});
