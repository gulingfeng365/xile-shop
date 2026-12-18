// Emits an offline, self-contained Chromium fixture containing the actual native
// dialog DOM and source closures. Run on the 097ad0d candidate checkout:
// CITY_NATIONAL=1 node --experimental-default-type=module tools/build-pocket-station-browser-fixture.mjs > /tmp/pocket-station.html
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {silverRightBus,compilePhysicalBus,silverRightRunAt} from '../site/city2d-physical-bus.js';
import {streetBusStandingPoint,visibleStreetBusBoarding} from '../site/city2d-traffic.js';
import {findFootPath,footGait} from '../site/city2d-journey-guide.js';

const read=p=>readFileSync(new URL('../site/'+p,import.meta.url),'utf8');
const map=read('city2d.js'),transit=read('city2d-transit.js'),guide=read('city2d-journey-guide.js'),pocket=read('city2d-pocket.js'),html=read('open-world.html');
const extract=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return s.slice(i,j);};
const dialog=(name)=>{const value=html.match(new RegExp('<dialog id="'+name+'"[\\s\\S]*?</dialog>'));assert.ok(value,name);return value[0];};
const paused=map.split('\n').find(l=>l.startsWith('const paused='));
const foot=extract(map,'const walkingSheetOpen=','const transitGuide=');
assert.ok(foot.includes("['公交','地铁'].includes(waypoint.mode)"),'mount only the narrowed 097ad0d guard');
const nativeArrival=map.match(/arrivalHeld:(mode=>[^,]+),/)[1];
const guideMethod=extract(map,' guideToTransitStop:', '\n tramPlatform:').trim().slice('guideToTransitStop:'.length).replace(/,$/,'');
const offerWalk=extract(transit,' function offerWalk(', ' function draw(');
const open=extract(pocket,' open.onclick=()=>{', ' for(const [item,name,hint]').trim();
const controller=extract(guide,'const walkingOverlayIds','// Long travel').replace(/\bexport /g,'');
const nextBroadcast=extract(map,'function updateSilverBus(', 'function matchingBusLine(');
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const route=compilePhysicalBus(world,silverRightBus),phase=17_790+route.legs[0].travel;
const bus=silverRightRunAt(phase,route,silverRightBus.key);
const q=streetBusStandingPoint(bus),walkable=(x,y)=>!blocker('street',x,y,world,true);
assert.equal(bus.atStop,'大学路');assert.ok(visibleStreetBusBoarding(bus,bus,q.x,q.y,{walkable}));
const edge=(a,b,u,v)=>{
 const n=Math.max(1,Math.ceil(Math.hypot(u-a,v-b)/2));
 return Array.from({length:n+1},(_,i)=>walkable(a+(u-a)*i/n,b+(v-b)*i/n)).every(Boolean);
};
let from=null,track=null;
for(const [u,v] of [[125,0],[106,0],[84,8],[64,0],[-100,0],[0,-105],[0,95]]){
 const probe=[q.x+u,q.y+v];
 if(!walkable(...probe))continue;
 const steps=findFootPath(probe,[q.x,q.y],{width:world.w,cell:4,maxNodes:3800,passable:walkable,edgePassable:edge});
 if(steps.length<2||!edge(...probe,...steps[0])||!edge(...steps.at(-1),q.x,q.y))continue;
 from=probe;track=[...steps,[q.x,q.y]];break;
}
assert.ok(from&&track);
const rideFrames=[];
for(let ms=0;ms<24000&&phase+ms<bus.arrivalPhase-500;ms+=40){
 const next=silverRightRunAt(phase+ms,route,silverRightBus.key);
 if(next?.vehicleId===bus.vehicleId){const {x,y,route,vehicleId,atStop,nextStop}=next;rideFrames.push({x,y,route,vehicleId,atStop,nextStop});}
}
assert.ok(rideFrames.length>220);
const pace=footGait({moving:true,outside:true,formal:true,stride:{walk:155}}).walking;
const payload={from,track,phase,bus,pace,rideFrames,stop:{name:bus.atStop,point:q}};
const browser=`
 const data=${JSON.stringify(payload)};
 const world63OwnerPlay=true,mapEntryPainted=true,world={},growth={open:false},worksDialog=null,talk=null;
 const dummy={open:false,hidden:true};const $=id=>document.getElementById(id)??dummy;
 const dialog=$('transport'),panel=dialog.querySelector('section'),open=$('pocket'),bag=$('inventory');
 const canvas=$('map'),ctx=canvas.getContext('2d'),modal=dummy;
 let [x,y]=data.from,path=[],waypoint=null,autoTrip=null,busWait=null,silverRide=null,aboard=null,rideSince=0,clockOpen=false,seconds=0,n=0;
 const indoors=false,indoor=()=>indoors,manualLakeFooting=()=>false,inDetention=()=>false;
 const car=null,cab=null,cycleRide=null,passage=null,trainRide=null,bridgeRide=null,coastRide=null,roadTrip=null;
 const official=true,clear=()=>{},renderMapBag=()=>{},refreshShelf=()=>{},refreshOwnerEquipment=async()=>{};
 const society={tradeSnapshot:()=>({me:{}}),visualReturnScope:()=> 'fixture',sessionRejected:()=>false,trafficTime:()=>
  silverRide?data.phase+Math.min(seconds,(data.rideFrames.length-1)*40):data.phase-200};
 ${paused}
 ${controller}
 ${foot}
 ${open.replace(/\bdialog\b/g,'bag')}
 const btn=(parent,label,fn)=>{const node=document.createElement('button');node.type='button';node.textContent=label;node.onclick=fn;parent.append(node);return node};
 const originOf=leg=>leg.origin;
 const transitPlatformPoint=(station,mode)=>station===data.stop&&mode==='公交'?data.stop.point:null;
 const tell=s=>{$('status').textContent=s};
 const atPlatform=()=>!silverRide&&Math.hypot(x-data.stop.point.x,y-data.stop.point.y)<29;
 const transitGuide=journeyGuide({suspended:walkingSheetOpen,arrivalHeld:${nativeArrival},
  atPlatform,canWalk:()=>!document.hidden&&!footRoutePaused()&&!silverRide,canDepart:()=>false,currentPosition:()=>[x,y],
  startWalk:()=>path=data.track.map(p=>[...p]),walkActive:q=>q===path&&q.length>0,stopWalk:()=>{path=[];},
  setMarker:m=>{waypoint=m},clearMarker:()=>{waypoint=null},
  publish:s=>{canvas.dataset.walkState=s?.state??'';if(s)tell(s.station+' · '+({walking:'正在步行到站',arrived:'已到真实站牌，等候车辆',directions:'步行已停止，需自行到站'}[s.state]??s.state));}});
 const guideToTransitStop=${guideMethod};
 ${offerWalk}
 const leg={origin:data.stop,from:data.stop.name,to:data.bus.nextStop,line:{mode:'公交',label:'银杏 1 路',route:data.bus.route},route:data.bus.route};
 let boardCount=0;
 $('transitOpen').onclick=()=>{panel.replaceChildren();offerWalk(leg,()=>false);dialog.showModal()};
 const busHud=$('busHud'),busCaption=$('busCaption'),busBoard=$('busBoard'),busCancel=$('busCancel'),federalBoardPrompt=dummy;
 const federalHere=()=>null,busSeatScope=(a,b)=>a===b?'same':'changed';
 const getSilverRightRoute=()=>null,empty={arrived:()=>null},apricotLocal={...empty,owns:()=>false},qingheBus=empty,
  regionalBus=empty,campusFederalValidation=empty,xuelinValidation=empty,civicFeeder={key:'different'},silverRightBus={key:data.bus.route};
 const silverTraffic=(route,time=society.trafficTime())=>route!==data.bus.route?null:
  silverRide?data.rideFrames[Math.min(data.rideFrames.length-1,Math.max(0,Math.floor((time-data.phase)/40)))]:clockOpen?data.bus:null;
 const arrivedAtTransitPlatform=(station,mode)=>mode==='公交'&&station===data.stop&&atPlatform(),transportStops=new Map([[data.stop.name,data.stop]]);
 const canEnterSilver=bus=>bus?.vehicleId===data.bus.vehicleId&&atPlatform(),cancelAutoTrip=()=>{autoTrip=null;return true};
 function enterSilverBus(){
  if(!clockOpen||!atPlatform())return false;
  boardCount++;
  aboard=data.bus.vehicleId;rideSince=performance.now();
  silverRide={key:data.bus.route,to:data.bus.nextStop,scope:'fixture',line:leg.line,
   arrivalPhase:data.bus.arrivalPhase,silverStop:false};
  busHud.hidden=false;busWait=null;autoTrip=null;return true
 }
 const silverRightNextArrival=()=>null,apricotSixNextArrival=()=>null;
 ${nextBroadcast}
 $('wait').onclick=()=>{
  if(!atPlatform())return;
  busHud.hidden=false;busWait={...leg,planned:leg};autoTrip={state:'wait',leg};tell('运营站牌 · 候同一辆车（隔离）');
 };
 $('release').onclick=()=>{clockOpen=true};
 // This fixture toggle delivers the same qualified frame while the native modal
 // blocks outside clicks. It is not a hidden control in the actual game.
 $('releaseInside').onclick=()=>{clockOpen=true};
 let previous=performance.now();
 function frame(t){
  const ds=Math.min(.04,Math.max(0,(t-previous)/1000));previous=t;
  transitGuide.tick();
  if(path.length&&!footRoutePaused()){
   let budget=ds*data.pace;
   while(budget>0&&path.length){
    const [u,v]=path[0],d=Math.hypot(u-x,v-y);
    if(d<=budget){x=u;y=v;path.shift();budget-=d}
    else{x+=(u-x)*budget/d;y+=(v-y)*budget/d;break}
   }
  }
  if(silverRide)seconds=t-rideSince;
  if((silverRide||busWait)&&clockOpen)updateSilverBus(); // no fake byline before the real fixture frame is released
  canvas.dataset.x=x;canvas.dataset.y=y;canvas.dataset.ride=aboard??'';canvas.dataset.boardCount=boardCount;
  ctx.clearRect(0,0,canvas.width,120);ctx.fillStyle='#2266a7';ctx.fillRect(10+Math.max(0,Math.min(325,(x-data.stop.point.x)+140)),58,9,9);
  ctx.fillStyle='#945a13';ctx.fillRect(150,50,8,26);ctx.fillStyle='#111';ctx.fillText('大学路右侧站牌',162,48);
  requestAnimationFrame(frame)
 }
 requestAnimationFrame(frame);
`;
const controls='<button id="transitOpen">查候车点</button> <button id="pocket">背包</button> <button id="wait">在实际站牌候车（夹具）</button> <button id="release">给同班实车帧（夹具）</button>';
console.log('<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width, initial-scale=1"><title>大学路 · 背包赴站预检</title><style>body{font:16px system-ui;padding:10px;max-width:440px;margin:auto}button{margin:4px;padding:8px}canvas{width:100%;border:1px solid #aaa}dialog{width:min(82vw,400px);font:16px system-ui}dialog::backdrop{background:#0003}</style>'+
 '<h1>大学路 · 背包赴站预检</h1><p>真实地图、站牌、产品引导与原生对话框。候车帧/授权为夹具；非官网入口或正式接车。</p>'+
 controls+'<canvas id="map" width=350 height=120></canvas><p id="status" role=status></p><section id="busHud" hidden><span id="busCaption"></span><button id="busBoard" hidden>上车</button><button id="busCancel" hidden>取消</button></section>'+
 dialog('transport')+dialog('inventory').replace('</dialog>','<button id="releaseInside" type="button">让车辆到位（仅夹具）</button></dialog>')+
 '<script>'+browser.replace(/<\/script/gi,'<\\/script')+'</script>');
