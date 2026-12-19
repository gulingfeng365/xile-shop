// Portrait dashboard layout contract. Use the existing compact DOM move
// with an isolated document/vehicle title; not an Android browser test.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {fleetPlate} from '../../site/city2d-fleet.js';

const src=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
function part(a,b){
 const i=src.indexOf(a),j=src.indexOf(b,i+a.length);
 assert.ok(i>=0&&j>i);
 return src.slice(i,j);
}
const dashboard=part('function compactDrivingDashboard(', 'const drivingDashboard=world63OwnerPlay');
const read=part("    const speed=Math.round(kmh(throttle));\n    $('step').textContent=speed+' km/h';",
 '    canvas.dataset.heading=bodyYaw.toFixed(3);canvas.dataset.speed=speed;');
const current=(condition)=>({now:15000,me:{caravan:{city:0,model:0,plate:fleetPlate(0,41),purchased:12000,insuredUntil:50000,condition}}});
const key=activeDepotTitle(current(50),()=>true).key;
const evaluate=new Function('activeDepotTitle','key','input',dashboard+`
 const btn=(tag='')=>({tag,hidden:false,parentElement:null,events:0,textContent:'',children:[],
  setAttribute(){},toggleAttribute(){},focus(){},contains(){return false},get parentNode(){return this.parentElement},
  append(item){item.parentElement=this;this.children.push(item)},prepend(item){item.parentElement=this;this.children.unshift(item)},
  before(item){item.parentElement=this.parentElement},after(item){if(this.parentElement)this.parentElement.append(item)}});
 const world=btn('world'),play=btn('play'),dashboard=btn('dashboard'),reverseControl=btn('reverse');
 const speedometer=btn('speedometer'),step=btn('step');world.append(dashboard);dashboard.append(reverseControl);dashboard.append(speedometer);
 const doc={createElement:btn,createComment:btn,addEventListener(){},fullscreenElement:null};
 const media={matches:true,addEventListener(){}};
 const drivingDashboard=compactDrivingDashboard({world,play,dashboard,reverse:reverseControl,media,doc});
 const output=world.children.find(ch=>ch.id==='mapDrivingReadout');
 drivingDashboard.driving(true);
 const kmh=()=>input.speed??99,throttle=100,reverse=!!input.reverse,world63OwnerPlay=true,drivingRegistered=input.drivingRegistered??key;
 const society={tradeSnapshot:()=>input.snapshot,canDrive:()=>input.allowed!==false};
 const $=id=>id==='step'?step:speedometer;
 `+read+`
 return {outside:dashboard.parentElement===play&&speedometer.parentElement===dashboard,float:output.textContent,hidden:output.hidden,
  dashboard:speedometer.textContent,driveButtonStillInDashboard:reverseControl.parentElement===dashboard};
`);
test('compact portrait instrument shows legal 0 to 100% below the map and never widens the floating readout',()=>{
 for(const condition of [0,87,100]){
  const a=evaluate(activeDepotTitle,key,{snapshot:current(condition),reverse:condition===0});
  const gear=condition===0?'R':'D';
  assert.deepEqual(a,{outside:true,float:gear+' · 99 km/h',hidden:false,dashboard:gear+'　99 km/h · 车况 '+condition+'%',driveButtonStillInDashboard:true});
 }
});
test('absent, malformed, expired, other-title and forbidden conditions leave both speed-only outputs',()=>{
 const expired=current(70);expired.me.caravan.insuredUntil=14999;
 const other=current(65);other.me.caravan.plate=fleetPlate(0,42);
 for(const input of [{snapshot:null},{snapshot:current(undefined)},{snapshot:current('72')},{snapshot:current(75.5)},
  {snapshot:current(-1)},{snapshot:current(101)},{snapshot:expired},{snapshot:other},{snapshot:current(50),allowed:false}]){
  const a=evaluate(activeDepotTitle,key,input);
  assert.equal(a.float,'D · 99 km/h');assert.equal(a.dashboard,'D　99 km/h');
 }
});
