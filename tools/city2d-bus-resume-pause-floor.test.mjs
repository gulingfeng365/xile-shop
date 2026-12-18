import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createTrafficClock} from '../site/city2d-traffic-clock.js';
import {readPublicClock} from '../site/city2d-world-calendar.js';
const read=p=>readFileSync(new URL('../site/'+p,import.meta.url),'utf8');
const map=read('city2d.js'),soc=read('city2d-society.js');
const start=soc.slice(soc.indexOf('const ambientRoadClock='),soc.indexOf('const sceneClock='));
const clockStart=soc.indexOf('    if(ambientRoadClock.observe(result.trafficClock,receiptTime))');
const renderStart=soc.indexOf('    sceneClock.observe(result.trafficClock',clockStart);
const addClock=soc.slice(clockStart,renderStart);
const body=map.slice(map.indexOf('function updateSilverBus(confirmedPhase='),map.indexOf(' const leg=busWait;\n if(!arrivedAtTransitPlatform'))+'\n}';
const packet=(p,revision,paused=false)=>({worldMs:15000000+revision*3000,motionMs:p,rate:paused?0:1.5,
 paused,revision,protocol:'world63-dual-phase-v1'});
test('an accepted pause just before the next curb cannot settle the bus on the street paint floor',()=>{
 const ride={silverStop:true,key:'silver-bus:01',from:'银杏路',to:'大学路',line:{label:'银杏1路'},arrivalPhase:100750};
 const realPause=100250;
 let at=0;
 const api=runInNewContext(start+`;({observe:(result,receiptTime)=>{${addClock}},
  phase:()=>ambientRoadClock.phase(at()),riding:typeof ridingTrafficTime==='function'?ridingTrafficTime:undefined})`,
  {createTrafficClock,readPublicClock,at:()=>at,performance:{now:()=>at}});
 api.observe({trafficClock:packet(realPause-1000,5)},0);at=2000;
 api.observe({trafficClock:packet(realPause,6,true)},at);
 assert.ok(api.phase()>=ride.arrivalPhase,'shared extrapolated floor would claim arrival');
 const messages=[],busAt=phase=>({route:ride.key,x:phase,y:5}),ctx={world63OwnerPlay:true,silverRide:ride,busWait:null,world:{},federalHere:()=>null,federalBoardPrompt:{},
  busCaption:{},busBoard:{},busCancel:{},busHud:{},x:0,y:0,silverTraffic:(_key,phase)=>busAt(phase),
  society:{trafficTime:api.phase,ridingTrafficTime:api.riding,visualReturnScope:()=> 'scope',sessionRejected:()=>false},busSeatScope:()=> 'same',document:{hidden:false},
  silverRightArrival:(_ride,_route,phase)=>phase>=ride.arrivalPhase?{x:10,y:20}:null,getSilverRightRoute:()=>null,tell:m=>messages.push(m),stop:()=>{},destinations:()=>{},refresh:()=>{},
  canvas:{dataset:{}},autoTrip:null,rememberStreetView:()=>{},transportStops:new Map(),transitPlatformPoint:()=>({x:10,y:20}),walkable:()=>true,
  civicFeeder:{key:'unrelated'},silverRightBus:{key:ride.key},apricotBus:{key:'unrelated'},apricotLocal:{arrived:()=>null,owns:()=>false},
  qingheBus:{arrived:()=>null},regionalBus:{arrived:()=>null},campusFederalValidation:{arrived:()=>null},xuelinValidation:{arrived:()=>null}};
 const update=runInNewContext(body+';updateSilverBus',ctx);
 update(realPause);const expected=busAt(realPause);
 for(const elapsed of [2020,25200]){
  at=elapsed;update();assert.equal(ctx.silverRide,ride);
  assert.equal(ctx.x,expected.x);assert.equal(ctx.y,expected.y);assert.deepEqual(messages,[]);
 }
 api.observe({trafficClock:packet(realPause+1,7)},at);
 update();assert.equal(ctx.silverRide,ride,'the first unpaused frame still cannot use the old paint floor');
 at+=1000;update();
 assert.equal(ctx.silverRide,null);
 assert.deepEqual(messages,['已到 '+ride.to+'，已从站边下车。']);
});
