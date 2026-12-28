// Isolated real Chromium regression: successful server write followed by
// lost POST response and failed reconciliation GET. No external endpoint.
import assert from 'node:assert/strict';import {createRequire} from 'node:module';
import {addressInventoryPanel} from '../development/society/world63-address-inventory-control.mjs';
const require=createRequire(import.meta.url),{chromium}=require('playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const base='http://address-recovery.test',endpoint='/api/world/world63/owner-address-inventory';
const html='<!doctype html><meta charset="utf-8"><main><p id="message"></p><pre id="progress"></pre><button id="inspect">刷新</button><button id="start" disabled>登记</button><button id="pause" disabled>停止</button></main><script src="/panel.js" defer></script>';
const hash=n=>n.toString(16).padStart(64,'0');
async function scenario(panel,expectDisabled,failKind){
 const context=await browser.newContext(),page=await context.newPage();let gets=0,posts=0,writes=0,n=1;
 let state={ok:true,scope:'address-only',manifestSha:'a'.repeat(64),approved:true,scopeHomes:5743,groupCount:90,registered:5737,remaining:6,nextOffset:5696,blocker:null,inspectionHash:hash(n),assignmentWrites:0,legalVacancyVerified:0};
 const json=(r,z,status=200)=>r.fulfill({status,contentType:'application/json; charset=utf-8',body:JSON.stringify(z)});
 await page.route(base+'/**',async r=>{const u=new URL(r.request().url()),req=r.request();if(u.pathname==='/')return r.fulfill({contentType:'text/html; charset=utf-8',body:html});if(u.pathname==='/panel.js')return r.fulfill({contentType:'text/javascript; charset=utf-8',body:panel});if(u.pathname!==endpoint)return r.fulfill({status:404,body:''});
  if(req.method()==='GET'){gets++;if(gets===3){if(failKind==='network')return r.abort('failed');if(failKind==='malformed')return json(r,{ok:true,registered:state.registered});return json(r,{ok:false,code:'fixture-unavailable'},503)}return json(r,state)}
  posts++;const q=req.postDataJSON();assert.equal(q.op,'register-next-addresses');assert.equal(q.inspectionHash,state.inspectionHash);
  const k=Math.min(2,state.remaining);writes+=k;state={...state,registered:state.registered+k,remaining:state.remaining-k,nextOffset:state.remaining===k?null:state.nextOffset,inspectionHash:hash(++n)};
  if(posts===1)return r.abort('failed');return json(r,state);
 });
 await page.goto(base+'/');await page.waitForFunction(()=>!document.querySelector('#start').disabled);await page.click('#start');await page.waitForFunction(()=>document.querySelector('#pause').disabled);
 assert.equal(posts,1);assert.equal(writes,2);assert.equal(gets,3);assert.equal(state.registered,5739);
 assert.equal(await page.locator('#start').isDisabled(),expectDisabled,'unknown reconciliation must disable continuation');
 if(expectDisabled){assert.match(await page.locator('#progress').innerText(),/未经核验/);assert.match(await page.locator('#message').innerText(),/未核实/)}
 await page.click('#inspect');await page.waitForFunction(()=>!document.querySelector('#start').disabled);assert.match(await page.locator('#progress').innerText(),/5739/);
 await page.click('#start');await page.waitForFunction(()=>document.querySelector('#pause').disabled);
 assert.equal(posts,3);assert.equal(writes,6);assert.equal(gets,5);assert.equal(state.registered,5743);assert.match(await page.locator('#message').innerText(),/全部完成/);
 await context.close();return {failKind,expectDisabled,gets,posts,writes};
}
try{const results=[];for(const kind of ['network','malformed','503'])results.push(await scenario(addressInventoryPanel,true,kind));console.log(JSON.stringify({pass:true,execution:'real Chromium isolated response lost + failed reconcile',results,productionWrites:0}));}finally{await browser.close()}
