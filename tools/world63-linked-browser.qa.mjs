// Run against a freshly bundled owner Worker, with synthetic credentials and
// an in-memory database. Playwright intercepts every request. No preview
// server, external session, live website, network or persistent profile.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {fixture,origin,api} from '../development/society/world63-linked-fixture.mjs';

const {chromium}=createRequire(import.meta.url)('playwright');
if(!process.argv[2])throw Error('Pass the absolute path of the local owner Worker');
const {default:app}=await import(pathToFileURL(resolve(process.argv[2])).href);
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_BIN||undefined});
const output=process.env.LINKED_QA_OUTPUT;
async function scenario(width,height){
 const t=await fixture({app});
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
   assert.equal(t.db.prepare('SELECT deposit FROM bank_accounts').get().deposit,8000);
   await transact('确认个人定期 100 元','finance','save');
   await wait('提前支取');
   await btn(/^提前支取/).click();await transact(/^确认提前支取/,'finance','withdraw');
   await wait('个人定期 100 元');
   await btn(/^分期购买/).click();await transact(/^确认分期购买/,'finance','consumer');
   await wait('消费分期 · 正常');await shot('installment');
   await btn(/^结清 /).click();await transact(/^确认结清 /,'finance','repay');
   await wait('按期结清 1 笔');
   await tab('成长');await wait('职业进修');
   await transact(/^报名驾驶执照/,'career','enroll');
   await wait('红灯亮起');
   await transact('停在停止线前','career','answer');
   await wait('斑马线上');
   await transact('让行人先通过','career','answer');
   await wait('驾驶执照 · 已取得');await shot('career');
   await tab('劳资');await wait('工会与集体合同');
   await tab('社群');await wait('发起本市共练');
   await transact(/^成立文化团体并发起/,'communityActivities','found');
   await wait('短篇共读');
   await transact(/^参加短篇共读/,'communityActivities','attend');
   await wait('本期已完成');await shot('community');
   for(const label of ['金融','成长','劳资','社群','我的','招聘','企业','结社']){
    await tab(label);
    const size=await dialog.evaluate(d=>({w:d.scrollWidth,visible:d.clientWidth,
     h:d.scrollHeight,inside:d.clientHeight,body:d.querySelector('section').clientHeight}));
    assert.ok(size.w<=size.visible+1&&size.h<=size.inside+1&&size.body>=80,JSON.stringify({label,...size}))
   }
   const p=(await t.state()).people[t.users[0].id];
   assert.ok(p.career.credentials.driving);
   assert.equal(p.finance.loan,undefined);assert.equal(p.finance.onTime,1);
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
try{await scenario(1280,840);await scenario(390,844)}finally{await browser.close()}
