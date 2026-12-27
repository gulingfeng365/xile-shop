// Exercise the same signed, packaged /city2d entry the integrator receives.
// Chromium traffic stays in this process. No preview server or network.
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const origin='https://districts.invalid';
process.env.CITY_NATIONAL='1';

async function run(){
 const file=resolve(__dirname,'../../tools/build-city2d-worker.py');
 const code=execFileSync('python',[file,'--integrated','--national-route-candidate'],
  {encoding:'utf8',maxBuffer:4_000_000}).replace("'./entry.mjs'",JSON.stringify(pathToFileURL(resolve(__dirname,'entry.mjs')).href));
 const {sandbox,guest}=await import('./preview.mjs');
 const {second}=await import('../../site/city2d-routine.js');
 const {db,XILE_DB}=sandbox(),actor=await guest(db),errors=[];
 const network=globalThis.fetch;
 let browser,now=72*second,movingSince;
 const worldMs=()=>now+(movingSince?(Date.now()-movingSince)*50:0);
 try{
  globalThis.fetch=async request=>{throw Error('unexpected origin request '+request.url)};
  const {default:app}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
  const env={SOCIETY:'enabled',XILE_DB,WORLD_CLOCK:{fetch:()=>Response.json({worldMs:worldMs(),rate:50})}};
  const poll=async()=>{
   const response=await app.fetch(new Request(origin+'/api/world/society?crew=0',
    {headers:{cookie:'__Host-xile_session='+actor.token}}),env);
   assert.equal(response.status,200);
   return response.json();
  };
  assert.equal((await poll()).firms[0].cityVenues,undefined);
  env.SOCIETY_CITY_LIFE='npc-v1';
  await poll();
  now=295*second;
  assert.equal((await poll()).firms[0].cityVenues[2].sales,30);
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
  for(const mobile of [false,true]){
   const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1240,height:840},
    isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'});
   await context.addCookies([{name:'__Host-xile_session',value:actor.token,url:origin+'/',secure:true,httpOnly:true}]);
   await context.route('**/*',async route=>{
    try{
     const req=route.request(),url=new URL(req.url());
     assert.equal(url.origin,origin);
     if(url.pathname==='/favicon.ico')return await route.fulfill({status:204});
     const response=await app.fetch(new Request(url,{method:req.method(),headers:await req.allHeaders(),
      body:req.postDataBuffer()}),env);
     const body=Buffer.from(await response.arrayBuffer());
     if(response.status!==200)errors.push(url.pathname+' '+response.status);
     await route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body});
    }catch(e){errors.push(e.message);await route.abort().catch(()=>{})}
   });
   const page=await context.newPage();
   page.on('pageerror',e=>errors.push(e.message));
   page.setDefaultTimeout(18000);
   const click=b=>mobile?b.tap():b.click();
   await page.goto(origin+'/city2d');
   await click(page.locator('#civic'));
   const panel=page.locator('#society [data-city-life="0"]');
   await panel.waitFor();
   assert.match(await page.locator('#society output').innerText(),/原耽银行.*2000 元/);
   assert.equal(await panel.locator('[data-front]').count(),6);
   assert.equal(await panel.locator('[data-group="contracts"]').count(),0);
   const cinema=panel.locator('[data-front]').filter({hasText:'电影院'});
   assert.match(await cinema.innerText(),/在场 2 人/);
   await click(panel.locator('[data-group="news"] summary'));
   assert.match(await panel.innerText(),/直接阅读 4 人 · 好友转发后阅读 4 人/);
   assert.match(await panel.innerText(),/公共服务评价均分 50.3/);
   assert.equal(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth),true);
   if(process.env.CITY_LIFE_CAPTURE)await page.screenshot({path:process.env.CITY_LIFE_CAPTURE+'-signed-'+mobile+'.png'});
   await click(cinema);
   let speech;
   try{
    await page.waitForFunction(()=>document.querySelector('#game').dataset.near==='road-966376559');
    movingSince=Date.now();
    // Only a bubble actually drawn by the painter counts. Leave other
    // residents' street invitations active to test competing dialogue.
    speech=await page.waitForFunction(()=>{
     const {near,speech}=document.querySelector('#game').dataset;
     if(near==='road-966376559'&&/结尾那趟列车|我觉得她还是回家了/.test(speech))return speech;
    });
   }catch(e){
    if(process.env.CITY_LIFE_CAPTURE)await page.screenshot({path:process.env.CITY_LIFE_CAPTURE+'-error-'+mobile+'.png'});
    console.error('street',await page.locator('#game').evaluate(el=>{
     const {near,speech,inviter,witnesses}=el.dataset;
     return {near,speech,inviter,witnesses};
    }));
    throw e;
   }
   now=worldMs();movingSince=undefined;
   if(process.env.CITY_LIFE_CAPTURE)await page.screenshot({path:process.env.CITY_LIFE_CAPTURE+'-arrival-'+mobile+'.png'});
   await click(page.locator('#civic'));
   await panel.waitFor();
   assert.equal(await page.locator('#society').getByText(/到店消费 · 支付|免费入场|商铺租售/).count(),0);
   const line=await speech.jsonValue();
   await context.close();
   console.log(mobile?'touch':'desktop','signed /city2d, reading, arrival and dialogue OK',line);
  }
  assert.equal((await poll()).account.deposit,2000);
  assert.deepEqual(errors,[]);
 }finally{
  if(errors.length)console.error(errors.slice(0,5));
  await browser?.close();db.close();globalThis.fetch=network;
 }
}
run().catch(e=>{console.error(e.message.slice(0,800));process.exitCode=1});
