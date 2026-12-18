// node --experimental-vm-modules --test tools/r136-metro2-exit-plaque-touch.test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
process.env.CITY_NATIONAL='1';
const read=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8'),mods=new Map();
function module(n){if(!mods.has(n))mods.set(n,new vm.SourceTextModule(read(n),{identifier:n}));return mods.get(n)}
async function load(n){const m=module(n);if(m.status==='unlinked')await m.link(p=>module(p.replace(/^\.\//,'').split('?')[0]));
 if(m.status==='linked')await m.evaluate();return m.namespace}
const {subwayScene,subwayExitPlaque}=await load('city2d-boulevard.js');
const {metro2Stops,metro2Gate,installSilverMetro2Entrance}=await load('city2d-corridors.js');
const {inside,blocker}=await load('city2d-geometry.js');
const {region,simulate,width,originY}=await load('city2d-region.js');
const {placeBlock,coreX,coreY}=await load('city2d-grid.js');
const {expand}=await load('city2d-roam.js');
const {findFootPath}=await load('city2d-journey-guide.js');
const {terminalGuideSign}=await load('city2d-terminal.js');
const source=read('city2d.js');
const part=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert.ok(i>=0&&j>i);return s.slice(i,j)};
function hallClicks(tile,official){
 const make=new Function('env',`
  const {inside,subwayExitPlaque,metro2Stops,metro2Gate,terminalGuideSign,official}=env;
  const world63OwnerPlay=official, canvas={getBoundingClientRect:()=>({left:0,top:0})};
  const stop=()=>{},clearInput=()=>{},destinations=()=>{},refresh=()=>{},tell=()=>{},hasOrdinaryRail=()=>false;
  const store={exit:[420,490,'出口','走出超市',[341,495,158,60]]};
  const locNames={},guideLines={};let room,metro,locationId,floor,x,y;
  const cabin=false,cab=false,car=false,passage=null,pointers=new Set(),blockTap=-1,cam={point:(x,y)=>[x,y],sx:0,sy:0,scale:1};
  const pickingDestination=false,flatTrainCabin=()=>false,paused=()=>false,angle=()=>0,faces=[],crowd=[],hitFace=()=>null,
   armory={aiming:()=>false},path=[],near=()=>null,indoor=()=>true,inMetro=()=>true,pois=()=>room,inStore=()=>false;
  let hit;const plan=(key,x,y)=>{hit={key,x,y}};
  const interact=()=>{throw Error('fixture was not at the physical exit anchor')};
 `+part(source,'function subway(tile){','function walkBridge(')+part(source,'canvas.onclick=e=>{',"addEventListener('keydown'")+
 ` return {subway,room:()=>room,location:()=>locationId,pose:()=>[x,y],tap:(x,y)=>{hit=null;canvas.onclick({clientX:x,clientY:y});return hit}}
 `);
 const context=make({inside,subwayExitPlaque,metro2Stops,metro2Gate,terminalGuideSign,official});
 context.subway(tile);return context;
}
test('touches on either visible edge of the actual Metro 2 A sign use the original physical exit',()=>{
 const world=region(simulate(0));expand(world,0,()=>{});
 const e=installSilverMetro2Entrance(world,{name:metro2Stops[0]},(x,y)=>!blocker('street',x,y,world,true));
 assert.ok(e);
 const [i,j]=placeBlock(0,60,4);
 const platforms=[world.at(coreX,coreY),world.at(i*width,originY(j))];
 for(const [n,tile] of platforms.entries()){
  assert.equal(tile.subway.name,metro2Stops[n]);
  const plaques=[],marks=[];
  const canvas=new Proxy({orbit:0,roundRect(x,y,w,h){plaques.push([x,y,w,h])},fillText(t,x,y){marks.push([t,x,y])}},
   {get(o,k){return k in o?o[k]:()=>{}}});
  subwayScene(canvas,tile.subway,100,null);
  assert.ok(plaques.some(q=>q.join(',')==='330,500,180,52'));
  assert.ok(marks.some(([x])=>x==='出口  A　↑'));
  const hall=hallClicks(tile,true),legacy=hallClicks(tile,false);
  assert.deepEqual(hall.room().exit.slice(0,2),[420,499]);
  const clear=(x,y)=>!blocker(hall.location()+':1',x,y,world,true);
  for(const u of [336,504]){
   assert.equal(clear(u,526),false,'painted sign edge is not ordinary walkable floor');
   assert.equal(legacy.tap(u,526).key,undefined);
   assert.equal(hall.tap(u,526).key,'exit');
  }
  assert.equal(hall.tap(420,526).key,'exit');
  assert.equal(hall.tap(518,526).key,undefined);
  assert.ok(findFootPath(hall.pose(),hall.room().exit.slice(0,2),{width:840,cell:5,maxNodes:300,passable:clear}).length);
  assert.equal(tile.stops['metro-'+tile.key][2],n===0?'银杏路地铁站':'喜乐市政厅地铁站');
 }
});
