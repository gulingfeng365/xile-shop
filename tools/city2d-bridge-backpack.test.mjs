// Check opening the real inventory guard during a selected walking bridge.
// The test uses authored bridge geometry and synthetic scene state. No browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {advanceFootbridge,footbridgeEntryReady,footbridgeRoute} from '../site/city2d-footbridge-nav.js';
import {bridgePoint} from '../site/city2d-boulevard.js';
import {footGait,pocketModalOpen} from '../site/city2d-journey-guide.js';

const source=globalThis.__xileBridgeInventorySource??readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
function block(start,end){
 const i=source.indexOf(start),j=source.indexOf(end,i+start.length);
 assert.ok(i>=0&&j>i,start);
 return source.slice(i,j);
}
const paused=block('const paused=','const locNames=');
const approach=block('function updateBridgeApproach(','function guideWalkingDestination(');
const foot=block('function footRoutePaused(){','const transitGuide=');
const step=block('function walkBridge(dt){','function marketHere(){');
assert.match(source,/function update\(dt\)\{\s*if\(footRoutePaused\(\).*return/);

function fixture(){
 const tile={x:1500,y:2000,key:'fixture',avenue:{bridge:true,tram:true},stops:{}};
 const entry=bridgePoint(tile,0),exit=bridgePoint(tile,1);
 tile.stops['skyN-fixture']=[entry.x,entry.y];tile.stops['skyS-fixture']=[exit.x,exit.y];
 const target={name:'南侧目的地',x:exit.x+25,y:exit.y};
 const route=footbridgeRoute(tile,entry,target,{walkable:()=>true,connection:()=>30});
 assert.ok(route);
 const ctx=new Function('tile','route','target','bridgePoint','footbridgeEntryReady','advanceFootbridge','footGait','pocketModalOpen',[
  "const world63OwnerPlay=true,mapEntryPainted=true,society=null,world={at:()=>tile},nodes=new Map();",
  "const $=id=>{if(!nodes.has(id))nodes.set(id,{open:false,hidden:true});return nodes.get(id);};",
  "const growth=$('growth'),modal=$('placeNote'),worksDialog=$('works'),talk=$('npcTalk'),document={hidden:false};",
  "const arrived=[];let clearCalls=0;",
  "let blocked=false,cab=null,car=false,cycleRide=null,passage=null,silverRide=null,coastRide=null,roadTrip=null;",
  "const indoor=()=>false,manualLakeFooting=()=>null,inDetention=()=>false,canPlanAtFeet=()=>!(car||cab||cycleRide||passage);",
  "const roadBodies=[],walkable=()=>true,pedestrianVehicleBlocked=()=>blocked,tell=()=>{},refresh=()=>{},stop=()=>{},clearInput=()=>{clearCalls++},transitGuide={cancel(){}};",
  "let x=route.entry.x+.2,y=route.entry.y,phase=0,running=false,stride={walk:155},down=new Set(),frameSprintSeconds=0,",
  "wasMoving=false,exerting=false,footPaceThisFrame=0,sprintedThisFrame=false,canvas={dataset:{}};",
  "let waypoint={transit:true,mode:'步行'},bridgeApproach={route,destination:target,marker:waypoint},bridgeRide=null;",
  "const setWaypoint=next=>{waypoint=next};",
  "const guideWalkingDestination=(name,u,v,options)=>arrived.push({name,u,v,at:[x,y],allowBridge:options.allowBridge});",
  paused,approach,foot,step,
  "return {open(id){$(id).open=true},close(id){$(id).open=false},hide(){document.hidden=true},",
  "set blocked(value){blocked=value;},atEntry(){x=route.entry.x;y=route.entry.y},clearApproach(){bridgeApproach=null},",
  "up(manual=false){updateBridgeApproach(manual)},step(){if(!footRoutePaused()&&bridgeRide)walkBridge(.04)},",
  "manualBridge(){bridgeRide={tile,dir:1,f:0};bridgeApproach=null},removeRoute(){waypoint=null},",
  "current:()=>bridgeRide?.f, position:()=>[x,y],pending:()=>!!bridgeApproach,clearCount:()=>clearCalls,",
  "paused:footRoutePaused,arrived};"
 ].join('\n'))(tile,route,target,bridgePoint,footbridgeEntryReady,advanceFootbridge,footGait,pocketModalOpen);
 return {ctx,entry,exit,target};
}

test('backpack keeps a selected approach only after real stair-foot arrival and clearance',()=>{
 const {ctx,entry}=fixture();
 ctx.open('inventory');ctx.up();
 assert.equal(ctx.current(),undefined);assert.equal(ctx.pending(),true);
 ctx.atEntry();ctx.blocked=true;ctx.up();
 assert.equal(ctx.current(),undefined);
 ctx.blocked=false;ctx.up();
 assert.equal(ctx.current(),0);assert.deepEqual(ctx.position(),[entry.x,entry.y]);
 assert.equal(ctx.pending(),false);assert.equal(ctx.clearCount(),1);
});
test('opening a backpack mid-bridge leaves physical walking and the same final destination intact',()=>{
 const {ctx,exit,target}=fixture();ctx.atEntry();ctx.up();
 for(let i=0;i<25;i++)ctx.step();
 const f=ctx.current(),at=ctx.position();
 ctx.open('inventory');ctx.step();
 assert.ok(ctx.current()>f);assert.notDeepEqual(ctx.position(),at);
 assert.deepEqual(ctx.arrived,[]);
 for(let i=0;i<1600&&ctx.current()!==undefined;i++)ctx.step();
 assert.deepEqual(ctx.position(),[exit.x,exit.y]);
 assert.deepEqual(ctx.arrived,[{name:target.name,u:target.x,v:target.y,at:[exit.x,exit.y],allowBridge:false}]);
});
test('a phone, another sheet, a manual crossing or a missing route is not granted automatic movement',()=>{
 for(const sheet of ['photo','streetPhoneDialog','npcTalk']){
  const {ctx}=fixture();ctx.atEntry();ctx.open('inventory');ctx.open(sheet);ctx.up();
  assert.equal(ctx.current(),undefined);
 }
 const manual=fixture().ctx;manual.manualBridge();manual.open('inventory');manual.step();
 assert.equal(manual.current(),0);assert.equal(manual.paused(),true);
 const noRoute=fixture().ctx;noRoute.clearApproach();noRoute.atEntry();noRoute.open('inventory');noRoute.up();
 assert.equal(noRoute.current(),undefined);
 const stopped=fixture().ctx;stopped.atEntry();stopped.open('inventory');stopped.up(true);
 assert.equal(stopped.current(),undefined);assert.equal(stopped.pending(),false);
 const covered=fixture().ctx;covered.atEntry();covered.up();covered.open('inventory');covered.open('photo');covered.step();
 assert.equal(covered.current(),0);
 const changed=fixture().ctx;changed.atEntry();changed.up();changed.removeRoute();changed.open('inventory');changed.step();
 assert.equal(changed.current(),0);
});
