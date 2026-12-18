import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
const read=file=>readFileSync(new URL('../site/'+file,import.meta.url),'utf8');
const source=read('city2d.js'),controller=read('city2d-journey-guide.js');
function slice(src,a,b){
 const begin=src.indexOf(a),end=src.indexOf(b,begin+a.length);
 assert.ok(begin>=0&&end>begin);return src.slice(begin,end)
}
const paused=source.split('\n').find(line=>line.startsWith('const paused='));
const gate=slice(source,'const walkingSheetOpen=','const transitGuide=');
const controllerBody=slice(controller,'const walkingOverlayIds','// Long travel').replace(/\bexport /g,'');
const hold=source.match(/arrivalHeld:(mode=>[^,]+),/)[1];
const busTick=slice(source,'function updateSilverBus(','function matchingBusLine(');
const walking=Function('mode','invalid',`
 ${paused}
 ${gate}
 ${controllerBody}
 const world63OwnerPlay=true,mapEntryPainted=true,world={},document={hidden:false},growth={open:false};
 const modal={open:false},worksDialog=null,talk=null,society={tradeSnapshot:()=>({me:{}})};
 const car=null,cab=null,cycleRide=null,passage=null,bridgeRide=null,silverRide=null,coastRide=null,roadTrip=null;
 let trainRide=null,water=false;
 const indoor=()=>false,manualLakeFooting=()=>water,inDetention=()=>false;
 let bag=false,photo=false,atStop=false,depart=true,waypoint=null,walk=null;
 const $=id=>({open:id==='inventory'&&bag||id==='photo'&&photo,hidden:true});
 let stopped=0,entered=0,captions=[];
 const g=journeyGuide({atPlatform:()=>atStop,canWalk:()=>!footRoutePaused(),canDepart:()=>depart,
  arrivalHeld:${hold},suspended:walkingSheetOpen,currentPosition:()=>[100,100],
  startWalk:()=>walk={},walkActive:w=>w===walk,stopWalk:()=>{stopped++;walk=null},
  setMarker:m=>{waypoint=m},clearMarker:()=>{waypoint=null},publish:v=>captions.push(v?.state??'cleared')});
 g.start({name:'同层实际站口'},mode,{x:120,y:100},{onArrival:()=>{entered++}});
 const snapshot=()=>({stopped,entered,captions:[...captions],walk:!!walk});
 if(invalid==='non-station')waypoint={...waypoint,station:null};
 bag=true;photo=invalid==='photo';water=invalid==='water';trainRide=invalid==='train'?{}:null;
 g.tick();const opened=snapshot();
 if(invalid)return {opened};
 if(mode==='步行'){bag=false;g.tick();return {opened,closed:snapshot()}}
 atStop=true;g.tick();const atWhileOpen=snapshot();
 bag=false;depart=false;g.tick();const blockedArrival=snapshot();
 return {opened,atWhileOpen,blockedArrival};
`);
test('open backpack preserves the actual walking leg to either bus or subway; reaching the stop does not board',()=>{
 for(const mode of ['公交','地铁']){
  const r=walking(mode);
  assert.deepEqual(r.opened,{stopped:0,entered:0,captions:['walking'],walk:true});
  assert.deepEqual(r.atWhileOpen,r.opened);
  assert.deepEqual(r.blockedArrival,{stopped:1,entered:0,captions:['walking','arrived'],walk:false});
 }
});
test('ordinary walking is unchanged; water and camera/rail contexts do not gain motion',()=>{
 const r=walking('步行');
 assert.deepEqual(r.opened,{stopped:0,entered:0,captions:['walking'],walk:true});
 assert.deepEqual(r.closed,r.opened);
 assert.deepEqual(walking('公交','water').opened,{stopped:1,entered:0,captions:['walking','directions'],walk:false});
 assert.deepEqual(walking('地铁','train').opened,{stopped:1,entered:0,captions:['walking','directions'],walk:false});
 assert.deepEqual(walking('地铁','photo').opened,{stopped:0,entered:0,captions:['walking'],walk:true});
});
const bus=Function('riding',`
 ${busTick}
 const leg={from:'杏花北苑',to:'大学路',line:{label:'6路'},route:'line'};leg.planned=leg;
 const autoTrip=riding?{state:'ride'}:{state:'wait',leg};
 const cab=null,coastRide=null,document={hidden:false},canvas={dataset:{passenger:'6路'}},world={};
 const society={trafficTime:()=>300,visualReturnScope:()=> 'same',sessionRejected:()=>false};
 const federalHere=()=>null,federalBoardPrompt={};
 const busCancel={},busBoard={},busCaption={},busHud={};
 const civicFeeder={key:'other'};
 const noArrival={arrived:()=>null},regionalBus=noArrival,apricotLocal={...noArrival,owns:()=>false},
  qingheBus=noArrival,campusFederalValidation=noArrival,xuelinValidation=noArrival;
 let x=4,y=5,boards=0,reshapes=0;
 const silverTraffic=(key,phase)=>({x:101,y:103,atStop:null,route:key});
 const arrivedAtTransitPlatform=()=>true,canEnterSilver=()=>true,transportStops=new Map();
 const busSeatScope=()=> 'same',pocketModalOpen=()=>true,$=()=>({open:true});
 const enterSilverBus=()=>{boards++;return true},cancelAutoTrip=()=>{reshapes++};
 const before={key:'line',to:'大学路',line:{label:'6路'},scope:'same'};
 let silverRide=riding?before:null,busWait=riding?null:leg;
 updateSilverBus();
 return {x,y,boards,reshapes,state:autoTrip.state,stillRiding:silverRide===before,
  stillWaiting:busWait===leg,caption:busCaption.textContent,passenger:canvas.dataset.passenger};
`);
test('actual onboard and candidate-door waiting paths still distinguish following vs holding while backpack is open',()=>{
 assert.deepEqual(bus(true),{x:101,y:103,boards:0,reshapes:0,state:'ride',stillRiding:true,stillWaiting:false,
  caption:'6路 · 前往 大学路',passenger:'6路'});
 assert.deepEqual(bus(false),{x:4,y:5,boards:0,reshapes:0,state:'wait',stillRiding:false,stillWaiting:true,
  caption:'请合上背包或手机；会继续在实际站点等候。',passenger:'6路'});
});

test('other transport station modes and non-station transit flags cannot opt in to pocket walking',()=>{
 const rejected={stopped:1,entered:0,captions:['walking','directions'],walk:false};
 for(const mode of ['航空','高铁','普通铁路','大巴','有轨电车','渡轮','城际']){
  assert.deepEqual(walking(mode,'scope').opened,rejected);
 }
 assert.deepEqual(walking('公交','non-station').opened,rejected);
 assert.deepEqual(walking('地铁','non-station').opened,rejected);
 assert.deepEqual(walking('步行','non-station').opened,{stopped:0,entered:0,captions:['walking'],walk:true});
});
