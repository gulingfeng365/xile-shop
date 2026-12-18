import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const source=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const map=source('site/city2d.js'),transit=source('site/city2d-transit.js'),depot=source('site/city2d-depot-bays.js');
const titleCode=source('site/city2d-depot-title.js').replace(/^export /mg,'');
const titleAPI=new Function(titleCode+'\nreturn {activeDepotTitle,registeredParkedLocations}')();
function slice(src,a,b){
 const from=src.indexOf(a),to=src.indexOf(b,from);
 assert.ok(from>=0&&to>from,a);return src.slice(from,to)
}
const garages=slice(transit,' function carsPage(){',' function shuttle(target)');
const drive=slice(map,'  drive(selected,paint,dir){','  locate(p){');
const marker=slice(map,'function projectRegisteredParking(record){','function guideParkedCar(');
const changes=slice(map,'  if(registeredParked&&registeredTitle(registeredParked.model)?.key!==registeredParked.key){','  if(car&&!society.canDrive(');
const refreshDraw=slice(map,'  if(world63OwnerPlay&&!drivingRegistered&&(!registeredParked||registeredParked.authoritative||','  syncVehiclePlate();');
const bay={key:'fixture-existing-bay',x:120,y:200,heading:0,length:64,width:28};
const geom={};
const once=src=>src.replace(/^export /mg,'');
const validator=depot.match(/^const pose=.*;$/m)[0]+'\n'+depot.slice(depot.indexOf('export function verifiedDepotParkingPose('));
const projectionAPI=new Function('chooseRegisteredDepotBay','models','fleet','clearDriveHull',
 once(validator)+'\nreturn {createPrivateParkingProjector}')(
 world=>{assert.equal(world,geom);return {ok:true,pickup:bay}},{registered:[8,4]},[[0,0,0,0,'registered']],()=>true
);

class Element{
 constructor(label=''){this.textContent=label;this.children=[];this.dataset={};this.style={};this.value=''}
 append(e){this.children.push(e)}
 add(e){this.append(e)}
 setAttribute(){}
 replaceChildren(){this.children=[]}
}
const scopeA='a'.repeat(64),scopeB='b'.repeat(64);
// Reuse the existing isolated test's already-registered title. Do not
// create plates, acquire a vehicle, or populate any actual account.
const seeds=source('development/society/world63-registered-parking-isolated.test.mjs');
const {carTitle,when}=new Function(slice(seeds,"const origin='https://example.invalid',when=",'function mockRequest(')+
 '\nreturn {carTitle:people.a.caravan,when}')();
const tick={scope:scopeA,snapshot:{now:when,me:{caravan:carTitle}},tells:[],fallbacks:0,pickups:[]};
const type=titleAPI.activeDepotTitle(tick.snapshot,()=>true);
const spot={x:bay.x,y:bay.y,heading:bay.heading};
const projection=(scope,state,pose=spot)=>({
 mode:'private-depot-parking-v1',scope,title:type.key,city:type.city,model:type.model,
 state,bay:bay.key,pose
});

test('real garage open and refresh paths do not locate or paint a missing or old-generation private parking record',()=>{
 const panel=new Element(),screen=new Element();
 let closed=0;
 const params={...titleAPI,...projectionAPI,panel,screen,world:geom,tick,Element,
  dialog:{close(){closed++}},Option:class Option extends Element{},
  society:{visualReturnScope:()=>tick.scope,tradeSnapshot:()=>tick.snapshot,canDrive:()=>true}};
 const body=`
  const world63OwnerPlay=true,formalVehicles=true,indoor=()=>false,canChallenge=()=>false,canDrive=()=>true;
  let registeredParked=null,drivingRegistered=null,waypoint=null,bridgeRide=null,passage=null,cab=null,cycleRide=null,car=null,roadTrip=null,silverRide=null;
  let selected=0,paint=0;const colors=['blue'],catalog={},groups=['普通'],liveries=[],paintNames=['蓝'];
  const cars=[['回归车辆',10,2,null,'fixture',4,2]];
  const workingKits=[],kmh=x=>x,garage=()=>({}),modelGroup=()=>0,liveryFor=()=>0,paintFor=()=>0;
  const reset=()=>panel.replaceChildren(),draw=()=>{};
  const add=(parent,tag,label,fn)=>{const e=new Element(label);if(fn)e.onclick=fn;parent.append(e);return e};
  const btn=(parent,label,fn)=>add(parent,'button',label,fn),note=x=>add(panel,'p',x);
  const quoteCar=()=>({retail:0,total:0}),yuan=v=>v,tell=x=>tick.tells.push(x);
  const parkedLocations=registeredParkedLocations(),projectPrivateParking=createPrivateParkingProjector();
  const chooseRegisteredDepotBay=()=>{tick.fallbacks++;return {ok:true,pickup:{x:999,y:999,heading:0}}};
  const registeredTitle=model=>activeDepotTitle(tick.snapshot,()=>true,model);
  const setWaypoint=value=>{waypoint=value};
  const guideParkedCar=(p,index,depotKey)=>{tick.pickups.push({p,index,depotKey});setWaypoint({depotKey})};
  ${marker}
  const drive=({${drive}}).drive;
  ${garages}
  const refresh=()=>{${changes}\n${refreshDraw}};
  return {open:carsPage,refresh,visible:()=>registeredParked,currentWaypoint:()=>waypoint};
 `;
 const ui=new Function(...Object.keys(params),body)(...Object.values(params));
 const clickLocate=()=>{
  ui.open();
  const choice=panel.children.find(e=>e.textContent==='查找本人车辆');
  assert.ok(choice,'original formal garage lookup entry remains');choice.onclick()
 };
 tick.snapshot.recordedParking=projection(scopeA,'parked');
 clickLocate();
 assert.equal(ui.visible().scope,scopeA);assert.deepEqual(tick.pickups[0].p,spot);
 assert.ok(ui.currentWaypoint());
 // Same existing title, new authorized role scope, missing extension.
 tick.scope=scopeB;delete tick.snapshot.recordedParking;ui.refresh();
 assert.equal(ui.visible(),null);assert.equal(ui.currentWaypoint(),null);
 clickLocate();assert.equal(ui.visible(),null);assert.equal(tick.fallbacks,0);
 assert.equal(tick.tells.at(-1),'暂未核对到本车可用的正式停放点。');
 // Old response late, then explicit new-role no-record response.
 tick.snapshot.recordedParking=projection(scopeA,'parked');ui.refresh();
 assert.equal(ui.visible(),null);
 tick.snapshot.recordedParking=projection(scopeB,'unrecorded');ui.refresh();clickLocate();
 assert.equal(ui.visible(),null);assert.equal(tick.pickups.length,1);
 // New role's actual authority supplies a signed-in scope, exact car and bay.
 tick.snapshot.recordedParking=projection(scopeB,'parked');ui.refresh();clickLocate();
 assert.equal(ui.visible().scope,scopeB);assert.deepEqual(tick.pickups[1].p,spot);
 // No title (non-owner) cannot use a cached parking picture or claim a car.
 tick.snapshot={now:when,me:{}};ui.refresh();clickLocate();
 assert.equal(ui.visible(),null);assert.equal(ui.currentWaypoint(),null);assert.equal(tick.fallbacks,0);
 assert.match(tick.tells.at(-1),/没有可提取的营运车辆/);
 assert.equal(closed,5)
});
