import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {terminalGuideSign,terminalWayfinding} from '../site/city2d-terminal.js';
import {terminals,ordinaryRailGate} from '../site/city2d-hubs.js';
import {metro2Gate} from '../site/city2d-corridors.js';
import {blockCoords,coreX,coreY} from '../site/city2d-grid.js';
import {findFootPath} from '../site/city2d-journey-guide.js';
import * as memory from '../site/city2d-visual-return.js';
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const snippet=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i);assert.ok(i>=0&&j>i,a);return source.slice(i,j)};
const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const west=terminals.find(q=>q.name==='喜乐西站');
const tile=world.at(west.i*width,originY(west.j)),locationId='metro-'+tile.key;
const scope='c'.repeat(64);
function storage(){
 const map=new Map();
 return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
}
// Run the entrypoint's real indoor pose restore, pagehide and first-reveal hooks.
// UI effects are inert; walking uses current station geometry and pathfinding.
function page(local,session,patch={}){
 const env={...memory,world,width,originY,blockCoords,coreX,coreY,terminalWayfinding,metro2Gate,ordinaryRailGate,terminalGuideSign,findFootPath,blocker,
  localStorage:local,sessionStorage:session,patch,scope,locationId};
 return new Function(...Object.keys(env),`
 let x=0,y=0,floor=1,metro=null,room=null,path=[],nav='',location='street',visualScope=scope,
     visualChanged=false,lastSafeStreet=null,lastPaint='',mapEntryPainted=false,autoTrip=null,passage=null;
 const data={visualReturnScope:scope,me:{generation:1},...patch.data};
 const society={tradeSnapshot:()=>data,visualReturnScope:()=>scope,sessionRejected:()=>!!patch.rejected,live:()=>true};
 const stub=()=>{},never=()=>false,here=()=>location,inMetro=()=>!!metro,indoor=inMetro,pois=()=>room;
 const car=false,cab=false,coastRide=null,bridgeRide=false,cycleRide=false,waypoint=null,busWait=null,
  silverRide=null,trainRide=null,bridgeApproach=null,personalWalkActive=false,world63OwnerPlay=true,
  document={hidden:false,body:{removeAttribute:stub},addEventListener:stub},canvas={parentElement:{removeAttribute:stub}},
  $=()=>null,paused=never,watching=false,refresh=stub,destinations=stub,tell=stub,
  inCustody=()=>!!patch.custody,hasTerminalGuide=m=>m?.mode==='高铁',
  takePlatformWait=()=>null,savePlatformWait=stub,rememberStreetView=stub,canPlanAtFeet=never;
 const subway=tile=>{
  metro=tile.terminal;location='metro-'+tile.key;x=420;y=470;
  room={service:[metro2Gate.x,metro2Gate.y],ordinaryRail:[ordinaryRailGate.x,ordinaryRailGate.y],exit:[420,499]};
 };
 const walkable=(a,b,i=+indoor())=>!blocker(i?here()+':1':'street',a,b,world,true);
 const visualReturn=visualReturnMemory({storage:()=>localStorage,walkable:(a,b)=>walkable(a,b,0)});
 visualReturn.observe(scope);
 const handlers={},addEventListener=(k,f)=>handlers[k]=f;
 ${snippet('function route(tx,ty','const buttons=new Map()')}
 ${snippet('function applySavedPose(saved)','function resumeStreetView()')}
 ${snippet('function currentPose()','function rememberStreetView(')}
 ${snippet('function hallWalkAllowed(','const mainFrames=')}
 ${snippet('function revealStreetView()','function frame(t)')}
 const pose=visualReturn.pose();
 if(pose)applySavedPose(pose);
 revealStreetView();
 return {
  start(id){subway(world.at(${west.i}*width,originY(${west.j})));x=terminalGuideSign.x;y=terminalGuideSign.y;plan(id);},
  stop(){nav='';path=[]},
  snapshot:()=>({location,x,y,nav,path}),
  advance(){[x,y]=path.shift()},
  save(){visualReturn.rememberPose(currentPose(),true);handlers.pagehide()}
 };
 `)(...Object.values(env));
}
for(const id of ['service','ordinaryRail','exit'])test('西站站内步行中两次刷新重算 '+id,()=>{
 const l=storage(),s=storage();
 let p=page(l,s);
 p.start(id);
 const endpoint=p.snapshot().path.at(-1);
 for(let i=0;i<2;i++){
  p.advance();p.save();
  const {x,y}=p.snapshot();
  p=page(l,s);
  const got=p.snapshot();
  assert.equal(got.location,locationId);
  assert.deepEqual([got.x,got.y],[x,y]);
  assert.equal(got.nav,id);
  assert.deepEqual(got.path.at(-1),endpoint);
 }
 p.stop();p.save();
 assert.equal(page(l,s).snapshot().nav,'');
});
for(const id of ['service','ordinaryRail'])test('西站检票口停下后只恢复原坐标 '+id,()=>{
 const l=storage(),s=storage(),p=page(l,s);
 p.start(id);
 while(p.snapshot().path.length)p.advance();
 p.save();
 const {x,y}=p.snapshot(),gate=id==='service'?metro2Gate:ordinaryRailGate;
 assert.ok(Math.hypot(x-gate.x,y-gate.y)<gate.radius);
 assert.deepEqual(page(l,s).snapshot(),{x,y,location:locationId,nav:'',path:[]});
});
test('revocation, custody, active journey or missing life cannot restart indoor navigation',()=>{
 for(const patch of [{rejected:true},{custody:true},...[
   {railJourney:{}},{metro2Journey:{}},{incident:{}},{generation:2},{generation:undefined}
  ].map(fields=>({data:{me:{generation:1,...fields}}}))]){
  const l=storage(),s=storage(),p=page(l,s);
  p.start('service');p.advance();p.save();
  assert.equal(page(l,s,patch).snapshot().nav,'');
  assert.equal(page(l,s).snapshot().nav,'','consumed even on rejection');
 }
});
test('hall intent requires exact original snapshot, scope and allowed ID, never a path or ticket',()=>{
 const tab=storage(),session=()=>tab,data={visualReturnScope:scope,me:{generation:1}};
 const pose={x:400,y:350,scene:'indoor',locationId,floor:1,at:567};
 const save=id=>memory.saveHallWalk(session,scope,pose,data,id);
 for(const fields of [{x:401},{y:340},{at:568},{locationId:'metro-0'},{floor:2},{scene:'auto'}]){
  save('service');
  assert.equal(memory.takeHallWalk(session,scope,{...pose,...fields},data),null);
 }
 const other='f'.repeat(64);
 save('ordinaryRail');
 assert.equal(memory.takeHallWalk(session,other,pose,{...data,visualReturnScope:other}),null);
 for(const id of ['railJourney','board','cab','__proto__',null,{}]){
  save(id);assert.equal(memory.takeHallWalk(session,scope,pose,data),null);
 }
 save('service');save(null);
 assert.equal(memory.takeHallWalk(session,scope,pose,data),null);
 save('exit');assert.equal(memory.takeHallWalk(session,scope,pose,data),'exit');
 assert.equal(memory.takeHallWalk(session,scope,pose,data),null);
});
