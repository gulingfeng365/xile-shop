import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {registeredParkedLocations} from '../site/city2d-depot-title.js';

const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const range=(left,right)=>source.slice(source.indexOf(left),source.indexOf(right,source.indexOf(left)));
const scope='1'.repeat(64);
const title={key:'car-A',model:0,city:0};
const depot={x:800,y:900,heading:0};
const curb={x:900,y:900,heading:0};
function mapPage(locations){
 const c={society:{visualReturnScope:()=>scope},world:{at:()=>({key:1,area:'杏花东街'})},
  drivingRegistered:null,registeredParked:null,parkedLocations:locations,
  chooseRegisteredDepotBay:()=>({ok:true,pickup:depot}),title,
  cars:[['某车',0,0,0,'car']],models:{car:[0,20]},garage:{selected:0},
  indoor:()=>false,pickupGuard:()=>({}),pickupDoorPoint:()=>({x:900,y:930,side:1}),x:890,y:930,
  cityNames:['喜乐城'],localRegisteredPlate:()=>'杏·00001',
  setWaypoint:w=>{c.waypoint=w},tell:s=>{c.notice=s}};
 runInNewContext(range('function projectRegisteredParking','function markRegisteredPickup')+
  range('function guideParkedCar','function setCar(on')+
  '\nprojection=projectRegisteredParking(title); guideParkedCar(projection.spot,projection.model,projection.key);',c);
 return c;
}

test('fresh page offers labeled registered pickup, not a claimed previously parked location',()=>{
 const c=mapPage(registeredParkedLocations());
 assert.equal(c.projection.spot,depot);
 assert.match(c.notice,/登记提车点/);
 assert.doesNotMatch(c.waypoint.name,/本页停车点/);
});

test('existing local pose is labeled page parking; reload never represents the old curb as persisted',()=>{
 const same=registeredParkedLocations();
 same.put(scope,title.key,curb);
 const parked=mapPage(same);
 assert.deepEqual(parked.projection.spot,curb);
 assert.match(parked.waypoint.name,/本页停车点/);
 assert.match(parked.waypoint.name,/杏·00001/);
 const fresh=mapPage(registeredParkedLocations());
 assert.equal(fresh.projection.spot,depot);
 assert.match(fresh.waypoint.name,/登记提车点/);
 assert.match(source,/registeredParked\.source='page-park';\s*parkedLocations\.put/);
 assert.match(source,/刷新后只提供登记提车点/);
});
