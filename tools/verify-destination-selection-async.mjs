import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const city=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
function take(a,b){
 const start=city.indexOf(a),end=city.indexOf(b,start);
 assert.ok(start>=0&&end>start,[a,b].join(' .. '));return city.slice(start,end)
}
const install=take('function installDestinationSearch()','const resetDestinationSearch=');
const actualMode=take('function formalFinderMode(', 'function allowedFormalFinderRoad(');
const openEntry=take('function openDestinationFinder(', "  if($('roadGuide')");
const epoch=city.match(/^let finderOpenSerial=0;$/m)?.[0]??'';
// Production Finder control/selection, radio mode, and opening generation
// code; a small fake catalogue provides deterministic delayed district/door
// data. Navigation is a spy on the existing current() contract before
// any authoritative bookmark or route action. No actual account or server.
const html=`<!doctype html><html><meta charset="utf-8"><meta name=viewport content="width=device-width,initial-scale=1"><style>button,input{min-height:44px}dialog{max-width:90vw}label{display:block}</style>
<button id="finder">找地点</button><dialog id="travel"><p id="tripIntro"></p><div id="destinationModes">
<label><input type="radio" name="mode" id="autoPublicTrip" checked>公交优先</label><label><input type="radio" name="mode" id="walkTrip">只步行</label><label hidden><input type="radio" name="mode" id="navigate"></label><label hidden><input type="radio" name="mode" id="motorwayMode"></label></div>
<div id="lines"></div><form method="dialog"><button>关闭查找</button></form></dialog><script>
const $=id=>document.getElementById(id);
const world63OwnerPlay=true,world={},cross=null;
let x=0,y=0,finderLine=null,refreshFinderBusLookup=null,xuelinFinderQuery=null;
let doorA=[],doorB=[],navPending=[],calls=[],arrivals=[],ruralPending=[],ruralReady=false,valid=true,holdNavigation=false,reopened=false;
const near=[100,200];
const A={key:'door:a',name:'甲住宅',detail:'原门牌甲',measured:'A',near,current:()=>valid,resolveMeasured:()=>new Promise(r=>doorA.push(r))};
const B={key:'door:b',name:'乙住宅',detail:'原门牌乙',measured:'B',near,resolveMeasured:()=>new Promise(r=>doorB.push(r))};
const R={key:'rural:physical',name:'丙住宅',detail:'原民居入口',ruralVisitPhysical:true,near};
const E={key:'expansion:physical',name:'丁住宅',detail:'正式扩建入口',expansionPhysical:true,near:[110,220]};
const catalogue=[A,B,R,E];
const button=(name,run)=>{const b=document.createElement('button');b.textContent=name;b.onclick=run;return b};
const indoor=()=>false,indoorFinderReadOnly=()=>false,blockIndoorFinderRoute=()=>false,allowedFormalFinderRoad=()=>true;
const regionalBus={requestFinder(){},finderStatus:()=>null},campusFederalValidation=regionalBus;
const xuelinFinderState=()=>null,apricotLocal={requestFinderStop:()=>null,owns:()=>false};
const requestCampusFinder=()=>{},destinationSearchTerm=s=>s.trim(),numberedQuery=()=>null,destinationEntries=()=>catalogue;
const nearestSeat=()=>0,finderWorldPoint=()=>[x,y],searchDestinations=(rows,term)=>rows.filter(r=>r.name.includes(term));
const distinguishMapDoors=rows=>rows,cityNames=['隔离城'],isXuelinFinderStop=()=>false;
const destinationAreas=[],destinationSurveyCells=function*(){},width=840,originY=n=>n*840,column=()=>0,row=()=>0;
const regionalDirectory=()=>({box:document.createElement('div'),reset(){}}),cityBusDirectory=()=>[],routeIndexPanel=()=>document.createElement('div');
const unreachableDestinationCaption=()=> '不可达';
const finderEntrance=entry=>({name:entry.name,point:entry.near});
const selectFormalDestination=(name,p)=>{arrivals.push({name,point:p});$('travel').close()};
function deferRuralRoute(name,u,v,action){if(ruralReady)return false;ruralPending.push(()=>{ruralReady=true;action()});return true}
const rebuilt={measuredKey:()=>false,search:async()=>[],navigate:async(id,mode,current)=>{
 calls.push({id,mode,allowed:current()});
 if(holdNavigation){await new Promise(r=>navPending.push(r))}
 if(!current())return false;
 arrivals.push({id,mode});$('travel').close();return true;
}};
${epoch}
${actualMode}
${install}
${openEntry}
 if(!finder.open)finder.showModal();
}
const reset=installDestinationSearch();
$('finder').onclick=()=>{openDestinationFinder();if(!reopened)reset('住宅');reopened=true};
// Deliberately retain identical query before the new open's deferred reset,
// as the real Finder defers resetDestinationSearch via setTimeout(0).
window.test={state:()=>({calls,arrivals,A:doorA.length,B:doorB.length,R:ruralPending.length,nav:navPending.length,open:$('travel').open,mode:formalFinderMode($)}),
 resolveA:(ok=true)=>doorA.shift()(ok?{}:null),resolveB:(ok=false)=>doorB.shift()(ok?{}:null),resolveR:()=>ruralPending.shift()(),
 resolveNav:()=>navPending.shift()(),hold:()=>holdNavigation=true,invalidate:()=>valid=false};
</script>`;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,total=0;
for(const viewport of [{width:360,height:780},{width:390,height:844}]){
 const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:2});const p=await context.newPage();p.setDefaultTimeout(6000);
 const errors=[];p.on('pageerror',e=>errors.push(String(e)));
 await p.route('**/*',r=>r.request().url()==='https://isolated.test/map'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.abort());
 const state=()=>p.evaluate(()=>test.state());
 const cmd=(fn,...args)=>p.evaluate(([fn,args])=>test[fn](...args),[fn,args]);
 const tap=key=>p.locator(`button[data-destination="${key}"]`).tap();
 const check=async(calls=[],arrivals=[])=>{const q=await state();assert.deepEqual(q.calls.map(x=>x.id),calls);assert.deepEqual(q.arrivals.map(x=>x.id??x.name),arrivals);assert.deepEqual(errors,[])};
 const begin=async()=>{errors.length=0;await p.goto('https://isolated.test/map');await p.locator('#finder').tap();await p.locator('button[data-destination="door:a"]').waitFor()};
 const cases=[
 ['real Chinese IME Enter confirms text, only a later ordinary Enter selects',async()=>{
  await begin();const input=p.locator('#findMapDestination');await input.fill('');await input.tap();
  await p.evaluate(()=>{window.imeKeys=[];document.querySelector('#findMapDestination').addEventListener('keydown',e=>{if(e.key==='Enter')imeKeys.push({trusted:e.isTrusted,composing:e.isComposing,prevented:e.defaultPrevented})})});
  const cdp=await context.newCDPSession(p);
  await cdp.send('Input.imeSetComposition',{text:'甲住宅',selectionStart:3,selectionEnd:3});
  await p.locator('button[data-destination="door:a"]').waitFor();
  assert.equal(await p.locator('#destinationSearchResults button[data-destination]').count(),1);
  await p.keyboard.press('Enter');
  const composing=await p.evaluate(()=>imeKeys.at(-1));
  assert.equal(composing.trusted,true);assert.equal(composing.composing,true);
  assert.equal((await state()).A,0,'real composing Enter must not select a route');assert.equal(composing.prevented,false);
  await cdp.send('Input.insertText',{text:'甲住宅'});assert.equal((await state()).A,0);
  await p.keyboard.press('Enter');
  const explicit=await p.evaluate(()=>imeKeys.at(-1));assert.equal(explicit.trusted,true);assert.equal(explicit.composing,false);assert.equal(explicit.prevented,true);
  assert.equal((await state()).A,1);await cmd('resolveA');await check(['A'],['A']);await cdp.detach();
 }],
 ['new B failed does not revive old A address',async()=>{await begin();await tap('door:a');await tap('door:b');await cmd('resolveB');await cmd('resolveA');await check()}],
 ['new valid B chooses only correct B',async()=>{await begin();await tap('door:a');await tap('door:b');await cmd('resolveB',true);await cmd('resolveA');await check(['B'],['B'])}],
 ['latest same A selection is the only accepted result',async()=>{await begin();await tap('door:a');await tap('door:a');await cmd('resolveA');await check();await cmd('resolveA');await check(['A'],['A'])}],
 ['mode change away and back revokes old selection',async()=>{await begin();await tap('door:a');await p.locator('#walkTrip').tap();await p.locator('#autoPublicTrip').tap();await cmd('resolveA');await check()}],
 ['closed Finder prevents late address selection',async()=>{await begin();await tap('door:a');await p.getByRole('button',{name:'关闭查找'}).tap();await cmd('resolveA');await check()}],
 ['close and reopen same query before deferred reset invalidates previous open',async()=>{await begin();await tap('door:a');await p.getByRole('button',{name:'关闭查找'}).tap();await p.locator('#finder').tap();await cmd('resolveA');await check()}],
 ['old rural tile callback cannot override later failed B',async()=>{await begin();await tap('rural:physical');await tap('door:b');await cmd('resolveB');await cmd('resolveR');await check()}],
 ['old expansion tile callback cannot override later failed B',async()=>{await begin();await tap('expansion:physical');await tap('door:b');await cmd('resolveB');await cmd('resolveR');await check()}],
 ['valid single expansion callback retains original point',async()=>{await begin();await tap('expansion:physical');await cmd('resolveR');await check([],['丁住宅']);assert.deepEqual((await state()).arrivals[0].point,[110,220])}],
 ['valid single rural callback retains original actual point',async()=>{await begin();await tap('rural:physical');await cmd('resolveR');await check([],['丙住宅']);assert.deepEqual((await state()).arrivals[0].point,[100,200])}],
 ['older in-flight navigation current guard revoked by new B',async()=>{await begin();await cmd('hold');await tap('door:a');await cmd('resolveA');await tap('door:b');await cmd('resolveB');await cmd('resolveNav');await check(['A'],[])}],
 ['scope/current guard still rejects changed legitimate address',async()=>{await begin();await tap('door:a');await cmd('invalidate');await cmd('resolveA');await check()}],
 ['query change still rejects late measured result',async()=>{await begin();await tap('door:a');await p.locator('#findMapDestination').fill('乙住宅');await cmd('resolveA');await check()}]
 ];
 for(const [name,run] of cases){total++;try{await run();pass++;console.log('PASS',viewport.width,name)}catch(e){console.log('FAIL',viewport.width,name,String(e),errors.join(';'))}}
 await context.close();
}
console.log('Chromium',browser.version(),pass+'/'+total);
await browser.close();if(pass!==total)process.exitCode=1;
