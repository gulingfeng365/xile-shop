import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {coastFerryStops,coastArrival,coastMissedArrival,coastBerthVisible} from '../site/city2d-coast-ferry.js';
import {busSeatScope} from '../site/city2d-bus-continuation.js';

const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const a=src.indexOf('function updateCoastRide()'),b=src.indexOf('function selectFormalDestination(',a);
assert.ok(a>=0&&b>a);
const install=new Function('f','coastArrival','coastMissedArrival','coastBerthVisible','busSeatScope',`
 let {coastRide,autoTrip,x,y}=f;
 const coastFerryStops=[],coastService={at:()=>f.boat},coastHud={},coastBoard={},coastCaption={textContent:''};
 const coastCanBoard=()=>false,indoor=()=>false,coastScope=()=>f.scope,coastNow=()=>f.now,walkable=()=>true;
 const society={sessionRejected:()=>false,live:()=>true,trafficTime:()=>42};
 const canvas={dataset:{coastFerry:'aboard'}},document={get hidden(){return f.hidden}},roadBodies=[];
 const pedestrianVehicleBlocked=()=>false,tell=()=>{},destinations=()=>{},refresh=()=>{};
 return ()=>{const coastRendered=f.painted;run(coastRendered);return {coastRide,x,y,caption:coastCaption.textContent,autoTrip,canvas}};
 function run(coastRendered){
  ${src.slice(a,b)}
  updateCoastRide()
 }
`);
const signed='a'.repeat(64),port=coastFerryStops[1].name;
const sample=()=>({scope:signed,now:55,hidden:false,coastRide:{id:'ferry',cycle:3,to:port,scope:signed,trip:null},
 boat:{id:'ferry',cycle:3,x:2000,y:3000,atPort:port,to:coastFerryStops[0].name,pier:[100,300]},x:150,y:180});
const check=f=>install(f,coastArrival,coastMissedArrival,coastBerthVisible,busSeatScope);
test('manual passage requires same live identity and a fresh painting of its actual destination berth',()=>{
 const f=sample(),update=check(f);
 f.scope=null;
 const held=update();assert.deepEqual([held.x,held.y],[150,180]);assert.ok(held.coastRide);
 f.scope=signed;
 const unpainted=update();assert.ok(unpainted.coastRide);
 f.painted={...f.boat,paintedAt:50};
 const arrived=update();assert.equal(arrived.coastRide,null);assert.deepEqual([arrived.x,arrived.y],[100,300]);
});
test('manual passage cannot adopt a later loop or another role even if a matching pier is drawn',()=>{
 const f=sample(),update=check(f);f.boat.cycle++;f.painted={...f.boat,paintedAt:50};
 const later=update();
 assert.deepEqual([later.x,later.y],[150,180]);assert.match(later.caption,/尚未确认上岸/);
 f.scope='b'.repeat(64);
 const other=update();assert.equal(other.coastRide,null);assert.deepEqual([other.x,other.y],[150,180]);
});
