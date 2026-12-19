import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {national} from '../site/city2d-grid.js';

import {start,httpDriver,options,preview,execute,result,terminal,intent} from './isolated-lineage-reload-fixture.mjs';

async function chromeDriver(t,{base,token}){
 const {chromium}=createRequire(import.meta.url)('playwright');
 const b=await chromium.launch({executablePath:process.env.ISOLATED_CHROMIUM||'/usr/bin/chromium',headless:true,
  args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
 t.after(()=>b.close());
 const c=await b.newContext({serviceWorkers:'block',viewport:{width:390,height:844}});
 await c.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
 await c.addCookies([{name:'__Host-xile_session',value:token,url:base,secure:true,httpOnly:true,sameSite:'Strict'}]);
 const p=await c.newPage();
 return {
  async html(path){const r=await p.goto(base+path);return {http:r.status(),body:await p.content()};},
  async reload(){const r=await p.reload();return {http:r.status(),body:await p.content()};},
  api(path,data){return p.evaluate(async({path,data})=>{
   const r=await fetch(path,{cache:'no-store',method:data?'POST':'GET',
    headers:data?{'Content-Type':'application/json'}:{},body:data&&JSON.stringify(data)});
   return {http:r.status,link:r.headers.get('Link'),body:await r.json()};
  },{path,data})}
 };
}
(national?test:test.skip)('old HTML preview → one continued role → reload shows only result and old proof cannot execute again',async t=>{
 const f=await start(t),browser=process.env.LINEAGE_QA_CHROMIUM==='1',d=browser?await chromeDriver(t,f):await httpDriver(f);
 t.diagnostic(browser?'Chromium 390×844 with local-only routing':'Loopback HTTP only; actual Chromium reload requires LINEAGE_QA_CHROMIUM=1');
 const before=await d.html(options);assert.equal(before.http,200);assert.match(before.body,/本人新角色（第 3 代）/);
 const old=await d.api(preview);assert.equal(old.body.status,'preview-only');
 const saved={terminal,intent,basis:old.body.basis};
 const done=await d.api(execute,saved);assert.equal(done.http,201,JSON.stringify(done.body));assert.ok(done.link.includes(result));
 const first=await d.html(result),reloaded=await d.reload(result);
 for(const view of [first,reloaded]){assert.equal(view.http,200);assert.match(view.body,/角色接续结果/);}
 const newView=await d.html(options),sameView=await d.reload(options);
 for(const view of [newView,sameView]){
  assert.equal(view.http,200);assert.match(view.body,/这次接续已有回执/);
  assert.doesNotMatch(view.body,/当前可选：|本人新角色/);
  assert.match(view.body,/返回开放世界/);
 }
 const stale=await d.api(execute,saved);
 assert.equal(stale.http,409,JSON.stringify(stale.body));assert.notEqual(stale.body.status,'committed');
 f.verify();
});
