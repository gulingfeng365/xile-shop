import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{chromium}=require('playwright');
const read=name=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
const city=read('city2d.js'),game=read('city2d-rebuild-game.js');
function part(source,a,b){const i=source.indexOf(a),j=source.indexOf(b,i);assert.ok(i>=0&&j>i);return source.slice(i,j)}
const pick=part(city,' const startMapPick=mode=>{',' const mark=button(');
const pointer=part(city,'let parcelPress,pickingDestination','canvas.addEventListener(\'pointerup\',e=>{\n const press=parcelPress;');
const click=part(city,'canvas.onclick=e=>{','  if(armory.holdingCombat?.()')+' ordinary++; };';
const frame=part(city,'function frame(t){',' preparePrivateMotion();')+'}';
const place=part(city,' place:point=>{',' restoreUI:()=>')+' restoreUI:()=>{},';
const stateListener=part(game,'    session.listen((type,reason)=>{','    sync();\n  }');
const html=`<!doctype html><meta charset="utf-8"><meta name=viewport content="width=device-width,initial-scale=1"><style>button{min-height:44px;min-width:44px}canvas{width:100%;height:40vh}</style>
<div id="status">原本街面状态</div><canvas id="canvas" tabindex="0"></canvas><button id="find">找地点</button><button id="enter">进入建筑</button><button id="reject">门禁拒绝</button><button id="exit">出门</button><button id="board">上车</button><button id="alight">下车</button><button id="city">城市生活</button><dialog id="travel"><input id="findMapDestination" value="检索词"><button id="pick">地图选点</button><button id="ground">只选地面</button></dialog><dialog id="society"><form method="dialog"><button id="close">关闭</button></form></dialog>
<script>
const $=id=>document.getElementById(id),canvas=$('canvas'),finder=$('travel');
let scene='street',localScene='street',car=false,cab=false,cycleRide=null,passage=null,silverRide=null,streetTramRide=null,coastRide=null,bridgeRide=null,trainRide=null,roadTrip=null;
let path=[],nav='',x=10,y=10,lastPaint='',groundView='',pedestrianRoadFramePending=false;
let selected=0,ordinary=0,owns=0,clearCount=0,refreshCount=0;
let mode='street',first=null,floorPath=[],projection=null,menu='',gateKey='',selectedGate=null;
const indoor=()=>localScene!=='street',inside=()=>scene!=='street',canPlanAtFeet=()=>!indoor()&&!car&&!cab;
const world={at:()=>({})},faces=[],street={},pointers=new Set(),blockTap=0,paused=()=>false,flatTrainCabin=()=>false,cam={point:(a,b)=>[a,b],sx:0,sy:0,scale:1},angle=()=>0;
const hitFace=()=>null,mapPickDestination=(a,b)=>({name:'合法地面',x:a,y:b});
const rebuilt={inside,canvasClick:()=>inside(),hit:()=>null};
const tell=t=>$('status').textContent=t,retailModels={clear(){}},link=null,guide={exited(){}};
const destinations=()=>{},refresh=()=>{refreshCount++},clearInput=()=>{clearCount++},sync=()=>{mode=scene;if(scene==='floor')tell('点击可用空间行走。')};
function openDestinationFinder(shortcut){if(shortcut?.selected)selected++;restoreMapPickStatus(mapPickSearch);pickingDestination=false;mapPickPress=mapPickSearch=null;finder.showModal()}
${pointer}
${frame}
${click}
${pick}
const ui={${place} tell,invalidate(){}};
let listen;
const session={listen(fn){listen=fn},street:()=>[x,y],floor:()=>scene==='floor'};
${stateListener}
$('find').onclick=()=>openDestinationFinder();$('pick').onclick=()=>startMapPick('places');$('ground').onclick=()=>startMapPick('ground');
$('enter').onclick=()=>{scene='floor';owns++;listen('scene');requestAnimationFrame(frame)};
$('reject').onclick=()=>{listen('rejected','access-denied');requestAnimationFrame(frame)};
$('exit').onclick=()=>{scene='street';owns++;listen('scene');requestAnimationFrame(frame)};
$('board').onclick=()=>{car=true;owns++;requestAnimationFrame(frame)};
$('alight').onclick=()=>{car=false;owns++;requestAnimationFrame(frame)};
$('city').onclick=()=>$('society').showModal();
window.test={state:()=>({picker:pickingDestination,selected,ordinary,owns,status:$('status').textContent,dialog:finder.open,clearCount,refreshCount}),scene,frame}
</script>`;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,total=0;
for(const viewport of [{width:360,height:780},{width:390,height:844}]){
 const ctx=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:2}),p=await ctx.newPage();p.setDefaultTimeout(2500);
 const errors=[];p.on('pageerror',e=>errors.push(String(e)));
 await p.route('**/*',r=>r.request().url()==='https://isolated.test/map'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.abort());
 const state=()=>p.evaluate(()=>test.state()),tap=id=>p.locator('#'+id).tap(),settle=()=>p.waitForTimeout(80);
 async function enter(mode='pick'){errors.length=0;await p.goto('https://isolated.test/map');await tap('find');await tap(mode);assert.equal((await state()).picker,mode==='pick'?'places':'ground');assert.deepEqual(errors,[])}
 async function check(s){const q=await state();for(const [k,v] of Object.entries(s))assert.equal(q[k],v,k);assert.deepEqual(errors,[])}
 const cases=[
 ['actual accepted scene event retires place picker, exit ordinary tap does not select',async()=>{await enter();await tap('enter');await settle();await check({picker:false,owns:1,dialog:false});await tap('exit');await settle();await tap('canvas');await check({picker:false,selected:0,ordinary:1,owns:2,dialog:false})}],
 ['actual accepted scene event retires ground picker',async()=>{await enter('ground');await tap('enter');await settle();await check({picker:false,owns:1});await tap('exit');await settle();await tap('canvas');await check({picker:false,selected:0,ordinary:1,owns:2})}],
 ['denied real scene attempt retains map selection context',async()=>{await enter();await tap('reject');await settle();await check({picker:'places',owns:0});await tap('canvas');await check({picker:false,selected:1,ordinary:0,dialog:true})}],
 ['ordinary modal close retains ground picker',async()=>{await enter('ground');await tap('city');await tap('close');await settle();await check({picker:'ground',owns:0});await tap('canvas');await check({selected:1,ordinary:0,dialog:true})}],
 ['accepted ride changes retire picker, alight restores ordinary tap',async()=>{await enter();await tap('board');await settle();await check({picker:false,owns:1,dialog:false});await tap('alight');await settle();await tap('canvas');await check({selected:0,ordinary:1,owns:2,dialog:false})}]
 ];
 for(const [name,run] of cases){total++;try{await run();pass++;console.log('PASS',viewport.width,name)}catch(e){console.log('FAIL',viewport.width,name,String(e),errors.join(';'))}}
 await ctx.close()
}
console.log('Chromium',browser.version(),pass+'/'+total);await browser.close();if(pass!==total)process.exitCode=1;
