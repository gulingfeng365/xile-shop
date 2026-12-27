// CITY_NATIONAL=1 node tools/xl32-g10-household-week-browser.mjs [--interactive] [--limited]
// Disposable Chromium contexts. No HTTP listener, remote page, cookies,
// player data, production binding or edits to the original household host.
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {siteImports} from './world63-pop-site-imports.mjs';
import {chromium} from 'playwright';
import {householdAssetPath,householdBodyMarker,householdHook,integrateHouseholdHost} from './xl32-g10-household-host.mjs';
import {createHouseholdWeekTrial} from './xl32-g10-household-week-trial.mjs';

const origin='https://household.invalid',url=origin+'/open-world?pop-household-pilot=1';
const root='[data-household-week="local"]';
const mount=`const world63OwnerPlay=document.body.hasAttribute('data-world63-owner-play'),
 dialog=document.querySelector('#society'),popPilotQuery=new URLSearchParams(location.search);
 let sessionRejected=false;
 ${householdHook}
 function show(){
  const host=document.createElement('div');
  document.querySelector('#root').replaceChildren(host);
  if(!dialog.open)dialog.showModal();
  appendHouseholdPilot(host);
 }
 window.reopenLocalPanel=show;show();`;
const html=admitted=>`<!doctype html><html lang="zh-CN" data-nation="63"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>喜乐 · 本机家庭生活</title>
<style>body{background:#daebd6;margin:0}dialog{padding:0;border:0;background:#f6f4e9;color:#294837;
 width:min(428px,calc(100vw - 16px));max-width:100%;max-height:calc(100dvh - 16px);border-radius:18px}
 dialog::backdrop{background:#193c32aa}#root{height:auto;min-height:60px}</style></head>
<body data-world63-owner-play="1" ${admitted?householdBodyMarker+' data-local-week="1"':''}>
<dialog id="society" aria-label="生活"><div id="root"></div></dialog><script src="/mount.js"></script></body></html>`;

export async function runWeekBrowser({interactive=false,limitedFunds=false}={}){
 assert.equal(process.env.CITY_NATIONAL,'1','请先设置 CITY_NATIONAL=1');
 const original=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8');
 assert.ok(integrateHouseholdHost(original).includes(householdHook));
 const compiled=await build({entryPoints:[fileURLToPath(new URL('./xl32-g10-household-week-entry.mjs',import.meta.url))],
  platform:'browser',format:'esm',target:'es2022',bundle:true,write:false,plugins:[siteImports],metafile:true});
 const inputs=Object.keys(compiled.metafile.inputs);
 assert.equal(compiled.outputFiles.length,1);
 assert.ok(inputs.every(f=>!/(?:fixture|preview|gateway|store|trial|worker)\.mjs/.test(f)));
 const panel=Buffer.from(compiled.outputFiles[0].contents),out=interactive?null:mkdtempSync(join(tmpdir(),'xl32-g10-week-'));
 const fixture=await createHouseholdWeekTrial({limitedFunds});
 const errors=[],checks=[],clicks=[],requests=[];
 let browser;
 async function phone(role,width,height){
  const cap=fixture[role];
  const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const page=await ctx.newPage();
  page.setDefaultTimeout(180000);
  const installed=()=>page.url()===url;
  let last,latest,losePurchase=false;
  page.on('pageerror',e=>errors.push(e.message));
  await ctx.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url());
   const send=(contentType,body)=>route.fulfill({contentType,body,headers:{'cache-control':'no-store',
    'content-security-policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self' data:; connect-src 'none'"}});
   if(u.origin===origin&&req.method()==='GET'){
    if(u.pathname==='/open-world')return send('text/html',html(Boolean(cap)&&u.href===url));
    if(u.pathname==='/mount.js')return send('text/javascript',mount);
    if(cap&&installed()&&u.pathname===householdAssetPath&&u.search==='?v=xl32-household-v2')
     return send('text/javascript',panel);
   }
   errors.push('unexpected request '+u.pathname);return route.abort();
  });
  if(cap){
   const gate=source=>source.page===page&&source.frame===page.mainFrame()&&source.frame.url()===url;
   const send=async(source,job)=>{
    if(!gate(source))return {ok:false,code:'unavailable'};
    try{
     const result=await job();
     if(result.ok){
      assert.equal(result.formal,false);assert.equal(result.who,role);
      assert.ok(!/synthetic\.household|"(?:actor|cid|alias|deposit|roster|lease|proof|members|localId)"/.test(JSON.stringify(result)));
      latest=result;
     }
     return result;
    }catch(error){errors.push(error.message);throw error}
   };
   await page.exposeBinding('localHouseholdRead',source=>send(source,cap.read));
   await page.exposeBinding('localHouseholdAct',async(source,r)=>{
    last=r;
    const result=await send(source,()=>cap.act(r));
    if(!interactive)requests.push([r.operation,result.ok?'ok':result.code]);
    if(losePurchase&&r.operation==='checkout'&&result.ok){
     losePurchase=false;throw Error('receipt response lost');
    }
    return result;
   });
   cap.attach(async phase=>!page.isClosed()&&installed()&&await page.evaluate(([selector,p])=>{
    const el=document.querySelector(selector);
    return document.visibilityState==='visible'&&el?.isConnected===true&&
     document.querySelector('#society')?.open&&el.dataset.phase===p&&el.dataset.state!=='error';
   },[root,phase]));
  }
  async function ready(expected='ready'){
   await page.waitForFunction(selector=>{
    const el=document.querySelector(selector);return ['ready','error'].includes(el?.dataset.state);
   },root);
   const state=await page.locator(root).evaluate(el=>{
    const shadow=el.shadowRoot,canvas=shadow.querySelector('canvas');
    const targets=Array.from(shadow.querySelectorAll('button,summary'));
    return {...el.dataset,notice:shadow.querySelector('#notice').textContent,
     actions:targets.map(b=>b.dataset.action).filter(Boolean),
     content:shadow.querySelector('main').textContent,actors:canvas?.dataset.actors,room:canvas?.dataset.room,
     full:document.documentElement.scrollWidth,overflow:el.scrollWidth-el.clientWidth,
     dialogOverflow:el.closest('dialog').scrollWidth-el.closest('dialog').clientWidth,
     minTarget:Math.min(...targets.map(b=>Math.min(b.offsetHeight,b.offsetWidth)))};
   });
   assert.deepEqual(errors,[]);
   assert.equal(state.state,expected,JSON.stringify({role,phase:latest?.phase,notice:state.notice,last:last?.operation}));
   assert.ok(state.full<=width&&state.overflow<=0&&state.dialogOverflow<=0&&state.minTarget>=44,JSON.stringify(state));
   if(expected==='ready'){
    assert.equal(state.version,String(latest.version));assert.deepEqual(state.actions,latest.actions);
    assert.equal(state.phase,latest.phase);assert.equal(state.actors,latest.phase==='expired'?undefined:latest.scene?'1':'0');
    const sample=[role,latest.version,latest.phase];
    if(latest.phase==='at-work'&&latest.shift)sample.push({...latest.shift,stock:latest.stock});
    checks.push(sample);
   }
   return state;
  }
  const shot=async name=>{
   await page.locator('#society').evaluate(el=>el.scrollTop=0);
   await page.screenshot({path:join(out,name+'.png')});
  };
  const tap=async(op,expected)=>{
   const button=op==='refresh'?page.getByRole('button',{name:'刷新'}):page.locator('[data-action="'+op+'"]');
   await button.tap();clicks.push([role,op]);return ready(expected);
  };
  async function refresh(){
   const state=await tap('refresh');assert.equal(state.notice,'');return latest;
  }
  async function go(sequence){
   for(const op of sequence.split(' ')){
    assert.ok(latest.actions.includes(op),[role,op,latest.actions].join(' '));
    const state=await tap(op);assert.equal(state.notice,'',JSON.stringify({role,op,notice:state.notice}));
   }
   return latest;
  }
  async function reload(){
   const prior=await ready();await page.reload();const after=await ready();
   assert.deepEqual(after,prior);return latest;
  }
  return {page,ctx,ready,shot,tap,go,refresh,reload,get latest(){return latest},get last(){return last},
   lose(){losePurchase=true}};
 }
 function report({baseline,baselinePrice,basket,end,commute,frame}){
  const digest=input=>createHash('sha256').update(input).digest('hex');
  const summary={formal:false,visitorAdmitted:false,limitedFunds,origin,viewports:[[320,700],[390,844]],browser:browser.version(),
   versions:[baseline.version,end.version],clicks:clicks.length,checks:checks.length,commute,
   wages:frame.days.map(d=>d.paidWages),spent:frame.days.map(d=>d.paidTotal),
   days:frame.days.map(d=>d.day),stock:[baseline.stock,basket.stock,frame.stock],price:[baselinePrice,frame.price],
   requests:requests.length,errors:errors.length,screenshots:out};
  const files=Object.fromEntries(readdirSync(out).filter(f=>f.endsWith('.png')).sort().map(f=>[f,digest(readFileSync(join(out,f)))]));
  const evidence={summary,steps:checks,actions:clicks,results:requests,sha256:{host:digest(original),panel:digest(panel),
   trial:digest(readFileSync(new URL('./xl32-g10-household-week-trial.mjs',import.meta.url))),files}};
  writeFileSync(join(out,'report.json'),JSON.stringify(evidence,null,2)+'\n',{mode:0o600,flag:'wx'});
  console.log(JSON.stringify(summary));
 }
 try{
  browser=await chromium.launch({headless:!interactive,executablePath:process.env.XILE_CHROMIUM??'/usr/bin/chromium',args:['--disable-gpu']});
  if(interactive){
   const {page:a}=await phone('resident',320,700),{page:b}=await phone('holder',390,844);
   const closed=Promise.race([a,b].map(page=>new Promise(resolve=>page.once('close',resolve))));
   await Promise.all([a.goto(url),b.goto(url)]);
   console.log('本机合成家庭已打开。先从退休成员出发，另一窗口点刷新查看变化。关闭任一窗口结束演练。');
   await closed;return;
  }
  const baseline=await fixture.inspect(),guest=await phone('visitor',320,700);
  await guest.page.goto(url);assert.equal(await guest.page.locator(root).count(),0);
  assert.equal(await guest.page.evaluate(()=>typeof globalThis.localHouseholdRead),'undefined');
  await guest.ctx.close();
  const a=await phone('resident',320,700),b=await phone('holder',390,844);
  for(const suffix of ['&pop-pilot=1','&pop-household-pilot=1']){
   await b.page.goto(url+suffix);assert.equal(await b.page.locator(root).count(),0);
   assert.deepEqual(await b.page.evaluate(()=>globalThis.localHouseholdRead()),{ok:false,code:'unavailable'});
  }
  assert.deepEqual(await fixture.inspect(),baseline);
  for(const phone of [a,b]){await phone.page.goto(url);await phone.ready()}
  assert.deepEqual(a.latest.actions,['depart']);assert.deepEqual(b.latest.actions,[]);
  const baselinePrice=a.latest.price;
  assert.equal(a.latest.stock,2);assert.equal(baselinePrice,24);
  await a.shot('01-resident');await b.shot('02-holder');
  const intent=(q,operation)=>({operation,requestId:crypto.randomUUID(),expectedVersion:q.version,
   expectedHouseholdRevision:q.householdRevision,expectedLifecycleRevision:q.lifecycleRevision,expectedWorldMs:q.worldMs});
  const go=intent(a.latest,'depart');
  const inject=(phone,r)=>phone.page.evaluate(q=>globalThis.localHouseholdAct(q),r);
  async function workShift(){
   const opening=await fixture.inspect(),start=opening.accounts[0];
   assert.ok(b.latest.shift.title&&b.latest.shift.duty);
   assert.deepEqual(b.latest.actions,['clockIn']);assert.equal(b.latest.shift.paid,0);
   assert.equal((await inject(b,intent(b.latest,'collectPay'))).code,'action-unavailable');
   await b.go('clockIn');
   assert.equal(b.latest.shift.started,true);assert.equal(b.latest.shift.done,false);
   await b.shot('09a-clocked-in');await b.go('performDuty');
   const task=b.last,stocked=await fixture.inspect();
   assert.equal(stocked.stock,opening.stock+2);assert.equal(stocked.energy[0],opening.energy[0]-10);
   assert.equal(stocked.accounts[0],start);assert.equal(b.latest.days.at(-1).paidWages,0);
   assert.equal((await inject(b,task)).code,'stale-world');
   assert.deepEqual(await fixture.inspect(),stocked);
   await b.go('attend');assert.equal(b.latest.shift.elapsed,120);
   await fixture.reopen();await b.reload();await b.shot('09b-half-shift');
   assert.equal((await inject(b,intent(b.latest,'collectPay'))).code,'action-unavailable');
   await a.refresh();assert.equal(a.latest.shift,undefined);assert.equal(a.latest.wageOffer,undefined);
   assert.equal((await inject(a,intent(a.latest,'collectPay'))).code,'action-unavailable');
   await b.go('attend');assert.equal(b.latest.shift.elapsed,240);
   assert.equal(b.latest.days.at(-1).paidWages,0);
   assert.equal((await fixture.inspect()).accounts[0],start);
   await b.shot('09c-earned');await b.go('collectPay');
   const paid=await fixture.inspect();
   assert.equal(paid.accounts[0],start+12);assert.equal(b.latest.shift.paid,12);
   assert.equal((await inject(b,b.last)).code,'stale-world');
   assert.deepEqual(await fixture.inspect(),paid);
  }
  for(const field of ['actor','price','position','clock','consent'])
   assert.equal((await inject(a,{...go,[field]:1})).code,'invalid-intent');
  assert.equal((await inject(b,go)).code,'action-unavailable');assert.deepEqual(await fixture.inspect(),baseline);
  await a.go('depart');assert.equal(a.latest.journey.room,'street');await a.shot('03-street');await a.reload();
  await a.go('walk');assert.deepEqual(a.latest.actions,['declinePurchase','checkout']);await a.shot('03b-choice');
  await a.go('declinePurchase walk');assert.equal(a.latest.journey.crossedDoors,4);
  assert.equal((await fixture.inspect()).accounts[2],100);
  await b.refresh();await b.go('depart walk');await b.shot('04-counter');
  b.lose();await b.tap('checkout','error');
  const paidOnce=await fixture.inspect();
  assert.equal(paidOnce.accounts[0],baseline.accounts[0]-24);assert.equal(paidOnce.stock,1);
  const paid=b.last;await fixture.reopen();await b.page.reload();await b.ready();
  assert.equal(b.latest.meals,1);
  assert.equal((await inject(b,paid)).code,'stale-world');
  assert.deepEqual(await fixture.inspect(),paidOnce);
  if(limitedFunds){
   // The shop has food, but a second purchase would use protected funds.
   // Never treat a prospective hire, another member's balance, or a lease
   // approval as spendable income.
   assert.equal(paidOnce.accounts[0],3);assert.equal(paidOnce.cash,baseline.cash+24);
   assert.equal(b.latest.visit,'preserve-household-budget');assert.deepEqual(b.latest.actions,['return']);
   assert.equal(b.latest.needs.food.budgetGap,3);assert.equal(b.latest.needs.food.stockGap,0);
   assert.equal((await inject(b,intent(b.latest,'buyMeal'))).code,'action-unavailable');
   assert.deepEqual(await fixture.inspect(),paidOnce);
   await b.shot('05-protect-funds');
   await b.go('return walk consume');assert.equal(b.latest.foodNeeded,3);
   assert.deepEqual(b.latest.actions,['nextMorning']);
   await b.go('nextMorning apply depart walk');await workShift();await b.go('return walk approveLease');
   await a.refresh();await a.go('approveLease');const frame=await b.refresh();
   assert.deepEqual(frame.days.map(d=>d.paidWages),[0,12]);
   assert.deepEqual(frame.days.map(d=>d.paidTotal),[24,0]);
   assert.equal(frame.days[0].sharedActivities,0);
   const settled=await fixture.inspect();
   assert.deepEqual(settled.accounts,[15,100,100,100]);assert.equal(settled.energy[2],70);
   assert.equal(frame.housing.renewalReserve,54);await b.shot('06-after-wage');
   await b.go('checkVacancy');assert.equal(b.latest.phase,'expired');
   assert.equal(b.latest.housingStatus,'preserve-household-budget');assert.equal(b.latest.price,54);
   assert.deepEqual(b.latest.actions,[]);assert.equal(b.latest.scene,undefined);
   const expired=await fixture.inspect();
   assert.deepEqual(expired.accounts,settled.accounts);
   assert.equal((await inject(b,intent(b.latest,'rentAgain'))).code,'action-unavailable');
   await fixture.reopen();await b.reload();await a.refresh();assert.equal(a.latest.phase,'expired');
   assert.deepEqual(a.latest.actions,[]);
   for(const field of ['price','housingStatus','days','scene','journey'])assert.ok(!Object.hasOwn(a.latest,field));
   await b.shot('07-rent-blocked');
   const end=await fixture.inspect();assert.deepEqual(end,expired);assert.deepEqual(errors,[]);
   // Once access ends there is no later authorized household statement.
   report({baseline,baselinePrice,basket:paidOnce,end,commute:frame.journey.walkedMetres,frame});
   return;
  }
  assert.deepEqual(b.latest.actions,['buyMeal','return']);
  await b.go('buyMeal');const basket=await fixture.inspect();
  assert.equal(basket.stock,0);assert.equal(basket.accounts[0],138);assert.equal(basket.cash,baseline.cash+48);
  assert.deepEqual(basket.meals,[2,0,0,0]);await b.shot('05-sold-out');
  await b.page.locator('[data-needs] summary').tap();
  assert.equal(await b.page.locator('[data-needs] p').count(),6);
  assert.match(await b.page.locator('[data-needs] p').first().textContent(),/库存不足/);
  await b.page.locator('[data-needs]').evaluate(el=>el.scrollIntoView({block:'end'}));
  await b.page.screenshot({path:join(out,'05b-needs.png')});
  await b.go('return walk consume');assert.equal(b.latest.energy,100);
  await a.page.evaluate(()=>document.querySelector('#society').close());
  await a.page.locator(root).waitFor({state:'detached'});
  const blocked=await b.tap('giftOffer');assert.match(blocked.notice,/双方/);
  assert.deepEqual((await fixture.inspect()).meals,[1,0,0,0]);
  await a.page.evaluate(()=>window.reopenLocalPanel());await a.ready();
  await b.go('giftOffer');await a.refresh();await a.reload();await a.shot('06-offer');
  await a.go('giftAccept');assert.equal(a.latest.meals,1);
  await fixture.reopen();await a.reload();await a.go('eatMeal');
  assert.deepEqual((await fixture.inspect()).meals,[0,0,0,0]);assert.equal(a.latest.energy,100);
  await b.refresh();await b.go('invite');await a.refresh();await a.shot('07-invitation');
  await a.go('accept');await b.refresh();assert.equal(b.latest.days.at(-1).sharedActivities,1);
  await b.go('nextMorning');assert.equal(b.latest.stock,2);await b.shot('08-restocked');
  await b.go('apply depart walk');await b.shot('09-at-work');
  assert.equal(b.latest.days.at(-1).jobStarts,1);assert.equal(b.latest.days.at(-1).paidWages,0);
  await workShift();assert.equal(b.latest.days.at(-1).paidWages,12);await b.shot('10-paid');
  assert.equal(b.latest.stock,4);assert.equal(b.latest.price,18);
  assert.match(await b.page.locator('[data-needs] p').first().textContent(),/每份 18 联邦币/);
  await b.go('return walk approveLease');
  const commute=b.latest.journey.walkedMetres;
  assert.equal(b.latest.journey.crossedDoors,4);assert.ok(!b.latest.actions.includes('checkVacancy'));
  await a.refresh();await a.go('approveLease');const approval=a.last;
  await a.go('revokeLease');assert.equal((await inject(a,approval)).code,'stale-world');await b.refresh();
  assert.ok(!b.latest.actions.includes('checkVacancy'));
  await a.go('approveLease');await b.refresh();await b.go('checkVacancy');
  assert.equal(b.latest.phase,'expired');await b.shot('11-expired');
  await a.refresh();assert.equal(a.latest.phase,'expired');assert.deepEqual(a.latest.actions,[]);
  assert.ok(!Object.hasOwn(a.latest,'housingStatus'));
  const before=await fixture.inspect();assert.equal(before.accounts[0],150);
  await b.go('rentAgain');const rent=b.last;await fixture.reopen();await b.reload();
  assert.equal((await inject(b,rent)).code,'stale-world');
  await a.refresh();assert.equal(a.latest.phase,'renewed');
  assert.deepEqual(b.latest.days,a.latest.days);assert.equal(a.latest.housing.termRemaining,42);
  assert.deepEqual(a.latest.days.map(d=>d.paidWages),[0,12,0]);assert.deepEqual(a.latest.days.map(d=>d.paidTotal),[48,0,54]);
  await a.shot('12-household');await b.shot('13-renewed');
  await a.page.locator('summary').nth(2).tap();assert.equal(await a.page.locator('details[open]').count(),1);
  await a.page.locator('details[open]').evaluate(el=>el.scrollIntoView({block:'end'}));
  assert.match(await a.page.locator('details[open] p').textContent(),/餐食 48.*共同活动 1 次/);
  await a.page.screenshot({path:join(out,'12b-receipts.png')});
  const end=await fixture.inspect();
  assert.deepEqual(end.accounts,[96,100,100,100]);assert.deepEqual(errors,[]);
  report({baseline,baselinePrice,basket,end,commute,frame:a.latest});
 }catch(e){
  console.error({screenshots:out,checks:checks.slice(-3),clicks:clicks.slice(-3),requests:requests.slice(-3),errors});
  throw e;
 }finally{try{await browser?.close()}finally{await fixture.close()}}
}
if(import.meta.main){
 const args=process.argv.slice(2);
 assert.ok(new Set(args).size===args.length&&args.every(v=>['--interactive','--limited'].includes(v)));
 await runWeekBrowser({interactive:args.includes('--interactive'),limitedFunds:args.includes('--limited')});
}
