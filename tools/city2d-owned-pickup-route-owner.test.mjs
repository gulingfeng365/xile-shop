import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

const map=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
function implementation(name){
 const start=map.indexOf('function '+name+'(');
 assert.ok(start>=0,name);
 const end=map.indexOf('\n}',start);
 assert.ok(end>start,name);
 return map.slice(start,end+2);
}
const code=['guideParkedCar','cancelAutoTrip','startAutoWalk','updateAutoTrip'].map(implementation).join('\n');
const run=Function('state',code+`
 const x=100,y=200;
 let path=[[101,201]], waypoint={name:'旧步行终点',transit:true}, told='';
 let guideOpen=true, began=0,cancelled=0;
 const target={x:400,y:400}, pickup={x:410,y:405,side:1}, next={name:'原计划下一站',x:700,y:800};
 const garage={selected:0}, cars=[[0,0,0,0,'sedan']],models={sedan:[43,18]}, cityNames=['喜乐城'],registeredParked={city:0};
 const indoor=()=>false,pickupGuard=()=>({}),localRegisteredPlate=()=>null,canPlanAtFeet=()=>true;
 const pickupDoorPoint=()=>state.valid===false?null:pickup;
 const world={at:()=>({key:'real-tile',area:'货运站'})};
 const silverRide=state.silverRide,coastRide=state.coastRide,trainRide=state.trainRide;
 let autoTrip=state.trip?{state:state.trip,scope:'role',legs:[],index:0,destination:next}:null;
 let busWait=null;const busHud={},busLastWalk={},canvas={dataset:{}},document={hidden:false};
 const society={visualReturnScope:()=> 'role',sessionRejected:()=>false,roadClockPaused:()=>false};
 const walkingSheetOpen=()=>false,busSeatScope=()=> 'same';
 const verifyBusContinuation=()=>({kind:'walking',point:next});
 const silverService={serves:()=>true},walkingStationDistance=()=>1,campusFederalWalkLimit=()=>750;
 const tell=value=>{told=value},stop=()=>{path=[]},clearInput=()=>{};
 const setWaypoint=marker=>{waypoint=marker};
 const transitGuide={
  cancel(){if(!guideOpen)return false;guideOpen=false;cancelled++;stop();if(waypoint?.transit)setWaypoint(null);return true},
  start(station,mode,point){began++;guideOpen=true;setWaypoint({...point,transit:true});path=[[700,800]];return true}
 };
 const accepted=guideParkedCar(target,0,'registered');
 if(state.trip==='resume-connector')updateAutoTrip();
 return {accepted,waypoint,path,autoTrip,x,y,began,cancelled,guideOpen,told}
`);

test('confirmed owned pickup supersedes the current walking plan, not the player or car pose',()=>{
 const result=run({});
 assert.ok(result.accepted);assert.equal(result.waypoint?.pickup,true);
 assert.deepEqual([result.waypoint.x,result.waypoint.y],[410,405]);
 assert.deepEqual([result.x,result.y],[100,200]);assert.deepEqual(result.path,[]);
 assert.equal(result.cancelled,1);
});
test('a confirmed pickup cannot be overwritten by the pre-existing post-bus replan',()=>{
 const result=run({trip:'resume-connector'});
 assert.ok(result.accepted);assert.equal(result.waypoint?.pickup,true);
 assert.equal(result.began,0);assert.equal(result.autoTrip,null);
});
test('invalid pickup and boarded rides retain the current plan',()=>{
 const invalid=run({valid:false});
 assert.equal(invalid.accepted,false);assert.deepEqual(invalid.path,[[101,201]]);assert.equal(invalid.cancelled,0);
 for(const trip of [{silverRide:true},{coastRide:true},{trainRide:true},{trip:'metro-boarding'},{trip:'metro-riding'}]){
  const held=run(trip);
  assert.equal(held.accepted,false);assert.deepEqual(held.path,[[101,201]]);
  assert.equal(held.waypoint?.pickup,undefined);assert.equal(held.cancelled,0);
 }
});
