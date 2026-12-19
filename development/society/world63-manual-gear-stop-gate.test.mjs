// Exercise the real gear command and the original parking-assist code in
// the actual R136 Silver Street parking approach. Session/title data is a
// private fixture; no browser, account, server, or vehicle modification.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {fleetPlate} from '../../site/city2d-fleet.js';
import {parkingBays} from '../../site/city2d-streets.js';
import {clearDriveHull} from '../../site/city2d-drive-ground.js';
import {models} from '../../site/city2d-vehicles.js';
import {vehicleLights} from '../../site/city2d-vehicle-lights.js';

const map=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const part=(a,b)=>{const i=map.indexOf(a),j=map.indexOf(b,i);assert.ok(i>=0&&j>i);return map.slice(i,j);};
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const fixture={x:7892122,y:8346716,heading:0},tile=world.at(fixture.x,fixture.y);
assert.equal(tile.key,241469163);
assert.equal(clearDriveHull(world,models.sedan,fixture.x,fixture.y,fixture.heading),true);
const title=activeDepotTitle({now:15000,me:{caravan:{city:0,model:0,plate:fleetPlate(0,41),purchased:12000,insuredUntil:50000}}},()=>true);
assert.equal(title?.model,0);

const fragment=part('function toggleReverse(){','function currentVehicleLights(');
const park=part('function parkAssist(){','function rollIntoBay(');
const desktop=map.match(/if\(e\.code==='KeyR'\)([^;]+);/)[1];
const compact=map.match(/\$\('reverse'\)\.onclick=([^;]+);/)[1];
assert.equal(desktop,compact+'()','keyboard and actual compact DOM button both reach the guarded handler');
assert.equal((park.match(/if\(reverse\)toggleReverse\(\)/g)||[]).length,2,'P keeps original internal gear command');

function replay({official=true,start=0,reversing=false,assist=false,trip=null,run='touch',legacy=false}={}){
 return new Function('env',`
  const {world,models,parkingBays,vehicleLights,title,fixture,official,start,reversing,assist,trip,run}=env;
  const world63OwnerPlay=official,car=true,width=840,cars=[[0,0,0,0,'sedan']],garage={selected:title.model};
  const {x,y,heading}=fixture;
  let throttle=start,reverse=reversing,parking=assist?{}:null,roadTrip=trip&&{...trip},rampReset=0;
  const output={reverse:{textContent:reverse?'前进挡':'倒挡',props:new Map([['aria-pressed',String(reverse)]]),setAttribute(k,v){this.props.set(k,v)}},parkAssist:{}};
  const $=id=>output[id],notes=[],tell=x=>notes.push(x),resetRamp=()=>{rampReset++};
  `+fragment+park+`
  $('reverse').onclick=${legacy?'toggleReverse':compact};
  if(run==='touch')$('reverse').onclick();
  else if(run==='R')${legacy?'toggleReverse()':desktop};
  else parkAssist();
  return {throttle,reverse,parking,roadTrip,rampReset,ui:$('reverse').textContent,aria:$('reverse').props.get('aria-pressed'),notes,
    light:vehicleLights(3,{driving:car,reverse}).reversing};
 `)({world,models,parkingBays,vehicleLights,title,fixture,official,start,reversing,assist,trip,run});
}
test('a moving phone or keyboard gear tap no longer drops throttle or switches either gear',()=>{
 const old=replay({start:75,legacy:true});
 assert.equal(old.throttle,0);assert.equal(old.reverse,true);assert.equal(old.light,true);
 for(const run of ['touch','R'])for(const reversing of [true,false]){
  const a=replay({start:75,reversing,run});
  assert.equal(a.throttle,75);assert.equal(a.rampReset,0);
  assert.equal(a.reverse,reversing);assert.equal(a.light,reversing);assert.equal(a.aria,String(reversing));
  assert.deepEqual(a.notes,['车辆停稳后才能切换挡位。']);
 }
 assert.equal(replay({trip:{speed:190,cruise:false}}).reverse,false,'vehicle motion clock is authoritative on an intercity road');
 assert.equal(replay({trip:{speed:0,cruise:true}}).reverse,false);
 assert.equal(replay({assist:true}).reverse,false);
});
test('standstill toggles both ways, and the real forward parking assist and legacy paths remain intact',()=>{
 assert.equal(replay({}).ui,'前进挡');
 assert.equal(replay({reversing:true}).ui,'倒挡');
 assert.equal(replay({official:false,start:75}).reverse,true);
 const intended=replay({reversing:true,start:75,run:'P'});
 assert.deepEqual([intended.parking?.x,intended.parking?.y,intended.reverse,intended.rampReset],[7892461,8346766,false,1]);
});
