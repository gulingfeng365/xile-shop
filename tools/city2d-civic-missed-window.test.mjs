import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';

const map=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const begin=map.indexOf('function updateSilverBus('),end=map.indexOf('function matchingBusLine(',begin);
assert.ok(begin>=0&&end>begin);
const install=new Function('box',`
 let {silverRide,autoTrip,busWait,x,y}=box;
 const {civicFeeder,busCancel,busBoard,busHud,canvas,busCaption}=box;
 const society={trafficTime:()=>box.phase,visualReturnScope:()=>box.scope,sessionRejected:()=>false};
 const civicValidation={compiled:()=>null},renderedBuses=new Map();
 const federalHere=()=>null,federalBoardPrompt={};
 const busSeatScope=(_saved,current)=>current==='different'?'changed':current?'same':'pending';
 const refreshBoardedBusClock=()=>{box.clockQueries++};
 const silverTraffic=()=>{box.vehicleQueries++;return {x:9000,y:9000,atStop:'喜乐市政厅'}};
 const civicFeederAlighting=()=>{box.proofQueries++;return box.proof};
 const tell=s=>{box.notice=s};
 const walkable=()=>true,world63OwnerPlay=true,world={},roadBodies=[];
 const transitPlatformPoint=()=>({x:100,y:100}),transportStops=new Map();
 const silverRightBus={key:'other-right'},apricotBus={key:'other-apricot'};
 const stop=()=>{},destinations=()=>{},refresh=()=>{},rememberStreetView=()=>{};
 const document={get hidden(){return box.hidden}};
 ${map.slice(begin,end)}
 return phase=>{updateSilverBus(phase);return {x,y,ride:silverRide,autoTrip}};
`);
const fixture=()=>({silverRide:{key:'civic-test',to:'喜乐市政厅',line:{label:'杏花北苑社区接驳'},
 civicStamp:{closes:9000},scope:'same',lastPhase:8500},civicFeeder:{key:'civic-test'},
 autoTrip:{state:'ride',index:0},x:750,y:820,scope:'same',phase:8900,hidden:false,proof:null,
 vehicleQueries:0,proofQueries:0,clockQueries:0,busCancel:{},busBoard:{},busHud:{},canvas:{dataset:{}},busCaption:{}});

test('missing original right-door window holds the last position and never follows the next bus or starts the next leg',()=>{
 const box=fixture(),update=install(box);
 const missed=update(9000);
 assert.equal(box.busCaption.textContent,'已错过原班下车窗口，尚未确认下车。只核对原行程，不自动改乘。');
 assert.deepEqual([missed.x,missed.y,missed.ride.lastPhase],[750,820,8500]);
 assert.equal(missed.ride.missedRightDoor,true);
 assert.deepEqual(missed.autoTrip,{state:'ride',index:0});
 assert.equal(box.vehicleQueries+box.proofQueries,0);
 box.hidden=true;box.silverRide.waitingClock=true;update(12000);
 box.hidden=false;box.silverRide.waitingClock=false;box.proof={x:12,y:34};
 const repeated=update(8900);
 assert.deepEqual([repeated.x,repeated.y,repeated.autoTrip.index],[750,820,0]);
 assert.equal(box.vehicleQueries+box.proofQueries+box.clockQueries,0);
 assert.match(box.busCaption.textContent,/尚未确认下车/);
 box.scope='different';update();
 assert.match(box.busCaption.textContent,/角色或世界已变更/);
});

test('an accepted right-door proof in the original open window still lands once and unlocks the walking leg',()=>{
 const box=fixture(),update=install(box);
 box.proof={x:123,y:456};
 const accepted=update(8999);
 assert.deepEqual([accepted.x,accepted.y,accepted.ride],[123,456,null]);
 assert.equal(accepted.autoTrip.index,1);
 assert.equal(accepted.autoTrip.state,'resume-connector');
 assert.equal(box.proofQueries,1);
 update(9000);
 assert.equal(box.proofQueries,1);
 assert.equal(accepted.autoTrip.index,1);
});
