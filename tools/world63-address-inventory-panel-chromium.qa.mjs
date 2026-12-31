// Real local Chromium execution of exact owner panel JS. Synthetic isolated
// HTTP fixture only, not a production owner session or D1 mutation.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {addressInventoryPanel} from '../development/society/world63-address-inventory-control.mjs';
const require=createRequire(import.meta.url);const {chromium}=require('playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const html='<!doctype html><meta charset="utf-8"><main><p id="message"></p><pre id="progress"></pre><button id="inspect">刷新</button><button id="start" disabled>登记</button><button id="pause" disabled>停止</button></main><script src="/panel.js" defer></script>';
const base='http://address-panel.test',endpoint='/api/world/world63/owner-address-inventory';
const manifest='a'.repeat(64),hash=n=>n.toString(16).padStart(64,'0');
async function setup(mode,{registered=5737,approved=true,offset=5696}={}){
 const context=await browser.newContext(),page=await context.newPage();let gets=0,posts=0,writes=0,serial=1,pending=null;
 let state={ok:true,scope:'address-only',manifestSha:manifest,approved,scopeHomes:5743,groupCount:90,registered,remaining:5743-registered,nextOffset:offset,blocker:null,inspectionHash:hash(serial),assignmentWrites:0,legalVacancyVerified:0};
 let gateResolve=null;const gate=new Promise(r=>{gateResolve=r});
 const update=z=>{state={...state,...z,inspectionHash:hash(++serial)};return {...state}};
 const json=(route,body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
 await page.route(base+'/**',async route=>{
  const u=new URL(route.request().url()),req=route.request();
  if(u.pathname==='/')return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
  if(u.pathname==='/panel.js')return route.fulfill({contentType:'text/javascript; charset=utf-8',body:addressInventoryPanel});
  if(u.pathname!==endpoint)return route.fulfill({status:404,body:''});
  if(req.method()==='GET'){gets++;return json(route,state)}
  posts++;const q=req.postDataJSON();assert.equal(q.inspectionHash,state.inspectionHash,'server still independently verifies exact inspection');
  if(q.op==='activate-address-only'){assert.equal(state.approved,false);return json(route,update({approved:true}))}
  assert.equal(q.op,'register-next-addresses');assert.equal(state.approved,true);
  if(mode==='stale'&&posts===2)return json(route,{ok:false,code:'inspection-changed'},409);
  if(mode==='network'&&posts===1)return route.abort('failed');
  if(mode==='pause'&&posts===1){pending=true;await gate}
  if(mode==='no-progress'&&posts===1)return json(route,update({}));
  if(mode==='wrong-increment'&&posts===1)return json(route,{...state,registered:state.registered+3,remaining:state.remaining-3,inspectionHash:hash(serial+1)});
  if(mode==='wrong-group'&&posts===1)return json(route,{...state,registered:state.registered+1,remaining:state.remaining-1,nextOffset:state.nextOffset-64,inspectionHash:hash(serial+1)});
  if(mode==='wrong-scope'&&posts===1)return json(route,{...state,manifestSha:'b'.repeat(64),registered:state.registered+1,remaining:state.remaining-1,inspectionHash:hash(serial+1)});
  if(mode==='same-hash'&&posts===1)return json(route,{...state,registered:state.registered+1,remaining:state.remaining-1});
  const added=Math.min(2,state.remaining);writes+=added;
  const remain=state.remaining-added,blocker=mode==='activate'&&posts===3?'fixture-world-changed':null;
  const next=update({registered:state.registered+added,remaining:remain,nextOffset:remain===0?null:state.nextOffset,blocker});if(mode==='response-lost'&&posts===1)return route.abort('failed');return json(route,next);
 });
 await page.goto(base+'/');await page.waitForFunction(()=>!document.querySelector('#start').disabled);
 return {page,context,read:()=>({gets,posts,writes,state,pending}),release:gateResolve};
}
async function done(f){await f.page.waitForFunction(()=>document.querySelector('#pause').disabled);return f.read()}
try{
 let f=await setup('normal');await f.page.click('#start');let v=await done(f);
 assert.equal(v.gets,2);assert.equal(v.posts,3);assert.equal(v.writes,6);assert.equal(v.state.remaining,0);assert.match(await f.page.locator('#message').innerText(),/全部完成/);await f.context.close();
 f=await setup('activate',{registered:0,approved:false,offset:0});await f.page.click('#start');v=await done(f);assert.equal(v.gets,3);assert.equal(v.posts,3);assert.equal(v.writes,4);assert.equal(v.state.approved,true);assert.match(await f.page.locator('#message').innerText(),/已停止/);await f.context.close();
 for(const mode of ['stale','network','no-progress','wrong-increment','wrong-group','wrong-scope','same-hash']){
  f=await setup(mode);await f.page.click('#start');v=await done(f);assert.equal(v.gets,3,mode);assert.equal(v.posts,mode==='stale'?2:1,mode);assert.equal(v.writes,mode==='stale'?2:0,mode);assert.match(await f.page.locator('#message').innerText(),/停止|刷新/,mode);await f.context.close();
 }
 f=await setup('pause');await f.page.click('#start');for(let i=0;i<100&&!f.read().pending;i++)await new Promise(r=>setTimeout(r,10));assert.equal(f.read().pending,true);await f.page.click('#pause');f.release();v=await done(f);assert.equal(v.gets,3);assert.equal(v.posts,1);assert.equal(v.writes,2);assert.match(await f.page.locator('#message').innerText(),/最后一批回执已核对/);await f.page.click('#start');v=await done(f);assert.equal(v.gets,4);assert.equal(v.posts,3);assert.equal(v.writes,6);assert.equal(v.state.remaining,0);await f.context.close();
 f=await setup('response-lost');await f.page.click('#start');v=await done(f);assert.equal(v.posts,1);assert.equal(v.writes,2);assert.equal(v.gets,3);assert.equal(v.state.registered,5739);await f.page.reload();await f.page.waitForFunction(()=>!document.querySelector('#start').disabled);await f.page.click('#start');v=await done(f);assert.equal(v.gets,5);assert.equal(v.posts,3);assert.equal(v.writes,6);assert.equal(v.state.remaining,0);await f.context.close();
 console.log(JSON.stringify({pass:true,execution:'actual local Chromium synthetic HTTP owner fixture',normal:{gets:2,posts:3,writes:6},activate:true,denials:7,pauseAfterInflight:true,explicitPauseResume:true,responseLostReloadResume:true,reconcileReadOnly:true,noBlindRetry:true,productionWrites:0}));
}finally{await browser.close()}
