import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {metro2Link,metro2Name,metro2Run,metro2Stops} from '../site/city2d-corridors.js';

// Exercise the actual journey entry and first-frame renderer without a
// browser, a real account, a production service or a trip-completion tick.
const source=readFileSync(new URL('../site/city2d-transit.js',import.meta.url),'utf8');
const sourceBetween=(start,end)=>{
 const a=source.indexOf(start),b=source.indexOf(end,a+start.length);
 assert.ok(a>=0&&b>a,'the production journey anchors changed');
 return source.slice(a,b);
};
const rideSource=sourceBetween(' function ride({through=false,resumed=false}={}){',' function carsPage(){');
const resumeSource=sourceBetween(' function enterMetro2(auth,resumed){',' open.boardMetro2=async station=>{');

function fixture({available=true}={}){
 const run=new Function('metro2Link','metro2Name','metro2Run',`
  const open={},verifiedMetro2=new WeakMap(),verifiedRail=new WeakMap();
  let trip=null,boarding=null,flightHud=null,screenFrame,lastLeg,bearing=0,remoteCalls=0;
  const pendingFlight=false,ordinaryPending=false,enforcePlatforms=true,national=true;
  const lines=[{mode:'地铁',name:metro2Name,color:'#ba5341'}],transitSize={地铁:1};
  const heading={textContent:''},panel={notes:[]},hud={hidden:true};
  const classes=()=>{const set=new Set();return {add:k=>set.add(k),contains:k=>set.has(k)}};
  const dialog={open:true,modal:true,classList:classes(),closeCalls:0,
   close(){this.open=false;this.modal=false;this.closeCalls++},
   show(){this.open=true;this.modal=false}};
  const dock={classList:classes(),append(node){this.child=node}};
  const clockReady=()=>true,departureReady=()=>${available},clock=()=>0;
  const reset=title=>{heading.textContent=title};
  const note=title=>panel.notes.push(title);
  let progress;
  const add=(_p,tag)=>{if(tag==='progress')return progress={max:0,value:0};return {}};
  const btn=(_p,title,click)=>({textContent:title,click});
  const finderBack=()=>{};
  const passenger=leg=>{lastLeg=leg;return ()=>{}};
  const draw=(_mode,_color,_argument,raf)=>{screenFrame=raf};
  const metro2=()=>{remoteCalls++;throw new Error('first-frame fixture must never call metro service')};
  ${rideSource}
  ${resumeSource}
  return {resume:open.resumeMetro2,tick:t=>screenFrame(t),
   state:()=>({title:heading.textContent,notes:panel.notes,progress:progress?.value??null,
    nonModal:dialog.open&&!dialog.modal&&dialog.classList.contains('aboard')&&dock.child===dialog,
    closeCalls:dialog.closeCalls,legacyRailHud:!hud.hidden,remoteCalls,
    ends:lastLeg&&[lastLeg.from,lastLeg.to]})};
 `);
 return run(metro2Link,metro2Name,metro2Run);
}
const generation=7,depart=250000;
const receipt=(from=metro2Stops[0],to=metro2Stops[1])=>({id:'local-metro-fixture',generation,from,to,depart,until:depart+metro2Run});
test('each real Metro 2 direction opens a non-modal card on the first running frame',()=>{
 for(const [from,to] of [metro2Stops,[...metro2Stops].reverse()]){
  const subway=fixture();
  assert.equal(subway.resume(receipt(from,to),generation),true);
  subway.tick(depart/50+1);
  assert.deepEqual(subway.state(),{
   title:'地铁 · '+metro2Name,notes:[from+' → '+to+'　还剩 1 站'],progress:1,
   nonModal:true,closeCalls:1,legacyRailHud:false,remoteCalls:0,ends:[from,to]});
 }
});
test('stale generation, wrong route, and unavailable clocks never replace the modal with a card',()=>{
 for(const [auth,current,available] of [
  [receipt(),generation+1,true],
  [receipt(metro2Stops[0],metro2Stops[0]),generation,true],
  [receipt('喜乐西站','松泽湖站'),generation,true],
  [{...receipt(),until:depart+metro2Run+1},generation,true],
  [receipt(),generation,false],
 ]){
  const subway=fixture({available});
  assert.equal(subway.resume(auth,current),false);
  assert.deepEqual(subway.state(),{title:'',notes:[],progress:null,nonModal:false,
   closeCalls:0,legacyRailHud:false,remoteCalls:0,ends:undefined});
 }
});
