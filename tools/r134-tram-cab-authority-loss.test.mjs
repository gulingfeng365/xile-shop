import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const read=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8');
const city=read('city2d.js'),cabModule=read('city2d-cab.js'),soc=read('city2d-society.js');
const grab=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
const driver=grab(cabModule,'export function tramCab(initial,post,leave){','export function peerTram').replace('export ','');
const wiring=grab(city,'  cab=tramCab(q,command=>society.tramPost(command),','  [x,y]=cab.position()');
const relay=city.split('\n').find(x=>x.trim().startsWith('observe:')&&x.includes('cab?.observe'));
assert.ok(relay);
const rejected=grab(soc,"   if(res.status===401){sessionRejected=true;","   const result=await res.json()");
const noRole=grab(soc,"   if((world63ReadOnly||world63OwnerPlay)&&['world-not-ready','new-player']","   if(command&&!heartbeat){pending=null;offer=null}");

function mock(){
 const wrap=new Function((function(){/*
  const nodes=new Map();
  const $=k=>{if(!nodes.has(k))nodes.set(k,{hidden:false,dataset:{},setAttribute(){}});return nodes.get(k)};
  const avenue={express:Array.from({length:8},(_,i)=>({i:9400+i*9,name:'杏林 T1 点 '+i})),j:11596};
  const avenues=[avenue],railways=[{color:'#aaa'}],railY=d=>360+50*d,originY=j=>j*720-160;
  let cab, opens=0, commands=[],x=7899922,y=8349061;
  const document={body:{classList:{remove(){this.removed=true}}}};
  const clearInput=()=>{},destinations=()=>{},refresh=()=>{};
  const world={at:()=>({key:241552488})},street={'stop241552488':[7899800,8349061]};
  const q={city:0,number:51,leg:1,riders:0},society={tramPost:a=>commands.push(a),open:()=>opens++};
  DRIVER
  WIRING
  const cabAccess={RELAY};
  function update(res,result) {
   let sessionRejected,ownerEquipSeen,ownerEquipmentLastRead,boardingIssue,admissionReceived,effortShown,haltedEffort,
    officialNutritionAllowed,data={me:{tram:q}},officialFarm,visualReturnScope,npcAgeOrigin,officialShelf;
   const world63ReadOnly=false,world63OwnerPlay=true;
   const clear={reset(){},clear(){},revoke(){},observe(){}};
   const ownerLease=clear,strideSync=clear,effortDisplay=clear,ambientRoadClock=clear,sceneClock=clear,journal=clear;
   const status={},notice={},dialog={open:false},render=()=>{},renderWorldCalendar=()=>{},showCommunications=()=>{},departureIssue=()=>null;
   const cab=cabAccess;
   REJECTED
   NO_ROLE
   // This fixture does not replace the unrelated normal sync pipeline.
  }
  return {update,observe:q=>cabAccess.observe(q),manual:()=>$('tramPause').onclick({}),
   view:()=>({driving:!!cab,hidden:$('tramPanel').hidden,xy:[x,y],opens,commands})};
 */}).toString().split('/*')[1].split('*/')[0]
 .replace('DRIVER',driver).replace('WIRING',wiring).replace('RELAY',relay)
 .replace('REJECTED',rejected).replace('NO_ROLE',noRole));
 return wrap()
}
test('formal tram cab ends quietly on authoritative identity loss, not an ambiguous server timeout',()=>{
 const expected={driving:false,hidden:true,xy:[7899800,8349061],opens:0,commands:[]};
 const denied=mock();
 denied.update({status:503},{error:'transient'});
 assert.equal(denied.view().driving,true);
 denied.update({status:401},{});
 assert.deepEqual(denied.view(),expected);
 for(const admission of ['new-player','world-not-ready']){
  const missing=mock();missing.update({status:200},{admission});assert.deepEqual(missing.view(),expected);
 }
 const legal=mock();legal.manual();assert.deepEqual(legal.view(),{...expected,opens:1});
 const recognized=mock();recognized.observe(null);assert.deepEqual(recognized.view(),{...expected,opens:1});
});
