// Run against a freshly bundled owner Worker, with synthetic credentials and
// an in-memory database. Playwright intercepts every request. No preview
// server, external session, live website, network or persistent profile.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {shiftMs} from '../site/city2d-jobs.js';
import {qualify} from '../development/society/test-applicant.mjs';
import {fixture,origin,api} from '../development/society/world63-linked-fixture.mjs';

const {chromium}=createRequire(import.meta.url)('playwright');
if(!process.argv[2])throw Error('Pass the absolute path of the local owner Worker');
const {default:app}=await import(pathToFileURL(resolve(process.argv[2])).href);
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_BIN||undefined});
const output=process.env.LINKED_QA_OUTPUT;
async function scenario(width,height){
 const t=await fixture({app,count:3,initial:10000});
 const context=await browser.newContext({viewport:{width,height},serviceWorkers:'block',locale:'zh-CN'});
 const errors=[],failed=[],ops=[];
 try{
  await context.addCookies([{name:'__Host-xile_session',value:t.users[0].token,domain:'linked-world63.invalid',path:'/',secure:true,httpOnly:true,sameSite:'Strict'}]);
  await context.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.origin!==origin){errors.push('External URL '+url.origin);return route.abort()}
   const body=req.postData()??undefined;
   try{
    const response=await app.fetch(new Request(req.url(),{method:req.method(),headers:await req.allHeaders(),body}),t.bindings);
    const bytes=Buffer.from(await response.arrayBuffer());
    if(response.status>=400)failed.push([url.pathname,response.status,bytes.toString().slice(0,120)]);
    if(url.pathname===api&&body){
     const {type,op}=JSON.parse(body);ops.push([type,op,response.status]);
    }
    await route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:bytes})
   }catch(e){if(!context.pages().length)return;errors.push(String(e));await route.abort().catch(()=>{})}
  });
  const page=await context.newPage();
  page.setDefaultTimeout(18000);
  page.on('pageerror',error=>errors.push(error.stack?.slice(0,320)||String(error)));
  page.on('console',msg=>{if(msg.type()==='error'&&errors.length<12)errors.push(msg.text().slice(0,235))});
  const shot=async name=>{if(output)await page.screenshot({path:resolve(output,name+'-'+width+'.png')})};
  const dialog=page.locator('#society'),section=dialog.locator('section').first();
  const tab=name=>dialog.locator('nav').first().getByRole('button',{name,exact:true}).click();
  const btn=name=>section.getByRole('button',{name}).first();
  const wait=text=>section.getByText(text).first().waitFor({state:'visible'});
  async function transact(name,type,op){
   const result=page.waitForResponse(r=>{
    if(new URL(r.url()).pathname!==api||r.request().method()!=='POST')return false;
    const a=r.request().postDataJSON();
    return a.type===type&&a.op===op
   });
   await Promise.all([btn(name).click(),result]);
   assert.equal((await result).status(),200,type+' '+op)
  }
  try{
   await page.goto(origin+'/open-world',{waitUntil:'domcontentloaded'});
   await page.locator('#world63Loading').waitFor({state:'hidden'});
   await page.locator('#civic').click();
   await dialog.waitFor({state:'visible'});
   await tab('金融');
   await wait('家庭收支');
   await shot('finance');
   await btn(/^个人定期 100 元$/).click();
   await wait('核对交易');
   assert.equal(t.db.prepare('SELECT deposit FROM bank_accounts').get().deposit,10000);
   await transact('确认个人定期 100 元','finance','save');
   await wait('提前支取');
   await btn(/^提前支取/).click();await transact(/^确认提前支取/,'finance','withdraw');
   await wait('个人定期 100 元');
   await btn(/^分期购买/).click();
   await wait('未来七日含已到期还需预留 15 元');await wait('留出还款后可用 9,980 元');
   await transact(/^确认分期购买/,'finance','consumer');
   await wait('消费分期 · 正常');await shot('installment');
   await section.getByText(/还款日历/).first().click();
   await btn(/^提前还至第 2 期/).scrollIntoViewIfNeeded();await shot('calendar');
   await btn(/^提前还至第 2 期/).click();
   await wait('未来七日含已到期还需预留 5 元');await wait('留出还款后可用 9,980 元');
   await transact(/^确认提前还至第 2 期/,'finance','repay');
   await wait('第 3 / 3 期');
   await btn(/^结清 /).click();await transact(/^确认结清 /,'finance','repay');
   await wait('按期结清 1 笔');
   await section.getByText('查看评分依据').click();
   await wait('基础 68，实发工资 0，按期履约 0');
   await section.getByText('基础 68，实发工资 0，按期履约 0',{exact:false}).scrollIntoViewIfNeeded();
   await shot('rating');
   await tab('成长');await wait('职业进修');
   await transact(/^报名驾驶执照/,'career','enroll');
   await wait('红灯亮起');
   await transact('停在停止线前','career','answer');
   await wait('斑马线上');
   await transact('让行人先通过','career','answer');
   await wait('驾驶执照 · 已取得');await shot('career');
   await transact(/^报名商贸英语/,'career','enroll');
   // A separate actor earns the actual certificate and spends energy to
   // lead the practice. No injected credentials or test-only UI actions.
   const send=async(i,type,op,options={})=>{
    const v=await t.send(i);
    return t.send(i,{type,op,scope:v.linked.scope,...options})
   };
   let peer=await send(2,'career','enroll',{course:'english',price:12,city:0});
   for(const answer of ['车站','星期五之前']){
    const {choices,ticket}=peer.career.question;
    peer=await send(2,'career','answer',{ticket,answer:choices.indexOf(answer)})
   }
   await tab('劳资');await wait('工会与集体合同');
   await tab('社群');await wait('发起本市共练');
   await transact(/^成立文化团体并发起/,'communityActivities','found');
   await wait('短篇共读');
   const g=(await t.send(0)).activities.groups.find(g=>g.kind==='culture'&&g.manager);
   await t.send(2,{type:'association',op:'join',group:g.id});
   await send(2,'communityActivities','coach',{group:g.id,openedAt:g.session.at});
   await transact(/^参加短篇共读/,'communityActivities','attend');
   await wait('本期已完成');await shot('community');
   await btn('查看本题提示').click();await wait(/社群带练 · /);await shot('peer');
   await transact(/^车站$/,'career','answer');
   await wait('每次作答消耗 2 点体力');
   await transact(/^星期五之前$/,'career','answer');await wait('商贸英语 · 已取得');
   for(const label of ['金融','成长','劳资','社群','我的','招聘','企业','结社']){
    await tab(label);
    const size=await dialog.evaluate(d=>({w:d.scrollWidth,visible:d.clientWidth,
     h:d.scrollHeight,inside:d.clientHeight,body:d.querySelector('section').clientHeight}));
    assert.ok(size.w<=size.visible+1&&size.h<=size.inside+1&&size.body>=80,JSON.stringify({label,...size}))
   }
   // Keep one browser and one authoritative DB. Two co-workers use the same
   // authenticated Worker entry, with separate cookies, exams and requests.
   const firm=(await t.send(1,{type:'found',city:0,sector:6,name:'麦香街面包房'})).firms.length-1;
   const operator=(await t.send(0,{type:'found',city:0,sector:7,name:'青瓷加工厂'})).firms.length-1;
   for(const [index,role] of [[0,1],[2,0]]){
    const go=(type,args)=>t.send(index,{type,...args});
    await qualify(await t.send(index),go,firm,role);
    await go('apply',{firm,role})
   }
   const labor=async(i,op,options={})=>{
    const v=await t.send(i),{round,revision}=v.labor.units.find(u=>u.firm===firm);
    return t.send(i,{type:'labor',scope:v.linked.scope,firm,round,revision,op,...options})
   };
   const reload=async()=>{
    await page.reload({waitUntil:'domcontentloaded'});
    await page.locator('#world63Loading').waitFor({state:'hidden'});
    await page.locator('#civic').click();await dialog.waitFor({state:'visible'})
   };
   await labor(2,'join');
   const before=(await t.send(0)).linked.jobs[firm][1];
   const {price,round,level,provider,providerRound}=(await t.send(1)).career.firms.find(f=>f.firm===firm).next;
   await send(1,'career','research',{firm,price,round,level,provider,providerRound});
   await reload();await tab('劳资');
   await transact(/^加入工会$/,'labor','join');
   await transact('提议每班 +2 元并资助自动化职业资格','labor','propose');await wait('会员表决');
   await labor(2,'vote',{yes:true});await labor(1,'accept');
   await reload();await tab('劳资');await wait('新班次每班加薪 2 元');
   await shot('labor');
   await btn('查看合同培训资格').click();await wait('集体合同 · 转岗培训');
   await wait('预计每班多 4 元');await wait('约需 4 个加薪班次收回');
   await btn(/^用合同名额报名/).scrollIntoViewIfNeeded();await shot('training');
   await transact(/^用合同名额报名/,'career','sponsored');
   await transact('按标准抽检','career','answer');
   await transact('核对量具校准记录','career','answer');
   await wait('自动化职业资格 · 已取得');
   await tab('我的');await wait('下一班工资 '+(before.pay+2)+' 元');
   await transact(/^接班$/,'start');
   await transact(before.duty,'duty');await wait('任务已完成');
   assert.equal((await t.state()).people[t.users[0].id].work.escrow,before.pay+2);
   await transact(/^提前结算 /,'cancel');await wait('下一班工资');
   // Complete a real authenticated shift before asking for housing. Close
   // the map during the test clock jump, so it cannot submit extra pulses.
   await page.goto('about:blank');
   await t.send(0,{type:'start'});await t.send(0,{type:'duty'});
   for(let pulse=0;pulse<24;pulse++){
    t.clock.worldMs+=shiftMs/24;
    await t.send(0,{type:'pulse'})
   }
   const paid=await t.send(0,{type:'pay'});
   assert.equal(paid.finance.credit.wageCount,1);
   const offer=paid.finance.offers.find(q=>q.op==='mortgage');
   assert.ok(offer);
   await page.goto(origin+'/open-world',{waitUntil:'domcontentloaded'});
   await page.locator('#world63Loading').waitFor({state:'hidden'});
   await page.locator('#civic').click();await tab('市集');
   await section.getByLabel('房源',{exact:true}).selectOption(String(offer.unit));
   await btn('查看住房按揭').click();
   assert.equal(await section.getByLabel('选择按揭房源').inputValue(),String(offer.unit));
   await btn(/^按揭购房/).click();await wait('核对交易');
   await wait('未来七日含已到期还需预留 '+offer.weekDue.toLocaleString('zh-CN')+' 元');
   await shot('mortgage');
   await transact(/^确认按揭购房/,'finance','mortgage');await wait('住房按揭 · 正常');
   await tab('市集');await btn(/结清按揭后可售回/).click();
   await btn(/^结清 /).click();await transact(/^确认结清 /,'finance','repay');
   await wait('按期结清 2 笔');await tab('市集');
   await btn(/^售回 /).click();
   await transact('确认售回','homeMarket','sell');
   await wait('查看住房按揭');
   await tab('金融');await btn(/^企业融资 /).click();
   await transact(/^确认企业融资 /,'finance','business');await wait('每日从公司扣还');
   await tab('成长');await transact(/^研发数控加工/,'career','research');
   await wait('数控加工 · 研发进度');
   await section.getByText('数控加工 · 研发进度').scrollIntoViewIfNeeded();await shot('research');
   const state=await t.state(),p=state.people[t.users[0].id];
   assert.equal(state.firms[operator].debt,550);assert.equal(state.firms[operator].innovation.project.price,90);
   assert.ok(state.firms[firm].pnl.wages>=before.pay+2);assert.equal(p.work,null);
   assert.equal(p.homeTitle,undefined);
   assert.equal(ops.filter(([type])=>type==='labor').length,2);
   assert.ok(p.career.credentials.driving);
   assert.equal(p.career.credentials.english.assisted,1);
   assert.equal(p.career.credentials.automation.sponsor,firm);
   assert.ok(state.firms[firm].labor.agreement.training.usedAt!=null);
   assert.equal(p.finance.loan,undefined);assert.equal(p.finance.onTime,2);
   assert.ok(p.communityPractice);
   assert.deepEqual(failed,[]);assert.deepEqual(errors,[]);
   console.log('PASS',width,height,JSON.stringify(ops))
  }catch(error){
   await shot('failed');
   console.error('Browser failure',width,{errors:errors.slice(0,12),failed:failed.slice(0,12),ops:ops.slice(-10),visible:(await page.locator('body').innerText()).slice(-660)});
   throw error
  }
 }finally{await context.close();t.db.close()}
}
try{await scenario(1280,840);await scenario(390,844);await scenario(360,640)}finally{await browser.close()}
