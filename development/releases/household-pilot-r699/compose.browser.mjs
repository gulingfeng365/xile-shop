// Run with Playwright and optional XILE_CHROMIUM. No listening server, storage or real account.
import assert from 'node:assert/strict';
import {hook,assets,unpack,manifest} from './compose.fixture.mjs';
const {chromium}=await import(process.env.XILE_PLAYWRIGHT_MODULE??'playwright');
const origin='http://127.0.0.1:18139';
const html=`<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">
 <meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'self';connect-src 'self'">
 <body data-world63-pop-household-pilot="1"><dialog><main></main></dialog><script type="module" src="/mount.mjs"></script>`;
const source=`
 const world63OwnerPlay=true,popPilotQuery=new URLSearchParams(location.search);
 const dialog=document.querySelector('dialog'),root=document.querySelector('main');
 let sceneWakePending=false,sceneAsleep=false,sessionRejected=false,visualReturnScope,data;
 const roleGeneration=d=>d.me.generation;
 const read=window.fetch.bind(window);
 window.held=[];
 window.fetch=async(...args)=>{
  const wait=window.hold,res=await read(...args);
  if(!wait)return res;
  const reply=await res.json();
  return new Promise(done=>held.push(()=>done(Response.json(reply,{status:res.status}))));
 };
 ${hook}
 window.renderTrial=()=>{const box=document.createElement('div');root.replaceChildren(box);appendHouseholdPilot(box)};
 window.owner=(name='a',cid=name,generation=1)=>{
  visualReturnScope=name.repeat(64);
  data={readOnly:true,preview:false,visualReturnScope,me:{cid,generation}};
  renderTrial();
 };
 window.background=hidden=>{
  Object.defineProperty(document,'hidden',{configurable:true,value:hidden});
  document.dispatchEvent(new Event('visibilitychange'));
 };
 dialog.showModal();owner();`;
const panel=unpack(assets['/city2d-household-pilot.js']);
const browser=await chromium.launch({headless:true,executablePath:process.env.XILE_CHROMIUM||undefined});
try{
 for(const [width,height] of [[320,568],[390,844]]){
  const context=await browser.newContext({viewport:{width,height},serviceWorkers:'block'}),seen=[],errors=[];
  let status=200;
  try{
   await context.route('**/*',async route=>{
    const request=route.request(),u=new URL(request.url());
    const reject=()=>{errors.push('unexpected request');return route.abort()};
    if(u.origin!==origin)return reject();
    if(u.pathname===manifest.route){
     if(!['GET','POST'].includes(request.method())||u.search||request.headers()['x-xile-map-mode']!=='national-63')return reject();
     const command=request.method()==='POST'?request.postDataJSON():null;
     if(command&&command.operation!=='counter')return reject();
     seen.push(request.method());
     return route.fulfill({status,json:status!==200?{ok:false}:{ok:true,formal:false,scope:'isolated-world63-household-demand-v1',
      version:command?command.expectedVersion+1:seen.length+36,operation:command?.operation,householdRevision:1,lifecycleRevision:2,
      journey:{phase:'at-work',walkedMetres:3,crossedDoors:1},offers:[{kind:'shop',price:18,stock:4}],next:'counter',
      paidIncomeToday:12,paidForFoodToday:0,meals:0,energy:80,housing:{people:4,capacity:6},needs:{food:{needed:4}}}});
    }
    if(request.method()!=='GET')return reject();
    if(u.pathname==='/open-world')return route.fulfill({contentType:'text/html;charset=utf-8',body:html});
    if(['/mount.mjs','/city2d-household-pilot.js'].includes(u.pathname))
     return route.fulfill({contentType:'text/javascript;charset=utf-8',body:u.pathname==='/mount.mjs'?source:panel});
    return reject();
   });
   const page=await context.newPage();page.setDefaultTimeout(7500);page.on('pageerror',e=>errors.push(e.message));
   const ready=async n=>{
    await page.locator('[data-household-pilot][data-version="'+(n+36)+'"]').waitFor();
    assert.equal(await page.locator('[data-household-pilot]').count(),1);
    assert.equal(seen.length,n);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   };
   const absent=()=>page.locator('[data-household-pilot]').waitFor({state:'detached'});
   const held=()=>page.waitForFunction(()=>window.held.length===1);
   const release=()=>page.evaluate(()=>{window.hold=false;window.held.shift()()});
   await page.goto(origin+manifest.website);await ready(1);
   await page.evaluate(()=>{for(let i=0;i<12;i++)window.renderTrial()});await ready(1);
   status=401;await page.evaluate(()=>{window.hold=true;window.owner('b')});await held();
   status=200;await page.evaluate(()=>{window.hold=false;window.owner('c')});await ready(3);await release();await ready(3);
   await page.evaluate(()=>window.background(true));await absent();
   await page.evaluate(()=>{window.background(false);window.renderTrial()});await absent();
   await page.evaluate(()=>window.owner('c'));await ready(4);
   await page.evaluate(()=>document.querySelector('main').replaceChildren());await absent();
   await page.evaluate(()=>window.renderTrial());await ready(5);
   await page.evaluate(()=>{window.hold=true});await page.locator('[data-household-action]').click();await held();
   await page.evaluate(()=>{window.hold=false;const d=document.querySelector('dialog');d.close();d.showModal();window.owner('d')});
   await ready(7);await release();await ready(7);
   status=401;await page.evaluate(()=>window.owner('d','new',2));await absent();
   await page.evaluate(()=>window.renderTrial());await absent();
   assert.deepEqual(seen,['GET','GET','GET','GET','GET','POST','GET','GET']);assert.deepEqual(errors,[]);
   console.log(JSON.stringify({width,height,version:browser.version(),redraws:12,synthetic:seen,external:0,late401:true,latePost:true}));
  }finally{await context.close()}
 }
}finally{await browser.close()}
