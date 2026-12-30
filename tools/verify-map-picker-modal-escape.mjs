import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const read=name=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
const city=read('city2d.js'),guide=read('city2d-journey-guide.js');
function part(source,a,b){
 const i=source.indexOf(a),j=source.indexOf(b,i);assert.ok(i>=0&&j>i);return source.slice(i,j)
}
const handler=part(city,"addEventListener('keydown',e=>{\n  if(motionModalActive())return;","  if(paused())return;")+"});";
const streetScene=part(city,'const mapPickStreetScene=','function retireMapPickOutsideStreet()');
const picker=part(city," const startMapPick=mode=>{"," const mark=button(");
const pocket=part(guide,'export const pocketModalOpen=','// The official backpack').replace('export ','');
// Actual production map-pick opening and keydown prefix with native dialogs.
// The lower ordinary-navigation key handlers, map data and services are
// intentionally out of scope. No real game account or stored path is used.
const html=`<!doctype html><meta charset="utf-8"><meta name=viewport content="width=device-width,initial-scale=1"><style>button{min-height:44px;min-width:44px}dialog{max-width:85vw}canvas{width:100%;height:50vh}</style>
<div id="status">原步行导航</div><canvas id="canvas" tabindex="0"></canvas><button id="find">找地点</button><button id="cityLife">城市生活</button><button id="photoOpen">照片</button><button id="phoneOpen">手机</button>
<dialog id="travel"><button id="pick">地图选点</button><button id="findMapGround">只选地面</button><input id="findMapDestination" value="原查询"><form method=dialog><button>关闭查找</button></form></dialog>
<dialog id="society"><form method=dialog><button>关闭城市生活</button></form><button id="nestedPhoto">查看照片</button></dialog>
<dialog id="photo"><form method=dialog><button>关闭照片</button></form></dialog>
<dialog id="streetPhoneDialog"><form method=dialog><button>关闭手机</button></form></dialog>
<script>
const $=id=>document.getElementById(id),canvas=$('canvas'),finder=$('travel');
const rebuilt=null,perspective=null,canOrbit=()=>false,motionModalActive=()=>false,canPlanAtFeet=()=>true;
const path=[[100,200]];
const indoor=()=>false,car=false,cab=false,cycleRide=null,passage=null,silverRide=null,streetTramRide=null,coastRide=null,bridgeRide=null,trainRide=null,roadTrip=null;
let mapPickSearch=null,mapPickPress=null,pickingDestination=false,opens=0;
const tell=t=>$('status').textContent=t;
function openDestinationFinder(){opens++;if(!finder.open)finder.showModal()}
${pocket}
${streetScene}
${picker}
${handler}
$('find').onclick=openDestinationFinder;
$('pick').onclick=()=>startMapPick('places');
$('findMapGround').onclick=()=>startMapPick('ground');
$('cityLife').onclick=()=>$('society').showModal();
$('photoOpen').onclick=$('nestedPhoto').onclick=()=>$('photo').showModal();
$('phoneOpen').onclick=()=>$('streetPhoneDialog').showModal();
window.test={state:()=>({picker:pickingDestination,opens,active:[...document.querySelectorAll('dialog:modal')].map(d=>d.id),path:JSON.stringify(path)})};
</script>`;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,total=0;
for(const viewport of [{width:360,height:780},{width:390,height:844}]){
 const ctx=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:2}),p=await ctx.newPage();p.setDefaultTimeout(3000);
 const errors=[];p.on('pageerror',e=>errors.push(String(e)));
 await p.route('**/*',r=>r.request().url()==='https://isolated.test/map'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.abort());
 const state=()=>p.evaluate(()=>test.state()),tap=id=>p.locator('#'+id).tap();
 async function enter(mode='pick'){
  errors.length=0;await p.goto('https://isolated.test/map');await tap('find');await tap(mode);
  const q=await state();assert.equal(q.picker,mode==='pick'?'places':'ground');assert.deepEqual(q.active,[]);assert.equal(q.opens,1)
 }
 async function esc(){
  await p.keyboard.press('Escape');
  // Native cancel and close events may run on the following event-loop turn.
  await p.waitForTimeout(80);
  assert.deepEqual(errors,[])
 }
 async function expect(picker,active,opens){
  const q=await state();assert.equal(q.picker,picker);assert.deepEqual(q.active,active);assert.equal(q.opens,opens);assert.equal(q.path,'[[100,200]]')
 }
 const cases=[
 ['ordinary city modal closes first, picker stays intact',async()=>{await enter();await tap('cityLife');await expect('places',['society'],1);await esc();await expect('places',[],1);await esc();await expect(false,['travel'],2)}],
 ['ordinary photo modal closes before a ground picker ESC',async()=>{await enter('findMapGround');await tap('photoOpen');await expect('ground',['photo'],1);await esc();await expect('ground',[],1);await esc();await expect(false,['travel'],2)}],
 ['two nested native dialogs close top first before canceling picker',async()=>{await enter();await tap('cityLife');await tap('nestedPhoto');await expect('places',['society','photo'],1);await esc();await expect('places',['society'],1);await esc();await expect('places',[],1);await esc();await expect(false,['travel'],2)}],
 ['existing mobile phone-modal protection remains',async()=>{await enter();await tap('phoneOpen');await expect('places',['streetPhoneDialog'],1);await esc();await expect('places',[],1);await esc();await expect(false,['travel'],2)}],
 ['ESC directly cancels an exposed picker exactly once',async()=>{await enter();await esc();await expect(false,['travel'],2)}],
 ];
 for(const [name,run] of cases){total++;try{await run();pass++;console.log('PASS',viewport.width,name)}catch(e){console.log('FAIL',viewport.width,name,String(e),errors.join(';'))}}
 await ctx.close()
}
console.log('Chromium',browser.version(),pass+'/'+total);await browser.close();if(pass!==total)process.exitCode=1;
