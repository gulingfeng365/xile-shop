// Authenticated snapshots are fixtures, not accounts or stored fleet data.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';

const src=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
function part(a,b){
 const i=src.indexOf(a),j=src.indexOf(b,i+a.length);
 assert.ok(i>=0&&j>i);
 return src.slice(i,j);
}
const helper=part('function registeredDriveConditionText(){','function update(dt){');
const road=part("   const label=(reverse?'R':trip.cruise?'巡航':'D')", '   const message=roadLabel(trip);');
const local=part("    const label=(reverse?'R':'D')+'　'",'    canvas.dataset.heading=bodyYaw.toFixed(3);');
const ownership=(condition)=>({now:200,me:{caravan:{city:0,model:0,plate:'杏·00041',purchased:120,insuredUntil:500,condition}}});
const current=ownership(87),key=activeDepotTitle(current,()=>true).key;
const simulate=new Function('activeDepotTitle','key',`
 const world63OwnerPlay=true,reverse=false,speed=99,trip={cruise:false};
 let snapshot=current(),drivingRegistered=key,allowed=true,map;
 const canvas={dataset:{speed:'99'}},hud={textContent:''},$=id=>hud;
 const society={tradeSnapshot:()=>snapshot,canDrive:()=>allowed};
 const drivingDashboard={speed(v){map=v}};
 function current(){return {now:200,me:{caravan:{city:0,model:0,plate:'杏·00041',purchased:120,insuredUntil:500,condition:87}}}}
 `+helper+`
 return (mode,opts={})=>{
  if('snapshot' in opts)snapshot=opts.snapshot;
  if('drivingRegistered' in opts)drivingRegistered=opts.drivingRegistered;
  if('allowed' in opts)allowed=opts.allowed;
  trip.cruise=mode==='cruise';
  if(mode==='local'){`+local+`}else{`+road+`}
  return {hud:hud.textContent,map};
 };
`);
const roadIn=(n)=>({hud:'D 99 km/h · 车况 '+n+'%',map:'D · 99 km/h'});
const streetIn=(n)=>({hud:'D　99 km/h · 车况 '+n+'%',map:'D · 99 km/h'});
test('same registered vehicle retains its one below-map condition across street -> highway -> street',()=>{
 const frame=simulate(activeDepotTitle,key);
 assert.deepEqual(frame('local'),streetIn(87));
 assert.deepEqual(frame('highway'),roadIn(87));
 assert.deepEqual(frame('cruise'),{hud:'巡航 99 km/h · 车况 87%',map:'巡航 · 99 km/h'});
 assert.deepEqual(frame('local'),streetIn(87));
 assert.deepEqual(frame('highway',{snapshot:ownership(0)}),roadIn(0));
 assert.deepEqual(frame('local',{snapshot:ownership(100)}),streetIn(100));
});
test('expiry, different title, denied permission and malformed condition do not leak from either mode',()=>{
 const other=ownership(69);other.me.caravan.plate='杏·00042';
 const expired=ownership(55);expired.now=expired.me.caravan.insuredUntil;
 for(const snapshot of [other,expired,null,ownership('87'),ownership(87.5),ownership(-1),ownership(101)]){
  const frame=simulate(activeDepotTitle,key);
  assert.deepEqual(frame('highway',{snapshot}),{hud:'D 99 km/h',map:'D · 99 km/h'});
  assert.deepEqual(frame('local'),{hud:'D　99 km/h',map:'D · 99 km/h'});
 }
 const frame=simulate(activeDepotTitle,key);
 assert.equal(frame('highway',{allowed:false}).hud,'D 99 km/h');
 assert.equal(frame('local',{allowed:true,drivingRegistered:null}).hud,'D　99 km/h');
});
