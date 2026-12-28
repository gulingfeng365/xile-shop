import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {guest,sandbox} from './preview.mjs';
import {create,act} from './model.mjs';
import {writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';

test('signed population panel shows occupied opening slots before any hiring and keeps the current ledger separate',
 {skip:!process.env.PLAYWRIGHT_MODULE||!process.env.STREET_CHROMIUM},async t=>{
 const {chromium}=await import(process.env.PLAYWRIGHT_MODULE);
 const env=sandbox(),{db}=env;
 t.after(()=>db.close());
 const {id,token}=await guest(db);
 const now=1700000000000,epochId='national-initial-world.formal.v2';
 db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify({now,format:2}));
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epochId,'initial-national-world',0,2,now-1000);
 const state=create(now);
 act(state,id,{type:'shop',firm:6,price:18});
 await env.XILE_DB.batch(writeState(env.XILE_DB,state,7));
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now+1000,rate:50,revision:2})}});
 const app=world63OwnerEntry({}),origin='https://opening.invalid';
 const source=readFileSync(new URL('../../site/city2d-formal-population-panel.js',import.meta.url),'utf8');
 const before=db.prepare('SELECT total_changes() n').get().n;
 const browser=await chromium.launch({executablePath:process.env.STREET_CHROMIUM,headless:true});
 t.after(()=>browser.close());
 for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:844}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
   const request=route.request(),url=new URL(request.url());
   if(url.origin!==origin)return route.abort();
   if(url.pathname==='/')return route.fulfill({contentType:'text/html;charset=utf-8',
     body:'<main></main><script type="module">import {mountFormalPopulationPanel} from "/panel.js";mountFormalPopulationPanel(document.querySelector("main"))</script>'});
   if(url.pathname==='/panel.js')return route.fulfill({contentType:'text/javascript;charset=utf-8',body:source});
   if(url.pathname!=='/api/world/world63/society'||request.method()!=='GET')return route.abort();
   const res=await app.fetch(new Request(url,{headers:{Cookie:'__Host-xile_session='+token,
    'X-Xile-Map-Mode':request.headers()['x-xile-map-mode']}}),env);
   return route.fulfill({status:res.status,body:await res.text(),contentType:'application/json'});
  });
  await page.goto(origin);
  await page.getByText('全国人口与编号查询',{exact:true}).click();
  await page.getByText('开局已有工作',{exact:true}).waitFor({timeout:5000});
  const n=await page.locator('dl').filter({hasText:'开局已有工作'}).innerText();
  assert.match(n,/11,791,445/);assert.match(n,/887,518/);
  await page.getByText('查看 12 个行业的开局就业和空缺').click();
  assert.equal(await page.locator('p').filter({hasText:/已就业 .* 人 · 空缺/}).count(),12);
  await page.getByLabel('人口编号',{exact:true}).fill('1');
  await page.getByText('查询编号',{exact:true}).click();
  await page.getByText(/开局模型单位/).waitFor({timeout:5000});
  assert.match(await page.locator('main').innerText(),/岗位任务 · 窗口办事员/);
  await page.getByLabel('按地区查询人口').selectOption({index:1});
  await page.getByText('本区开局就业模型').waitFor({timeout:5000});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);
  await page.close();
 }
 assert.equal(db.prepare('SELECT total_changes() n').get().n,before);
});
