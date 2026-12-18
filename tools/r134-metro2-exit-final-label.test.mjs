import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const source=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const city=source('site/city2d.js');
const slice=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
async function realStation(){
 process.env.CITY_NATIONAL='1';
 const [{capitals},{region,simulate,width,originY},{expand}]=await Promise.all([
  import('../site/city2d-cities.js'),import('../site/city2d-region.js'),import('../site/city2d-roam.js')
 ]);
 const s=capitals[0],expanded=region(simulate(0));expand(expanded,0,()=>{});
 return expanded.at(s.i*width,originY(s.j))
}
const actualRefresh=slice(city,'function refresh(){','function stop(){');
const actualTarget=slice(city,'function target(){','const back=');
const actualCompletion=slice(city,'function updateAutoTrip(){',"const tripApproval=document.createElement('dialog');");

test('real City Hall metro exit leaves the walk to the actual City Hall building pending',async()=>{
 const elements=new Map(),tile=await realStation(),stops=tile.stops;
 const world={at:()=>tile,venues:new Map()};
 const metroKey='metro-'+tile.key,doorKey='district-0-0',exit=stops[metroKey],door=stops[doorKey];
 assert.deepEqual(exit.slice(0,3),[7894120,8350068,'喜乐市政厅地铁站']);
 assert.deepEqual(door.slice(0,3),[7893670,8350040,'喜乐城市政厅']);
 const final={name:door[2],x:door[0],y:door[1]};
 assert.ok(Math.hypot(exit[0]-final.x,exit[1]-final.y)>16);
 const state={notices:[],cancels:0};
 const p={world,final,state,elements,stops,exit,metroKey,doorKey};
 const js=`
  let x=exit[0],y=exit[1],path=[],nav='',waypoint=null,autoTrip={metro:true,state:'metro-exit',destination:final};
  const world63OwnerPlay=true,car=false,job=null,floor=1,buttons=new Map();
  const canvas={dataset:{}},document={hidden:false},journeyHud={hidden:true},journeyStatus={textContent:''};
  const locNames={[metroKey]:exit[2],[doorKey]:final.name},guideLines={};
  const \$=id=>{if(!elements.has(id))elements.set(id,{textContent:'',dataset:{}});return elements.get(id)};
  const indoor=()=>false,inStore=()=>false,local=()=>stops,pois=()=>stops,here=()=>'street';
  const near=()=>Object.keys(stops).find(k=>Math.hypot(stops[k][0]-x,stops[k][1]-y)<29);
  const hasWalkingGuide=()=>false,walkingRouteHint=()=>'',column=()=>0,row=()=>0;
  const streetInspectionAction=()=>{},outdoorFarmNearby=()=>false,freightPickupCounter=()=>null;
  const walkingSheetOpen=()=>false,pedestrianVehicleBlocked=()=>false,roadBodies=[];
  const tell=text=>state.notices.push(text),transitGuide={cancel:()=>state.cancels++};
  ${actualTarget}
  ${actualRefresh}
  ${actualCompletion}
  return {refresh,updateAutoTrip,state:()=>autoTrip,canvas,
   stageLast:()=>{autoTrip.state='last'},
   reachBuilding:()=>{x=final.x;y=final.y}
  };
 `;
 const ui=new Function(...Object.keys(p),js)(...Object.values(p));
 ui.refresh();
 assert.equal(elements.get('step').textContent,'喜乐市政厅地铁站');
 assert.equal(elements.get('routeMode').textContent,'继续前往目的地');
 assert.equal(ui.state().state,'metro-exit');
 assert.equal(state.cancels,0);assert.deepEqual(state.notices,[]);
 ui.stageLast();ui.updateAutoTrip();
 assert.equal(ui.state().state,'last');assert.equal(ui.canvas.dataset.autoTrip,'last');
 assert.deepEqual(state.notices,[]);
 ui.reachBuilding();ui.updateAutoTrip();
 assert.equal(ui.state(),null);assert.equal(ui.canvas.dataset.autoTrip,'arrived');
 assert.deepEqual(state.notices,['已到目的地：喜乐城市政厅']);
});
