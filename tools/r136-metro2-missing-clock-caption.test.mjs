import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {metro2Name,metro2SampleAtMotion} from '../site/city2d-corridors.js';
const s=readFileSync(new URL('../site/city2d-transit.js',import.meta.url),'utf8');
const sub=(a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
const draw=sub(' function draw(mode,color,style,update,model,controls,noMotion){',' function reset(title)');
const caption=sub('  const routeCaption=','  const progress=add(');
const fresh=sub("   if(metroRide){\n    heading.textContent=t<start?",'   if(wait)heading.');
const install=new Function('state',`
 const {metroRide}=state,leg={from:metroRide.from,to:metroRide.to},line={mode:'地铁',name:state.name},railRide=false,trip=[leg];
 const heading={textContent:'地铁 · '+line.name},note=textContent=>({textContent});
 const start=metroRide.depart/50,railRecord=()=>state.live;
 const screen={},hud={hidden:true},dialog={open:true},flightHud=null,bearing=0,vehicleScene=()=>{},transitSize={};
 let frame;const cancelAnimationFrame=()=>{},requestAnimationFrame=f=>{state.tick=f;return 1};
 const clock=()=>state.clock,clockReady=()=>Number.isFinite(clock());
 `+caption+draw+`
 draw(line.mode,null,null,t=>{
   `+fresh+`
   state.positionUpdates.push(t);
 },null,null,showMetroClockGap);
 return {heading,routeLabel}
 `);
test('real two-station Metro 2 keeps actual next direction but does not keep a stale door/stop signal when its clock drops',()=>{
 for(const clock of [1000,10000]){
  const sample=metro2SampleAtMotion(clock),metroRide={...sample,generation:6};
  const me={generation:6,metro2Journey:metroRide};
  const state={name:metro2Name,metroRide,live:me,clock,positionUpdates:[]};
  const ui=install(state),step=()=>state.tick(0);
  step();assert.match(ui.heading.textContent,/车门即将关闭/);
  assert.equal(ui.routeLabel.textContent,sample.from+' → '+sample.to+'　还剩 1 站');
  state.clock=null;step();
  assert.equal(ui.routeLabel.textContent,sample.from+' → '+sample.to+'　运行位置待同步');
  assert.doesNotMatch(ui.heading.textContent,/关闭|到站/);
  assert.deepEqual(state.positionUpdates,[clock],'no track advance on missing time');
  state.clock=sample.depart/50+350;step();
  assert.match(ui.routeLabel.textContent,/还剩 1 站/);
  assert.equal(state.positionUpdates.length,2);
  for(const invalid of [{...me,generation:7},{...me,metro2Journey:{...metroRide,id:'older'}},
   {...me,metro2History:{id:metroRide.id,to:metroRide.to}}]){
   state.clock=null;state.live=invalid;step();
   assert.doesNotMatch(ui.routeLabel.textContent,/位置待同步/);
  }
  assert.deepEqual(state.positionUpdates,[clock,sample.depart/50+350]);
 }
});
