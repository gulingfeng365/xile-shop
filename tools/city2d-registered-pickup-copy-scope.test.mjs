import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const main=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const titles=readFileSync(new URL('../site/city2d-depot-title.js',import.meta.url),'utf8');
function routeAndCounter(action){
 const segment=(start,end)=>{
  const a=main.indexOf(start),b=main.indexOf(end,a+1);
  assert.ok(a>=0&&b>a,start);
  return main.slice(a,b)
 };
 const fragments=[
  ['function showFreightPickupCounter(id){','function showTerminalWayfinding(){'],
  ['function setWaypoint(next){',"$('bearing').onclick"],
  ['function compass(){','function toggleRace(){'],
  ['function localRegisteredPlate(key){','function syncVehiclePlate(){'],
  ['function guideParkedCar(p,index=garage.selected,depotKey){','function setCar(']
 ];
 if(main.includes('function reconcileRegisteredPickupIdentity(){')){
  fragments.push(['function tellRegisteredPickup(text,scope){','function projectRegisteredParking(record){']);
  assert.match(segment('function frame(t){','function showCourt('),/reconcileRegisteredPickupIdentity\(\);[\s\S]*?const state=streetReentryStatus/);
 }
 const functions=fragments.map(([a,b])=>segment(a,b)).join('\n');
 return new Function('action',titles.replace(/\bexport /g,'')+functions+`
 let scope='a'.repeat(64),rejected=false,waypoint,redirections=0,freightPickupIdentity=null,registeredPickupNotice=null;
 const snapshot={now:20,me:{caravan:{city:0,model:0,purchased:1,insuredUntil:100,plate:'杏·00011'}}};
 const society={visualReturnScope:()=>scope,tradeSnapshot:()=>snapshot,sessionRejected:()=>rejected,live:()=>true,canDrive:()=>true};
 const registeredTitle=m=>activeDepotTitle(snapshot,society.canDrive,m);
 const title=registeredTitle(),registeredParked={...title,scope,spot:{x:40,y:30,heading:0}};
 const dom={};
 const $=id=>dom[id]??={
  textContent:'',children:[],append(item){
   if(typeof item==='string')this.textContent+=item;
   else {this.children.push(item);item.parent=this}
  },replaceChildren(...items){this.children=[];for(const item of items)this.append(item)},contains(item){return this.children.includes(item)},
  toggleAttribute(){},getAttribute(k){return this[k]},setAttribute(k,v){this[k]=v}
 };
 const modal={open:false,showModal(){this.open=true},close(){this.open=false}};
 const world63OwnerPlay=true,garage={selected:0},cars=[['海蓝轿车',null,null,null,'sedan']],models={sedan:[43,18]},cityNames=['喜乐城'];
 const world={at:()=>({key:2,area:'银杏路'})},document={hidden:false};
 const x=0,y=0,coastRide=null,trainRide=null,perspective=null,indoor=()=>false;
 const pickupDoorPoint=()=>({x:40,y:30,side:1}),pickupGuard=()=>({}),vehicleDoor=()=>false;
 const screenBearing=()=>({arrow:'→',direction:'右'}),angle=()=>0,metresFor=n=>n/24,destinationDistanceLabel=n=>n+'米';
 const tell=s=>{$('status').textContent=s};
 const freightPickupCounter=()=>({name:'货运站取车柜台',city:0}),canPlanAtFeet=()=>true,near=()=>'spot';
 const button=(label,handler)=>({label,handler,remove(){this.parent.children=this.parent.children.filter(child=>child!==this)}});
 const stop=()=>{},clearInput=()=>{},markRegisteredPickup=()=>{redirections++};
 const view=()=>({
  clear:!waypoint,hidden:$('bearing').hidden,
  bearing:$('bearingCopy').textContent,aria:$('bearing')['aria-label'],status:$('status').textContent,
  modal:modal.open,counter:$('body').textContent,actions:$('rides').children.map(v=>v.label),
  sameBody:registeredParked.spot.x===40&&registeredParked.spot.y===30,redirections
 });
 guideParkedCar(registeredParked.spot,0,title.key);showFreightPickupCounter('spot');
 const initial=view();
 if(action==='401'){scope=null;rejected=true}
 else if(action==='switch'){scope='b'.repeat(64)}
 else if(action==='unknown')scope=null;
 else if(action==='unrelated'){
  scope='b'.repeat(64);
  setWaypoint({name:'一般地点',x:80,y:90});
  $('body').textContent='普通地标说明';$('rides').replaceChildren(button('查看普通地标',()=>{}));
  $('status').textContent='独立操作提示';
 }
 if(typeof reconcileRegisteredPickupIdentity==='function')reconcileRegisteredPickupIdentity();
 return {initial,after:view()};
 `)(action)
}
for(const scenario of ['401','switch'])test('drops scoped wayfinding and private counter copy on '+scenario,()=>{
 const {initial,after}=routeAndCounter(scenario);
 assert.match(initial.bearing,/杏·00011/);assert.match(initial.counter,/杏·00011/);
 assert.equal(after.clear,true);assert.equal(after.hidden,true);
 for(const copy of [after.bearing,after.aria,after.status,after.counter])assert.doesNotMatch(copy,/杏·00011/);
 assert.equal(after.modal,true);
 assert.deepEqual(after.actions,['查看本城车行报价','进入货运站']);
 assert.equal(after.sameBody,true);assert.equal(after.redirections,0);
});
test('a temporary unknown read does not clear an existing route, body or counter',()=>{
 const {initial,after}=routeAndCounter('unknown');
 assert.deepEqual(after,initial);
});
test('another place, counter and newer status are not touched',()=>{
 const {after}=routeAndCounter('unrelated');
 assert.equal(after.clear,false);assert.match(after.bearing,/一般地点/);
 assert.equal(after.counter,'普通地标说明');assert.deepEqual(after.actions,['查看普通地标']);
 assert.equal(after.status,'独立操作提示');
});
