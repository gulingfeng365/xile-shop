import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
process.env.CITY_NATIONAL='1';
const {railways}=await import('../site/city2d-corridors.js');
const {itinerary,stops,officialFirstGatedRun,tramPlatformAnchor,keepTramPassengerView}=await import('../site/city2d-transit.js');
const {region,simulate,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const read=name=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
const source=read('city2d-transit.js');
const main=read('city2d.js');
const world=expand(region(simulate(0)),0,()=>{});
const line=railways.find(o=>o.name==='杏林 T1');
const A='杏林广场',B='杏林书院',C='梧桐园';
const [first,through]=officialFirstGatedRun(itinerary(A,C,[line]));
assert.deepEqual([first.from,first.to,through.from,through.to],[A,B,B,C]);
for(const [name,key] of [[A,241552485],[B,241552488],[C,241552491]]){
 const s=stops.get(name),tile=world.at(s.i*840+420,originY(s.j)+240);
 assert.equal(tile.key,key);assert.ok(tramPlatformAnchor(s,tile));
}
function buildPreview(resetSource,buttonSource,formal=true){
 const make=Function('keepTramPassengerView','formalVehicles',
  `let bearing=0,button,trip=[],screen={hidden:false};
  const panel={replaceChildren(){button=null;}},heading={},modes={},dialog={querySelector:()=>({})};
  const btn=(_node,text,onclick)=>button={textContent:text,onclick,dataset:{},focus(options){this.focused=options;}};
  `+resetSource+`
  return (leg,previousLeg,through,previousViewFocused,c=0)=>{
   const line=leg.line,keepPassengerView=keepTramPassengerView(previousLeg,leg,formalVehicles,through);
   const restoreViewFocus=keepPassengerView&&previousViewFocused;
   reset(line.mode+' · '+line.name,{keepBearing:keepPassengerView});`+buttonSource+`
   for(let i=0;i<c;i++)button.onclick();return {label:button.textContent,bearing,focused:button.focused}
  }`);
 return make(keepTramPassengerView,formal);
}
test('same real T1 route keeps selected angle through the intermediate stop, not across new routes',()=>{
 const reset=source.match(/^ function reset\([\s\S]*?^ }/m)[0];
 const buttons=source.match(/   const label=\(\)=> '车辆视角[\s\S]*?^  }/m)[0].slice(0,-3);
 const model=buildPreview(reset,buttons),before=buildPreview(reset.replace('if(!keepBearing)bearing=0;','bearing=0;'),buttons);
 for(const r of [model,before])assert.equal(r(first,null,false,false,5).label,'车辆视角 6/16');
 assert.equal(before(through,first,true,true).label,'车辆视角 1/16');
 assert.deepEqual(model(through,first,true,true),{label:'车辆视角 6/16',bearing:5,focused:{preventScroll:true}});
 assert.equal(model(through,first,false,true).label,'车辆视角 1/16');
 assert.equal(keepTramPassengerView(first,{...through,to:A},true,true),false);
 assert.equal(keepTramPassengerView(first,{...through,line:{...line}},true,true),false);
 assert.equal(keepTramPassengerView(first,through,true,false),false);
 assert.equal(keepTramPassengerView(first,through,false,true),false);
 assert.ok(source.includes('ride({through:true,previousLeg:leg,previousViewFocused})'));
});
test('street walking view turns without replacing existing navigation state',()=>{
 const token={mode:'步行',target:'下一处门口'},path=[[10,10],[20,20]];
 const snippet=main.match(/^const canOrbit=[\s\S]*?^}\n\$\('turnLeft'\)/m)[0].split("\n$('turnLeft')")[0];
 const run=Function('waypoint','path',`let yaw=0;const indoor=()=>false,exterior=()=>false;
  const mapEntryPainted=true,perspective=null,worldViewport={classList:{contains:()=>false}},document={querySelector:()=>null};
  const wrap=x=>((x%16)+16)%16,compass=()=>{},$=()=>({});`+snippet+
  `turn(1);return [yaw,waypoint,path];`);
 const [yaw,samePathTarget,samePath]=run(token,path);
 assert.equal(yaw,1);assert.equal(samePathTarget,token);assert.equal(samePath,path);
});
