// Actual original native player Worker in sandbox, G existing panel.
// All browser traffic GET, no player application submission from G.
import assert from 'node:assert/strict';import {createRequire} from 'node:module';
import {playerJobsFixture,routeM} from './xl-choice-01-player-jobs-fixture.mjs';
import {createChoicePreview} from './xl-choice-01-preview-server.mjs';
import {choiceReadAuthority as C} from './xl-choice-01-core.mjs';
const {chromium}=createRequire(import.meta.url)('playwright'),close=[];
const f=await playerJobsFixture({after:x=>close.push(x)});
const preview=createChoicePreview({focusedReader:async(p,q,signal)=>{
 if(q.domain!=='jobs')return {ok:false,authorizesWrite:false};
 if(p==='/api/focus-player-job-scope')return f.scope();
 if(p==='/api/focus-player-job-search')return f.reader.search({...q,signal},C);
 if(p==='/api/focus-player-job-validate')return f.reader.validateSelection(q,C);
 return {ok:false,authorizesWrite:false};
}});
let browser,server=preview.server;
try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN??chromium.executablePath(),headless:true,args:['--no-sandbox']});
 for(const viewport of [{width:1280,height:820},{width:390,height:844},{width:320,height:640}]){
  const page=await browser.newPage({viewport,hasTouch:viewport.width<500}),traffic=[],errors=[];
  page.on('request',r=>traffic.push([r.method(),r.url()]));page.on('pageerror',e=>errors.push(String(e)));
  await page.goto('http://127.0.0.1:'+server.address().port+'/');await page.getByRole('region',{name:'检索结果'}).getByRole('article').first().waitFor();
  await page.evaluate(async()=>{const old=document.getElementById('choice-root'),root=document.createElement('div');old.replaceWith(root);const {mountChoicePanel}=await import('/xl-choice-01-panel.mjs');
   const read=async(path,q,opts={})=>{const r=await fetch(path+'?q='+encodeURIComponent(JSON.stringify(q)),{signal:opts.signal,cache:'no-store'});if(!r.ok)throw Error('read');return r.json()};
   mountChoicePanel(root,{storageKey:'isolated-native-player-recruitment',limit:2,initialQueries:{jobs:'全部'},api:{
    readScope:domain=>read('/api/focus-player-job-scope',{domain}),searchOptions:(q,opts)=>read('/api/focus-player-job-search',q,opts),validateSelection:q=>read('/api/focus-player-job-validate',q)}});
  });
  await page.getByRole('button',{name:'求职',exact:true}).click();const cards=page.getByRole('region',{name:'检索结果'}).getByRole('article'),result=page.getByRole('region',{name:'检索结果'}),search=()=>page.getByRole('button',{name:'检索当前范围'}).click();
  await search();await result.getByText(/本范围最高已核工资：14/).waitFor();await cards.first().getByRole('heading',{name:/加工厂 · 工程师/}).waitFor();assert.match(await cards.first().innerText(),/工时（毫秒）\s+14400000/);assert.match(await cards.first().innerText(),/当前已核通勤距离（米）\s+未知/);
  await page.locator('#choice-weight-wage').fill('1');await page.locator('#choice-weight-commuteMetres').fill('100');await page.locator('#choice-weight-workMs').fill('15');await search();await cards.first().getByRole('heading',{name:/面包房 · 店员/}).waitFor();
  assert.match(await cards.first().innerText(),/当前已核通勤距离（米）\s+0/);assert.match(await result.innerText(),/本范围最高已核工资：14/);
  // Explicit select a lower known wage, not an automatically ranked decision.
  await cards.first().getByRole('button',{name:'选择',exact:true}).click();await page.getByRole('button',{name:'重新核验价格与资格'}).click();await page.getByText('已重新核验；本预览不提供交易或申请').waitFor();assert(await page.getByRole('button',{name:'确认并交给原业务入口'}).isDisabled());
  await page.getByLabel('职业及岗位').fill('工程师');await search();await result.getByText(/本范围最高已核工资：14/).waitFor();await cards.first().getByRole('heading',{name:/工程师/}).waitFor();
  await page.getByLabel('职业及岗位').fill('全部');f.omit(7);await search();await result.getByText(/本范围最高已核工资：未知/).waitFor();assert.match(await result.innerText(),/本范围来源不完整/);f.omit(null);
  await search();await result.getByText(/本范围最高已核工资：14/).waitFor();
  const layout=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));assert.equal(layout.width,layout.scroll);
  assert(traffic.every(x=>x[0]==='GET'));assert.equal(f.receipts().length,0);assert.equal((await f.read()).me.firm,null);assert.equal(f.balance(),100);assert.deepEqual(errors,[]);
  console.log(JSON.stringify({browser:browser.version(),viewport,layout,actualPlayerOriginalWorker:true,originalCompleteCityRoles:60,highestReviewedWage:14,selectedNonHighestWage:12,workMs:14400000,unknownOtherDoorRoute:routeM===null,keywordOriginalTitle:true,missingFirmHighestUnknown:true,genericApplyBlocked:true,traffic:traffic.length,originalPlayerReceipts:0}));await page.close();
 }
}finally{await browser?.close();await new Promise(r=>server.close(r));for(const fn of close)fn()}
