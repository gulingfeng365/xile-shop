import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {fleetPlate} from '../../site/city2d-fleet.js';
const src=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const prev="    const condition=world63OwnerPlay&&drivingRegistered?society?.tradeSnapshot()?.me?.caravan?.condition:null;\n    const label=(reverse?'R':'D')+'　'+speed+' km/h'+(Number.isSafeInteger(condition)&&condition>=0&&condition<=100?' · 车况 '+condition+'%':'');\n    if($('speedometer').textContent!==label)$('speedometer').textContent=label;\n    drivingDashboard?.speed((reverse?'R':'D')+' · '+speed+' km/h');",next="    const registeredSnapshot=world63OwnerPlay&&drivingRegistered?society?.tradeSnapshot():null;\n    const title=registeredSnapshot?activeDepotTitle(registeredSnapshot,index=>society.canDrive(index)):null;\n    const condition=title?.key===drivingRegistered?registeredSnapshot?.me?.caravan?.condition:null;\n    const conditionText=Number.isSafeInteger(condition)&&condition>=0&&condition<=100?' · 车况 '+condition+'%':'';\n    const label=(reverse?'R':'D')+'　'+speed+' km/h'+conditionText;\n    if($('speedometer').textContent!==label)$('speedometer').textContent=label;\n    drivingDashboard?.speed((reverse?'R':'D')+' · '+speed+' km/h'+conditionText);";
assert.equal(src.split(next).length,2);
const available=value=>({now:15000,me:{caravan:{city:0,model:0,plate:fleetPlate(0,41),purchased:12000,insuredUntil:50000,condition:value}}});
const registered=activeDepotTitle(available(87),()=>true).key;
function display(fragment,snapshot,drivingRegistered=registered,permit=true,reverse=false){
 const evaluate=new Function('activeDepotTitle','snapshot','drivingRegistered','permit','reverse',`
  const world63OwnerPlay=true,society={tradeSnapshot:()=>snapshot,canDrive:()=>permit},speed=99;
  const desktop={textContent:''},$=()=>desktop;let compact;
  const drivingDashboard={speed:text=>compact=text};
  `+fragment+`return {desk:desktop.textContent,compact};`);
 return evaluate(activeDepotTitle,snapshot,drivingRegistered,permit,reverse)
}
test('the same numeric condition appears in the existing one-line desktop and compact readouts',()=>{
 assert.deepEqual(display(prev,available(87)),{desk:'D　99 km/h · 车况 87%',compact:'D · 99 km/h'});
 assert.deepEqual(display(next,available(87)),{desk:'D　99 km/h · 车况 87%',compact:'D · 99 km/h · 车况 87%'});
 assert.deepEqual(display(next,available(0),registered,true,true),{desk:'R　99 km/h · 车况 0%',compact:'R · 99 km/h · 车况 0%'});
});
test('missing, invalid, expired, other-title and no-driving-permission records never display a value',()=>{
 const other=available(72);other.me.caravan.plate=fleetPlate(0,42);
 const expired=available(64);expired.me.caravan.insuredUntil=14999;
 for(const [s,allowed] of [[other,true],[expired,true],[null,true],[available('64'),true],[available(101),true],[available(64),false]])
  assert.deepEqual(display(next,s,registered,allowed),{desk:'D　99 km/h',compact:'D · 99 km/h'});
 assert.deepEqual(display(next,available(65),null),{desk:'D　99 km/h',compact:'D · 99 km/h'});
});