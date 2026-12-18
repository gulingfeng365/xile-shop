import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {createCoastFerry,coastFerryStops,coastBerthVisible,coastArrival} from '../site/city2d-coast-ferry.js';
import {wrap} from '../site/city2d-orbit.js';
const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const sub=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return src.slice(i,j)};
const f=new Function('e','coastBerthVisible','coastArrival','wrap',`
 const {coastService,coastFerryStops}=e;
 const coastHud={},coastBoard={},coastCaption={},canvas={dataset:{}};
 const society={trafficTime:()=>e.motion,live:()=>e.live,sessionRejected:()=>false,tradeSnapshot:()=>({me:e.me})};
 const coastNow=()=>e.now,coastScope=()=>e.scope,paused=()=>false,indoor=()=>false,exterior=()=>false,inDetention=()=>false;
 const mapEntryPainted=true,perspective=null,trainRide=null,car=false,cycleRide=null,cab=null,passage=null,bridgeRide=null,silverRide=null,metro2Busy=false;
 const worldViewport={classList:{contains:()=>false}},document={hidden:false,querySelector:()=>null};
 const notice=[],tell=t=>notice.push(t),destinations=()=>{},refresh=()=>{},stop=()=>{},clearInput=()=>{},setWaypoint=()=>{},waypoint=null;
 const walkable=coastService.walkable,roadBodies=[],pedestrianVehicleBlocked=()=>false;
 const controls={},$=id=>controls[id]??=Object.create(null);
 const compass=()=>{};
 let coastRide=null,coastRendered=null,autoTrip=null,yaw=0,railYawOffset=0,x,y;
 `+sub('const canOrbit=','const pointers=')+
 sub('function boardCoast(','function updateAutomaticCoast')+
 sub('function coastCanBoard(','function indoorFinderReadOnly')+
 `return {foot:([a,b])=>[[x,y]=[a,b]],frame:v=>{coastRendered=v},updateCoastRide,boardCoast,
  coastBoard,coastCaption,controls,notice,read:()=>({yaw,x,y,coastRide,flag:canvas.dataset.coastFerry})}
 `);
test('real Xiaogang pilot: existing map view keeps the same voyage; landing hint respects actual door authority',()=>{
 const world=region(simulate(0));expand(world,0,()=>{});
 const service=createCoastFerry(world);assert.ok(service?.result.ok);
 const e={coastService:service,coastFerryStops,scope:'active',live:true,motion:0,now:500,me:{}};
 const app=f(e,coastBerthVisible,coastArrival,wrap);
 const a=service.result.portData[0],b=service.result.portData[1];
 const arrived=service.at(0);assert.equal(arrived.atPort,a.name);
 const painted={id:arrived.id,atPort:arrived.atPort,cycle:arrived.cycle,paintedAt:e.now};
 app.foot(a.terminal);app.updateCoastRide();
 assert.match(app.coastCaption.textContent,/先步行到栈桥尽头/);assert.equal(app.coastBoard.hidden,true);
 app.foot(a.foot);app.updateCoastRide();
 assert.match(app.coastCaption.textContent,/已到登船口，等待核对/);assert.equal(app.coastBoard.hidden,true);
 app.frame(painted);app.updateCoastRide();assert.equal(app.coastBoard.hidden,false);
 assert.match(app.coastCaption.textContent,/可点「上渡轮」/);
 e.motion=null;app.updateCoastRide();assert.match(app.coastCaption.textContent,/运行位置待同步/);assert.equal(app.coastBoard.hidden,true);
 e.motion=0;assert.equal(app.boardCoast(0,null),true);
 const ride=app.read().coastRide;
 assert.equal(ride.id,arrived.id);assert.equal(ride.to,b.name);
 e.motion=10001;app.updateCoastRide();
 const before=app.read();
 app.controls.turnRight.onclick();
 let after=app.read();assert.equal(after.yaw,1);assert.equal(after.coastRide,ride);
 assert.deepEqual([after.x,after.y],[before.x,before.y]);
 app.controls.north.onclick();assert.equal(app.read().yaw,0);assert.equal(app.read().coastRide,ride);
 assert.equal(app.notice.length,0);
 e.motion=service.result.duration[0]+10000;assert.equal(service.at(e.motion).atPort,b.name);
 app.updateCoastRide();after=app.read();
 assert.deepEqual([after.x,after.y],b.foot);assert.equal(after.flag,'arrived');
 assert.match(app.notice[0],new RegExp(b.name));
});
