import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const city=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const guide=readFileSync(new URL('../site/city2d-journey-guide.js',import.meta.url),'utf8');
function slice(source,a,b){
 const start=source.indexOf(a),end=source.indexOf(b,start);
 assert.ok(start>=0&&end>start,[a,b].join(' .. '));
 return source.slice(start,end);
}
assert.match(city,/const paused=.*\$\('autoTripApproval'\)\?\.open/);
const compassLine=city.match(/^\s*compass:\(name,\[x,y\]\)=>\{[^\n]+\},$/m)?.[0];assert.ok(compassLine);
const actualCompass='const measuredCompass='+compassLine.trim().slice('compass:'.length,-1)+';';
const script=[
 slice(guide,'const walkingOverlayIds=','// Long travel never').replaceAll('export ',''),
 slice(city,'const tripApproval=document.createElement','// Verify a full static pedestrian'),
 slice(city,'function offerAutomaticTrip(','function currentRailGate('),
 slice(city,'function selectFormalDestination(','function publicAreaGround('),
 slice(city,'function formalFinderMode(','function allowedFormalFinderRoad('),
 slice(city,'function plan(k,tx,ty){','const buttons=new Map();'),
 slice(city,'function stop(){','function dialogAt('),
 slice(city,'const directNamedFootRoute=','const autoNavKeepsMoving='),
 actualCompass,
].join('\n');
// Actual production route-selection, approval, dialog controls and journey
// controller; only the world/path/transport service dependencies are isolated.
// This fixture does not use a real account, fare, journey or production server.
const fixture=`
const $=id=>document.getElementById(id);
const worldFrame=$('frame'),canvas=$('canvas'),world63OwnerPlay=true;
let x=0,y=0,path=[],nav='',waypoint=null,status=null,oldPath,oldMarker,stops=0,started=[],planKind='walk',mayWalk=true,ownerBlocked=false,autoTrip=null,ownerCancel=0,refreshCount=0,invalidPoint=false;
let cue='',refreshTripPlanning=null,uiPathBudget=null;
let ruralTerrain=null,ruralPendingRoute=0,watching=false,autoWalk=false,streetTramRide=false;
const deferRuralRoute=()=>false;
const registeredParkAwaitingCurrent=()=>false,indoor=()=>false,paused=()=>footRoutePaused(),refresh=()=>{refreshCount++};
const street={oldDoor:[100,0,'原建筑']},pois=()=>street;
const rebuilt={world:{door:k=>k==='oldDoor',gate:()=>false,walk:()=>invalidPoint?null:{points:[[100,0]],distanceM:100}},crossing:{follow:points=>points.slice()}};
const world={busGroundRevision:()=>1},society={visualReturnScope:()=> 'fixture',sessionRejected:()=>false,live:()=>true,boardingIssue:()=>null};
const regionalBus={planningPending:()=>false,planningServices:()=>[]},campusFederalValidation=regionalBus;
const silverRightSurvey={relevant:()=>false},xuelinValidation={state:()=> 'ready'},civicValidation={compiled:()=>null,settled:()=>true};
const civicStopPending=()=>false,apricotLocal={pendingOrigin:()=>false};
const UI_PATH_SLICE_MS=8,regionalPlanningAccess=100;
const createPathBudget=()=>({}),column=()=>0,row=()=>0;
const sampleAutomaticTrip=()=>({from:{x,y},plan:planKind==='walk'?{kind:'walk',walkingProof:{distance:120}}:{kind:planKind}});
const sameAutoPlan=(a,b)=>a.kind===b.kind;
const unboardedTripCaption=()=> '路线预览',tell=s=>{cue=s};
const kilometre=n=>n/24000,kilometres=kilometre;
const routeStop=()=>null,transitPlatformPoint=()=>null;
const button=(label,on)=>{const b=document.createElement('button');b.textContent=label;b.onclick=on;return b};
const closeDialog=d=>{if(d.open)d.close()};
const bindDialogDismiss=()=>{};
const canPlanAtFeet=()=>mayWalk&&!car&&!cab&&!cycleRide&&!passage&&!silverRide&&!bridgeRide&&!coastRide&&!roadTrip, blockIndoorFinderRoute=()=>!mayWalk;
const resolveMapAccess=(name,point)=>({name,point}),walkable=()=>!invalidPoint;
let cab=false,cycleRide=false,passage=false,silverRide=false,bridgeRide=false,coastRide=false,roadTrip=false,car=false;
const setWaypoint=m=>{waypoint=m};
const cancelAutoTrip=()=>{ownerCancel++;if(ownerBlocked)return false;autoTrip=null;transitGuide.cancel();return true};
const walkingSheetOpen=()=>walkingOverlaySuspends($,document.hidden,false,false);
const footRoutePaused=()=>['travel','autoTripApproval'].some(id=>$(id)?.open);
const transitGuide=journeyGuide({
 suspended:walkingSheetOpen, atPlatform:()=>false, canWalk:()=>!footRoutePaused(),
 currentPosition:()=>[x,y],
 startWalk:point=>{path=[[point.x,point.y]];started.push(point.name??'walk');return path;},
 walkActive:p=>p===path&&p.length>0,
 stopWalk:p=>{if(p===path){stops++;path=[]}},
 setMarker:setWaypoint,clearMarker:m=>{if(m===waypoint)waypoint=null},publish:u=>{status=u?.state??null}
});
const guideWalkingDestination=(name,x,y)=>transitGuide.start({name},'步行',{x,y});
const startAutoWalk=point=>guideWalkingDestination(point.name,point.x,point.y);
function seed(){guideWalkingDestination('原目的地',100,0);oldPath=path;oldMarker=waypoint}
function seedDirect(){plan('oldDoor');oldPath=path;oldMarker=waypoint}
function seedCar(){car=true;oldPath=path;oldMarker=waypoint}
function seedIdle(){oldPath=path;oldMarker=waypoint}
function otherMarker(kind){setWaypoint({name:'现有'+kind,x:200,y:0,...(kind==='pickup'?{pickup:true,depotKey:'fixture'}:kind==='entry'?{entry:{id:'fixture'}}:{})})}
function frame(){transitGuide.tick({manual:false});if(path.length&&!footRoutePaused())x++}
function state(){return {status,stops,started:[...started],x,nav,pathLength:path.length,directActive:!!directNamedFootRoute(),directionOnly:waypoint?.directionOnly===true,refreshCount,car,oldPath:path===oldPath,oldMarker:waypoint===oldMarker,name:waypoint?.name,preview:tripApproval.open,cue,owner:!!autoTrip,ownerCancel}}
`;
// Dialog controls carry native modal semantics. The two chosen pages and
// ordinary path are synthetic; no full official map or login is claimed.
const markup=`<!doctype html><html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>button{min-height:44px;min-width:44px}dialog{max-width:85vw}body{font:16px sans-serif}canvas{width:100%;height:55vh}</style><main id="frame"><canvas id="canvas"></canvas><button id="finder">找地点</button><button id="newDoor">测绘建筑</button><button id="measuredCompass">测绘方向</button><dialog id="travel"><p id="tripIntro"></p><fieldset id="destinationModes"><label><input type="radio" name="destinationMode" id="autoPublicTrip" checked>公共交通优先</label><label><input type="radio" name="destinationMode" id="walkTrip">只步行</label><label><input type="radio" name="destinationMode" id="navigate">自驾指路</label><label><input type="radio" name="destinationMode" id="motorwayMode">城际自驾</label></fieldset><div id="publicModeFilters"><input value="公交" type="checkbox" checked></div><button id="target">新目的地</button><form method="dialog"><button>关闭查找</button></form></dialog></main><script>`;
const tail=`
$('finder').onclick=()=>$('travel').showModal();
$('target').onclick=()=>selectFormalDestination('新目的地',[180,0]);
$('newDoor').onclick=()=>plan('oldDoor');
$('measuredCompass').onclick=()=>measuredCompass('测绘方向',[190,0]);
window.test={seed,seedDirect,seedCar,seedIdle,otherMarker,frame,state,kind:v=>planKind=v,invalid:()=>invalidPoint=true,protectedOwner:()=>{autoTrip={state:'metro-boarding'};ownerBlocked=true;},blockedRide:()=>silverRide=true};
</script>`;
const html=markup+fixture+script+tail;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
let total=0,pass=0;
for(const viewport of [{width:360,height:780},{width:390,height:844}]){
 const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:2});
 const page=await context.newPage();page.setDefaultTimeout(7000);
 const error=[];page.on('pageerror',e=>error.push(String(e)));
 await page.route('**/*',r=>r.request().url()==='https://isolated.test/map'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.abort());
 async function begin(kind='seed'){
   error.length=0;await page.goto('https://isolated.test/map');
   await page.evaluate(kind=>test[kind](),kind);
   await page.locator('#finder').tap();
   await page.evaluate(()=>test.frame());
   assert.equal(await page.evaluate(()=>test.state().oldPath),true);
 }
 async function preview(kind='walk'){
   await page.evaluate(kind=>test.kind(kind),kind);
   await page.locator('#target').tap();
   await page.waitForFunction(()=>document.querySelector('#canvas').dataset.tripReady==='1');
 }
 const state=()=>page.evaluate(()=>test.state()),frame=()=>page.evaluate(()=>test.frame());
 async function preserved(){
   const before=await state();
   await frame();await frame();
   const current=await state();
   assert.equal(current.preview,true);assert.equal(current.x,before.x,'preview must pause movement');
   assert.equal(current.oldPath,true);assert.equal(current.oldMarker,true);assert.equal(current.status,'walking');assert.equal(current.stops,0);
 }
 const cases=[
  ['confirmed building walk removes its previous ordinary direction arrow',async()=>{await begin('seedIdle');await page.locator('#navigate').tap();await page.locator('#target').tap();assert.equal((await state()).name,'新目的地');await page.locator('#newDoor').tap();await frame();const p=await state();assert.equal(p.nav,'oldDoor');assert.equal(p.pathLength,1);assert.equal(p.name,undefined);assert.equal(p.directActive,true);assert.equal(p.x,1);}],
  ['confirmed building walk removes its previous measured compass-only arrow',async()=>{error.length=0;await page.goto('https://isolated.test/map');await page.locator('#measuredCompass').tap();assert.equal((await state()).name,'测绘方向');await page.locator('#newDoor').tap();const p=await state();assert.equal(p.name,undefined);assert.equal(p.directActive,true);assert.equal(p.nav,'oldDoor');}],
  ['invalid building does not remove the existing ordinary direction arrow',async()=>{await begin('seedIdle');await page.locator('#navigate').tap();await page.locator('#target').tap();await page.evaluate(()=>test.invalid());await page.locator('#newDoor').tap();const p=await state();assert.equal(p.name,'新目的地');assert.equal(p.pathLength,0);}],
  ['other pickup, highway entry and ordinary rescue markers are not direction-only',async()=>{for(const kind of ['pickup','entry','rescue']){error.length=0;await page.goto('https://isolated.test/map');await page.evaluate(kind=>test.otherMarker(kind),kind);await page.locator('#newDoor').tap();const p=await state();assert.equal(p.name,'现有'+kind);assert.equal(p.pathLength,1);assert.equal(p.directionOnly,false);}}],
  ['cancel Finder retains the live direct measured-building path',async()=>{await begin('seedDirect');const p=await state();assert.equal(p.nav,'oldDoor');assert.equal(p.pathLength,1);await page.locator('#navigate').tap();await page.getByRole('button',{name:'关闭查找'}).tap();await frame();const q=await state();assert.equal(q.oldPath,true);assert.equal(q.x,1);assert.equal(q.name,undefined);}],
  ['explicit self-driving direction replaces the direct named path, but never moves the avatar',async()=>{await begin('seedDirect');await page.locator('#navigate').tap();await page.locator('#target').tap();await frame();const q=await state();assert.equal(q.nav,'');assert.equal(q.pathLength,0);assert.equal(q.name,'新目的地');assert.equal(q.x,0);assert.equal(q.refreshCount,2);}],
  ['same-city motorway direction does not continue old measured walk',async()=>{await begin('seedDirect');await page.locator('#motorwayMode').tap();await page.locator('#target').tap();await frame();const q=await state();assert.equal(q.pathLength,0);assert.equal(q.nav,'');assert.equal(q.name,'新目的地');assert.equal(q.x,0);}],
  ['existing journey-guide path is cancelled only once on explicit direction choice',async()=>{await begin();await page.locator('#navigate').tap();await page.locator('#target').tap();const p=await state();assert.equal(p.stops,1);assert.equal(p.refreshCount,0);assert.equal(p.pathLength,0);assert.equal(p.name,'新目的地');}],
  ['protected owner cannot be replaced in direction mode',async()=>{await begin('seedDirect');await page.evaluate(()=>test.protectedOwner());await page.locator('#navigate').tap();await page.locator('#target').tap();const p=await state();assert.equal(p.owner,true);assert.equal(p.ownerCancel,1);assert.equal(p.oldPath,true);assert.equal(p.name,undefined);}],
  ['invalid direction point leaves direct old path untouched',async()=>{await begin('seedDirect');await page.locator('#navigate').tap();await page.evaluate(()=>test.invalid());await page.locator('#target').tap();const p=await state();assert.equal(p.oldPath,true);assert.equal(p.nav,'oldDoor');assert.equal(p.name,undefined);assert.equal(p.refreshCount,1);}],
  ['direction choice while driving retains car and makes no ordinary stop',async()=>{await begin('seedCar');await page.locator('#navigate').tap();await page.locator('#target').tap();const p=await state();assert.equal(p.car,true);assert.equal(p.refreshCount,0);assert.equal(p.name,'新目的地');assert.equal(p.stops,0);}],
  ['cancel preview resumes same path',async()=>{await begin();await preview();await preserved();await page.getByRole('button',{name:'取消',exact:true}).tap();await frame();const p=await state();assert.equal(p.preview,false);assert.equal(p.oldPath,true);assert.equal(p.oldMarker,true);assert.equal(p.x,1);}],
  ['close unavailable plan preserves route',async()=>{await begin();await preview('unavailable');await preserved();await page.locator('#autoTripApproval [aria-label="关闭"]').tap();await frame();const p=await state();assert.equal(p.oldPath,true);assert.equal(p.x,1);}],
  ['one confirmed replacement',async()=>{await begin();await preview();await preserved();await page.getByRole('button',{name:'确认并开始'}).tap();const p=await state();assert.equal(p.preview,false);assert.equal(p.name,'新目的地');assert.equal(p.stops,1);assert.equal(p.started.length,2);assert.equal(p.oldPath,false);}],
  ['explicit walking fallback replaces once',async()=>{await begin();await preview('unavailable');await preserved();await page.getByRole('button',{name:'改为步行'}).tap();const p=await state();assert.equal(p.preview,false);assert.equal(p.name,'新目的地');assert.equal(p.stops,1);assert.equal(p.started.length,2);}],
  ['changed live plan requires another confirmation',async()=>{await begin();await preview();await preserved();await page.evaluate(()=>test.kind('unavailable'));await page.getByRole('button',{name:'确认并开始'}).tap();await preserved();await page.getByRole('button',{name:'取消',exact:true}).tap();await frame();assert.equal((await state()).oldPath,true);}],
  ['protected transit owner cannot be replaced',async()=>{await begin();await page.evaluate(()=>test.protectedOwner());await page.locator('#target').tap();const p=await state();assert.equal(p.owner,true);assert.equal(p.ownerCancel,1);assert.equal(p.preview,false);assert.equal(p.oldMarker,true);assert.equal(p.started.length,1);}],
  ['boarding restriction still stops preview',async()=>{await begin();await page.evaluate(()=>test.blockedRide());await page.locator('#target').tap();const p=await state();assert.equal(p.preview,false);assert.equal(p.oldPath,true);assert.equal(p.ownerCancel,0);assert.equal(p.started.length,1);}],
 ];
 for(const [name,run] of cases){total++;try{await run();assert.deepEqual(error,[]);pass++;console.log('PASS',viewport.width,name);}catch(e){console.log('FAIL',viewport.width,name,String(e),error.join(';'));}}
 await context.close();
}
console.log('Chromium',browser.version(),pass+'/'+total);
await browser.close();
if(pass!==total)process.exitCode=1;
