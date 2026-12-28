// Actual local Chromium, isolated formal/preview snapshot and actual housing
// render block; no calls to any production endpoint, account, wallet or DB.
import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';
const source=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8');
const calendar=readFileSync(new URL('../site/city2d-world-calendar.js',import.meta.url),'utf8');
function extractHousing(s){const i=s.indexOf('const roomInfo=home=>'),e=s.indexOf('const careStatus=',i);assert(i>=0&&e>i);return s.slice(i,e)}
function extractCalendar(s){const a=s.indexOf('export function readPublicClock'),b=s.indexOf('export function clockAnchorAccepted',a),c=s.indexOf('export function homeLeaseTiming('),d=s.indexOf('export function homeLeaseTimingText(',c);assert(a>=0&&b>a&&c>=0&&d>c);const stop=s.indexOf('\n}',d)+2;return ('const shiftMs=4*3600000;\n'+s.slice(a,b)+s.slice(c,stop)).replaceAll('export function','function')}
const clock=extractCalendar(calendar);
const require=createRequire(import.meta.url),{chromium}=require('playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const scope='a'.repeat(64);
const snapshot=extra=>({preview:false,tick:10,paused:false,account:{deposit:10000},occupied:[],visualReturnScope:scope,me:{energy:100},trafficClock:{worldMs:10*4*3600000,paused:false,rate:50},...extra});
const validMarket={revision:7,quotes:[[0,57,6000],[1,70,7000]],sale:null};
async function create(block,{data=snapshot(),formal=true,scopeValue=scope}={}){
 const context=await browser.newContext(),page=await context.newPage();
 await page.setContent('<!doctype html><meta charset="utf-8"><main id="body"></main>');
 await page.evaluate(({block,clock,data,formal,scopeValue})=>{
  const body=document.querySelector('#body'),calls=[],trips=[],actions=[];
  const cityNames=['测试市'],towns=[0],wards=[{city:0,name:'测试公寓A'},{city:0,name:'测试公寓B'}],apartment=unit=>({unit,city:0,name:wards[unit]?.name}),unitAt=home=>({name:home.name,floor:4,room:401,capacity:10});
  const el=(p,t,text='')=>{const n=document.createElement(t);n.textContent=String(text);p.append(n);return n},card=(t,sub)=>{const n=el(body,'article');el(n,'h3',t);el(n,'p',sub||'');return n};
  const button=(p,t,fn,disabled=false)=>{const n=el(p,'button',t);n.disabled=!!disabled;n.onclick=fn;return n};
  const helpers=new Function(clock+'\nreturn {homeLeaseTiming,homeLeaseTimingText}')();
  const ctx={body,row:body,data,me:data.me,city:0,cityNames,towns,wards,apartment,unitAt,el,card,button,...helpers,world63OwnerPlay:formal,visualReturnScope:scopeValue,work:null,currentListing:null,dialog:{close(){}},travel:h=>trips.push(h),action:(p,label,op,args,disabled)=>button(p,label,()=>actions.push({op,args}),disabled),sync:async arg=>{calls.push(arg)}};
  const render=new Function('ctx','with(ctx){'+block+'}');window.fixture={calls,trips,actions,ctx,set(next,scope2){ctx.data=next;ctx.me=next.me;ctx.visualReturnScope=scope2;body.replaceChildren();render(ctx)}};
  window.fixture.set(data,scopeValue);
 },{block,clock,data,formal,scopeValue});
 return {context,page,calls:()=>page.evaluate(()=>window.fixture.calls),trips:()=>page.evaluate(()=>window.fixture.trips),text:()=>page.locator('#body').innerText(),close:()=>context.close()};
}
const nothing=async f=>{assert.equal((await f.calls()).length,0);assert.equal(await f.page.getByRole('button',{name:/租住七天|租七天|购买|售回/}).count(),0);assert.doesNotMatch(await f.text(),/本市暂无空房|本市暂无可租房源/)};
async function run(block,currency,label){
 let f=await create(block);assert.match(await f.text(),/正式租售报价暂未核实/);await nothing(f);await f.close();
 f=await create(block,{data:snapshot({occupied:undefined})});assert.match(await f.text(),/报价暂未核实/);await nothing(f);await f.close();
 for(const broken of [{revision:7,sale:null},{revision:7,quotes:[[0,'57',6000]],sale:null},{revision:7,quotes:[[900,57,6000]],sale:null}]){
  f=await create(block,{data:snapshot({homeMarket:broken})});await nothing(f);await f.close();
 }
 f=await create(block,{data:snapshot({homeMarket:validMarket,visualReturnScope:'b'.repeat(64)})});await nothing(f);await f.close();
 f=await create(block,{data:snapshot({homeMarket:validMarket})});
 await f.page.getByRole('button',{name:'租七天 57 '+currency}).click();assert.deepEqual(await f.calls(),[]);
 await f.page.getByRole('button',{name:'确认租住七天'}).click();assert.deepEqual(await f.calls(),[{type:'homeMarket',op:'rent',unit:0,price:57,revision:7,scope}]);await f.close();
 f=await create(block,{data:snapshot({homeMarket:validMarket})});await f.page.getByRole('button',{name:'购买 6000 '+currency}).click();assert.deepEqual(await f.calls(),[]);
 await f.page.getByRole('button',{name:'确认购入'}).click();assert.deepEqual(await f.calls(),[{type:'homeMarket',op:'buy',unit:0,price:6000,revision:7,scope}]);await f.close();
 const ownedMarket={revision:7,quotes:[],sale:{unit:0,serial:7,price:5400}};
 f=await create(block,{data:snapshot({me:{homeTitle:{unit:0,serial:7}},homeMarket:ownedMarket})});await f.page.getByRole('button',{name:'售回 5400 '+currency}).click();assert.deepEqual(await f.calls(),[]);
 await f.page.getByRole('button',{name:'确认售回'}).click();assert.deepEqual(await f.calls(),[{type:'homeMarket',op:'sell',unit:0,price:5400,revision:7,scope,serial:7}]);await f.close();
 f=await create(block,{data:snapshot({homeMarket:{revision:7,quotes:[],sale:null}})});assert.match(await f.text(),/本市暂无空房/);assert.equal((await f.calls()).length,0);await f.close();
 f=await create(block,{data:snapshot({preview:true}),formal:false,scopeValue:null});
 await f.page.getByRole('button',{name:'租住七天',exact:true}).click();assert.deepEqual(await f.calls(),[{type:'lease',unit:0}]);await f.close();
 f=await create(block,{data:snapshot({me:{energy:50,lease:{unit:0,until:11}}})});assert.match(await f.text(),/原有租约 · 1楼入口/);await f.page.getByRole('button',{name:'回公寓'}).click();assert.equal((await f.trips())[0].kind,'rented-apartment');assert.equal((await f.calls()).length,0);await f.close();
 f=await create(block,{data:snapshot({me:{lease:{unit:0,until:9}}})});assert.match(await f.text(),/原租约已到期/);await nothing(f);assert.equal(await f.page.getByRole('button',{name:'回公寓'}).count(),0);await f.close();
 f=await create(block,{data:snapshot({trafficClock:null,me:{lease:{unit:0,until:11}}})});assert.match(await f.text(),/租期暂未核实/);await nothing(f);assert.equal(await f.page.getByRole('button',{name:'回公寓'}).count(),0);await f.close();
 f=await create(block,{data:snapshot({me:{homeTitle:{unit:0,serial:7}}})});assert.match(await f.text(),/本人现有住房登记/);await f.page.getByRole('button',{name:'回公寓'}).click();assert.equal((await f.trips())[0].kind,'rented-apartment');assert.equal(await f.page.getByRole('button',{name:/售回/}).count(),0);assert.equal((await f.calls()).length,0);await f.close();
 f=await create(block,{data:snapshot({homeMarket:validMarket})});await f.page.getByRole('button',{name:'租七天 57 '+currency}).click();
 await f.page.evaluate(({next,scope})=>{window.oldConfirm=[...document.querySelectorAll('button')].find(b=>b.textContent==='确认租住七天');window.fixture.set(next,scope);window.oldConfirm.click()},{next:snapshot(),scope});
 assert.equal((await f.calls()).length,0);await nothing(f);assert.equal(await f.page.getByRole('button',{name:'确认租住七天'}).count(),0);
 await f.page.evaluate(({next,scope})=>window.fixture.set(next,scope),{next:snapshot({homeMarket:validMarket}),scope});assert.equal(await f.page.getByRole('button',{name:'确认租住七天'}).count(),0);assert.equal((await f.calls()).length,0);await f.close();
 console.log(JSON.stringify({pass:true,label,formalMissingBlocked:true,missingOccupiedBlocked:true,malformedQuotesBlocked:3,mismatchedScopeBlocked:true,realRentPurchaseSaleConfirmedOnce:true,knownEmptyDistinguished:true,previewLegacyPreserved:true,validLeaseReturnPreserved:true,expiredAndUnknownLeaseDenied:true,ownedReturnReadOnly:true,staleConfirmationDetached:true,productionWrites:0}));
}
try{await run(extractHousing(source),'元','canonical candidate');}finally{await browser.close()}
