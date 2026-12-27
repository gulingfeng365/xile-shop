// CITY_NATIONAL=1 node tools/xl32-g10-household-browser.mjs
// Private mobile test only. No server/listener, real identity or network.
import assert from 'node:assert/strict';
import {mkdtempSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {siteImports} from './world63-pop-site-imports.mjs';
import {chromium} from 'playwright';
import {protectedHouseholdExperience,householdExperiencePath} from '../development/society/world63-household-demand-experience.mjs';
import {householdTrial,nativeShift} from '../development/society/world63-household-demand-fixture.mjs';
import {approvedHouseholdOwner} from '../development/society/world63-household-demand-family.mjs';
import {openHouseholdDemand} from '../development/society/world63-household-demand-owner.mjs';

const html=`<!doctype html><html lang="zh-CN" data-nation="63">
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>喜乐 · 隔离家庭测试</title><style>
body{margin:auto;max-width:470px;padding:18px;color:#163b32;background:#faf6e9;font:16px/1.45 system-ui,sans-serif}
header,section{display:flex;align-items:center;justify-content:space-between;gap:6px}
header{color:#105846;font-weight:700;font-size:14px}h1{font-size:23px;margin:16px 0}
canvas{display:block;width:100%;border-radius:15px;background:#e6e3d4}
dl{display:grid;grid-template-columns:1fr 1fr;gap:12px}dl div{border-bottom:1px solid #c6c3ac;padding-bottom:8px}
dt{font-size:14px}dd{font-size:20px;font-weight:600;margin:1px 0}
button{color:white;background:#086553;border:0;border-radius:12px;padding:14px;font-size:17px;width:100%}
button:disabled{background:#526c62}small{color:#875018}#error{color:#992014}p{font-size:15px}
</style><header><span>镜湖市 · 合成家庭</span><small>本地隔离验收</small></header>
<section><h1 id="where">正在核对</h1><span id="distance"></span></section>
<canvas id="scene" width="600" height="400" aria-label="实际位置"></canvas>
<dl><div><dt>今日确认工资</dt><dd id="income"></dd></div><div><dt>本人背包</dt><dd id="food"></dd></div>
<div><dt>体力</dt><dd id="energy"></dd></div><div><dt>家庭待购餐人数</dt><dd id="needs"></dd></div></dl>
<p id="market"></p><button id="next" disabled>请稍等</button><p role="alert" id="error"></p>
<script src="/panel.js"></script></html>`;
export async function runMobile(){
 const panel=(await build({entryPoints:[fileURLToPath(new URL('./xl32-g10-household-panel.mjs',import.meta.url))],
  bundle:true,write:false,plugins:[siteImports],platform:'browser',format:'iife',target:'es2022'})).outputFiles[0].contents;
 const out=mkdtempSync(join(tmpdir(),'xl32-g10-mobile-'));
 const t=await householdTrial(),base='https://household.invalid';
 let owner=openHouseholdDemand(t,approvedHouseholdOwner),browser;
 const errors=[],steps=[];
 try{
  const executablePath=process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined);
  browser=await chromium.launch({headless:true,executablePath});
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
   const req=route.request(),url=req.url();
   try{
    if(url===base+'/')return route.fulfill({contentType:'text/html',body:html});
    if(url===base+'/panel.js')return route.fulfill({contentType:'text/javascript',body:Buffer.from(panel)});
    if(url===base+'/employment-fixture'&&req.method()==='POST'){
     assert.deepEqual(JSON.parse(req.postData()),{version:(await owner.view()).version});
     assert.equal(await nativeShift(t,owner),12);
     return route.fulfill({json:{ok:true}});
    }
    if(url!==base+householdExperiencePath)return route.abort();
    const gateway=protectedHouseholdExperience({enabled:true,origin:base,allowedUid:'synthetic-QA',
     authorize:async()=>'synthetic-QA',trial:owner});
    const response=await gateway(new Request(url,{method:req.method(),headers:await req.allHeaders(),
     body:req.method()==='POST'?req.postData():undefined}));
    return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:await response.text()});
   }catch(error){errors.push(error.message);return route.fulfill({status:409,json:{ok:false,code:'fixture-error'}})}
  });
  const ready=async prior=>{
   await page.waitForFunction(last=>document.body.dataset.phase==='failed'||
    (document.body.dataset.version&&document.body.dataset.version!==last),prior,{timeout:60000});
   const state=await page.evaluate(()=>({...document.body.dataset,...document.querySelector('canvas').dataset,
    width:document.documentElement.scrollWidth,alert:document.querySelector('[role=alert]').textContent}));
   assert.deepEqual(errors,[]);assert.equal(state.alert,'');assert.ok(state.width<=390);
   assert.equal(state.actors,['idle','consumed'].includes(state.phase)?'0':'1');
   return state;
  };
  await page.goto(base+'/');
  let v=await ready('');
  const recorded=new Set();
  for(let i=0;i<32;i++){
   const {phase,version}=v;
   steps.push(phase);
   if(v.room==='street'&&!recorded.has('street')){
    await page.screenshot({path:join(out,'street.png')});recorded.add('street');
    await page.reload();assert.deepEqual(await ready(''),v);
   }
   if(!recorded.has(phase)&&['commuting','at-work','at-counter','purchased','consumed'].includes(phase)){
    await page.screenshot({path:join(out,phase+'.png')});recorded.add(phase);
   }
   if(phase==='consumed')break;
   if(phase==='purchased'){
    t.reopen();owner=openHouseholdDemand(t,approvedHouseholdOwner);
    await page.reload();assert.deepEqual(await ready(''),v);
    assert.equal(await page.locator('#food').textContent(),'1 份');
   }
   if(['commuting','to-counter','returning'].includes(phase))t.elapse(phase==='to-counter'?12000:192000);
   await page.getByRole('button').tap();v=await ready(version);
  }
  assert.ok(recorded.has('street'));assert.equal(v.phase,'consumed');assert.ok(await page.getByRole('button').isDisabled());
  assert.equal(await page.locator('#income').textContent(),'12 联邦币');
  assert.equal(await page.locator('#food').textContent(),'0 份');
  assert.equal(await page.locator('#energy').textContent(),'95 / 100');
  assert.equal(await page.locator('#needs').textContent(),'3 人');
  const deposit=t.env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(t.actor).deposit;
  assert.equal(deposit,6);
  console.log(JSON.stringify({formal:false,viewport:[390,844],browser:browser.version(),version:v.version,
   states:steps,earned:12,energy:95,deposit,errors:errors.length,screenshots:out}));
 }finally{try{await browser?.close()}finally{t.close()}}
}
if(import.meta.main)await runMobile();
