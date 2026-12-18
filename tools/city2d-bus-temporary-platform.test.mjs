import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {busSeatScope} from '../site/city2d-bus-continuation.js';
const code=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
function cut(start,end,at=0){
 const first=code.indexOf(start,at),last=code.indexOf(end,first);
 assert.ok(first>=0&&last>first);return code.slice(first,last)
}
const arrived=cut('function arrivedAtTransitPlatform(', '\\nconst journeyHud='.replace('\\n','\n'));
const canBoard=cut('function canEnterSilver(', '\nfunction enterSilverBus(');
const clockTick=cut('function updateSilverBus(', '\nfunction matchingBusLine(');
const wait=cut(' wait(leg){', '\n};',code.indexOf('const silverService='));
const cancel=cut('function cancelAutoTrip(){', '\nfunction startAutoWalk(');
const fixtureFactory=new Function('busSeatScope',`
 const xy=[7843625,8346762],station={name:'银杏路站',i:9337,j:11592};
 let x=xy[0],y=xy[1],platform={x,y},scope='a'.repeat(64),rejected=false,boardings=0;
 const world63OwnerPlay=true,apricotBus={},world={},silverRightBus={key:'silver-bus:01'},civicFeeder={};
 const busWaitLine={route:silverRightBus.key,label:'银杏 1 路'};
 const leg={from:station.name,to:'大学路',line:busWaitLine},destination={name:'大学路',x:7846500,y:8346700};
 const trip={state:'wait',coast:false,scope,leg,destination};
 let busWait=null,autoTrip=trip,silverRide=null,coastRide=null,cycleRide=null,cab=null,car=null,passage=null,bridgeRide=null;
 const busHud={},busCaption={},busBoard={},busCancel={},busLastWalk={},federalBoardPrompt={};
 const document={hidden:false},federalHere=()=>null,canvas={dataset:{}},inDetention=()=>false,indoor=()=>false,paused=()=>false;
 const $=()=>null,pocketModalOpen=()=>false,walkable=()=>true,roadBodies=[],visibleStreetBusBoarding=()=>true;
 const column=()=>station.i,row=()=>station.j;
 const matchingBusLine=()=>busWaitLine,transferProof={},transportStops=new Map([[station.name,station]]);
 const transitPlatformPoint=()=>platform;
 const noArrival={nextArrival:()=>null};
 const apricotLocal=noArrival,qingheBus=noArrival,regionalBus=noArrival,campusFederalValidation=noArrival,xuelinValidation=noArrival;
 const getSilverRightRoute=()=>({}),silverRightNextArrival=()=>null;
 const society={live:()=>true,trafficTime:()=>8,boardingIssue:()=>null,visualReturnScope:()=>scope,sessionRejected:()=>rejected};
 const bus={route:leg.line.route,atStop:leg.from,nextStop:leg.to};
 const renderedBuses=new Map([[bus.route,bus]]);
 let appeared=false,lastNotice='';
 const silverTraffic=()=>appeared?bus:null,tell=text=>{lastNotice=text};
 const transitGuide={cancel:()=>true};
 const enterSilverBus=()=>{boardings++;return true};
 ${arrived}${canBoard}${clockTick}${cancel} const service={${wait}};
 const started=service.wait(leg),originalWait=busWait;
 return {started, suspend:()=>{platform=null}, restore:()=>{platform={x:xy[0],y:xy[1]}},
  walkAway:()=>{x+=36}, tick:()=>updateSilverBus(), canBoardNow:()=>canEnterSilver(bus), busArrives:()=>{appeared=true},
  roleChange:()=>{scope='b'.repeat(64)}, loseRoleSample:()=>{scope=null}, invalidateAuth:()=>{rejected=true},
  read:()=>({boardings, x,y, waitUnchanged:!!busWait&&busWait===originalWait,
   tripUnchanged:autoTrip===trip,destUnchanged:autoTrip?.destination===destination,
   caption:busCaption.textContent, hidden:busHud.hidden, boardHidden:busBoard.hidden,cancelHidden:busCancel.hidden,lastNotice})
 };
 `);
const begin=()=>{const f=fixtureFactory(busSeatScope);assert.equal(f.started,true);return f};
test('temporarily unauthenticated platform retains the same waiting job and cannot board',()=>{
 const f=begin();f.suspend();f.busArrives();
 assert.equal(f.canBoardNow(),false);
 f.tick();const s=f.read();
 assert.equal(s.waitUnchanged,true);assert.equal(s.tripUnchanged,true);assert.equal(s.destUnchanged,true);
 assert.equal(s.boardings,0);assert.equal(s.boardHidden,true);assert.equal(s.cancelHidden,false);
 assert.match(s.caption,/本站候车位置暂不可核对.*原计划已保留/);
 assert.deepEqual([s.x,s.y],[7843625,8346762]);
 f.restore();f.tick();assert.equal(f.read().boardings,1);
});
test('actual walking away cancels even while the sampled stop is unavailable',()=>{
 const f=begin();f.suspend();f.walkAway();f.tick();
 const s=f.read();assert.equal(s.tripUnchanged,false);
 assert.equal(s.hidden,true);assert.equal(s.boardings,0);
});
test('no boarding on missing actor scope and wrong actors cannot keep someone else’s wait',()=>{
 const f=begin();f.busArrives();f.loseRoleSample();
 assert.equal(f.canBoardNow(),false);
 f.tick();assert.equal(f.read().waitUnchanged,true);assert.equal(f.read().boardings,0);
 f.roleChange();f.tick();
 assert.equal(f.read().tripUnchanged,false);assert.equal(f.read().hidden,true);
});
