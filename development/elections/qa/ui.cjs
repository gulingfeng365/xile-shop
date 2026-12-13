'use strict';
const {origin,sha,tokens,uids}=require('./env.cjs');
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
module.exports=async function({h,mode,pass,out,ballotCount,poll}){
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_BIN, args:['--no-sandbox','--disable-dev-shm-usage']});
 const failed=[],shown=[],postCodes=[],requests=[];
 const shot=async(p,id,all=true)=>{
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow: '+id);
  const file=mode+'-'+id+'.png';
  const b=await p.screenshot({fullPage:all,path:out+'/'+file,animations:'disabled'});
  shown.push({file,sha256:sha(b)});
 };
 const contextAs=async(ctx,who)=>{
  await ctx.clearCookies();
  if(who)await ctx.addCookies([{name:'__Host-xile_session',value:tokens[who],secure:true,httpOnly:true,url:origin+'/',sameSite:'Lax'}]);
 };
 const pageAs=async(who,width=390,drop=false)=>{
  const ctx=await browser.newContext({viewport:{width,height:width<600?844:810},hasTouch:width<600,isMobile:width<600,serviceWorkers:'block'});
  await contextAs(ctx,who);
  await ctx.route('**/*',async r=>{
   const q=r.request(),url=new URL(q.url()),headers=await q.allHeaders();
   if(url.origin!==origin){failed.push('external '+url.hostname);return r.abort()}
   const method=q.method();
   if(method==='POST'&&url.pathname!=='/api/elections'){failed.push('unwanted POST '+url.pathname);return r.abort()}
   try{
    requests.push(method+' '+url.pathname);
    const resp=await h.dispatch(q.url(),{headers,method,body:q.postDataBuffer()??undefined});
    const bytes=Buffer.from(await resp.arrayBuffer());
    if(method==='POST'){
     postCodes.push(resp.status);
     if(drop&&resp.status===201){drop=false;return r.abort('connectionreset')}
    }
    if(resp.status>=400&&!(method==='POST'&&resp.status===409))failed.push(q.url()+' '+resp.status);
    const outHeaders=Object.fromEntries(resp.headers);
    delete outHeaders['content-encoding'];delete outHeaders['content-length'];
    await r.fulfill({status:resp.status,headers:outHeaders,body:bytes});
   }catch(err){failed.push('offline dispatch '+err.message);await r.abort().catch(()=>{})}
  });
  const page=await ctx.newPage();page.setDefaultTimeout(5500);
  page.on('pageerror',e=>failed.push(e.message));return page;
 };
 const el='[data-election-id="audit2"]',confirmed=el+'[data-voted=true]';
 const wait=async p=>p.locator('#refresh-elections:enabled').waitFor();
 const open=async p=>{await p.goto(origin+'/elections');await wait(p)};
 const review=async(p,id='east')=>{
  await p.locator(el+' input[value='+id+']').check();
  await p.locator(el+' [data-review]').click();
  await p.locator('#vote-dialog[open]').waitFor();
  assert.equal(await p.innerText('#confirm-choice'),id==='east'?'东岸':'西岸');
 };
 try{
  const guest=await pageAs();
  await guest.goto(origin+'/city-hall');await guest.locator('#assembly-items li').first().waitFor();
  assert.equal(await guest.locator('#assembly-items li').count(),2);
  if(mode==='empty')await shot(guest,'city-hall');
  await guest.locator('main a[href="/elections"]').first().click();await wait(guest);
  assert.equal(await guest.locator('input[type=radio]').count(),0);
  if(mode!=='published'){
   assert.equal(await guest.locator('[data-election-id]').count(),0);
   assert.match(await guest.innerText('#election-status'),mode==='empty'?/暂无已公布的场次/:/投票服务未启用/);
   await shot(guest,'mobile');
   assert.equal(postCodes.length,0);
  }else{
   await guest.locator(el+'[data-stage=open]').waitFor();
   assert.equal(await guest.locator('[data-election-id=audit1] .result').count(),2);
   assert.equal(await guest.locator('[data-stage=open] .result').count(),0);
   assert.equal(await guest.locator('[data-stage=upcoming]').count(),1);
   assert.doesNotMatch(await guest.innerText('body'),/private1|offline-|qa-only-/);
   await shot(guest,'guest');
   const a=await pageAs('a',390,true),b=await pageAs('b',1160),c=await pageAs('c',360);
   await Promise.all([open(a),open(b),open(c)]);
   assert.equal(await c.locator('input[type=radio]').count(),0);assert.match(await c.innerText(el),/名册/);
   await shot(b,'desktop');await shot(a,'mobile');await review(a);
   await shot(a,'confirm',false);await a.locator('#cancel-vote').click();assert.equal(postCodes.length,0);
   await review(a);await contextAs(a.context(),'b');
   await a.locator('#confirm-vote').click();await wait(a);assert.deepEqual(postCodes,[409]);
   assert.equal(await ballotCount('audit2'),0);
   await contextAs(a.context(),'a');await open(a);await review(a);
   await a.locator('#confirm-vote').click();await a.locator(confirmed).waitFor();
   assert.match(await a.innerText('#election-status'),/无需再次提交/);
   assert.equal(await ballotCount('audit2'),1);
   await a.reload();await a.locator(confirmed).waitFor();
   assert.equal(await a.locator('input[type=radio]').count(),0);
   await b.locator('#refresh-elections').click();await wait(b);
   assert.match(await b.innerText(el),/已投 1 人/);
   await review(b,'west');await b.locator('#confirm-vote').click();await b.locator(confirmed).waitFor();
   assert.match(await b.innerText('#election-status'),/投票成功/);
   await shot(b,'voted');
   assert.deepEqual(postCodes,[409,201,201]);assert.equal(await ballotCount('audit2'),2);
   await guest.locator('#refresh-elections').click();await wait(guest);
   assert.match(await guest.innerText(el),/已投 2 人/);
   assert.equal(await guest.locator(el+' .result').count(),0);
   const state=await poll(undefined,'audit2');assert.equal(state.cast,2);assert.equal(state.hasVoted,false);
   const result=await guest.locator('[data-election-id=audit1] progress').evaluateAll(xs=>xs.map(x=>x.value));
   assert.deepEqual(result,(await poll(undefined,'audit1')).options.map(x=>x.votes));
   for(const p of [a,b,c,guest]){
    const stored=await p.evaluate(()=>JSON.stringify([localStorage,sessionStorage]));
    for(const forbidden of [...Object.values(uids),'voterTag','electionId','requestId','east','west'])assert.ok(!stored.includes(forbidden));
   }
   assert.ok(!requests.includes('POST /api/assembly'));
  }
  assert.deepEqual(failed,[]);
  pass(mode+' Chromium: city hall to elections, '+(mode==='published'?'eligibility, cancel, switched session, dropped receipt, two browsers, verified tally':'truthful empty state'),{chromium:browser.version(),postCodes,shown});
 }catch(err){console.error(failed,requests.slice(-16),postCodes);for(const [i,ctx] of browser.contexts().entries())await ctx.pages()[0]?.screenshot({path:out+'/failure'+i+'.png',fullPage:true}).catch(()=>{});throw err}
 finally{await browser.close()}
};
