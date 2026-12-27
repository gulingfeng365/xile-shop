// CITY_NATIONAL=1 SOCIETY_CITY_LIFE=isolated node tools/with-society-preview.mjs node development/society/world63-city-life.browser.cjs
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {CITY_URL,CHROMIUM_PATH,CITY_LIFE_CAPTURE}=process.env;
assert.match(CITY_URL??'',/^http:\/\/127\.0\.0\.1:\d+$/);

async function rentShop(page,box,click,mobile){
 const contracts=box.locator('details[data-group="contracts"]');
 const open=async()=>{
  if(!await contracts.evaluate(el=>el.open))await click(contracts.locator('summary'));
 };
 await open();
 await click(contracts.getByRole('button',{name:'创办传媒文旅企业'}));
 const dialog=page.locator('#society');
 const name=mobile?'绿荫剧社':'林间剧社';
 await dialog.getByPlaceholder('企业名称').fill(name);
 await click(dialog.getByRole('button',{name:'登记开业'}));
 await dialog.locator('output').filter({hasText:'1500 元'}).waitFor();
 await click(dialog.locator('nav').getByRole('button',{name:'全国'}));
 await open();
 const cinema=contracts.locator('[data-shop]').filter({hasText:'电影院'});
 await click(cinema.getByRole('button',{name:'申请日租 6 元'}));
 await cinema.getByText(name+' 已申请 · 到期复核 6 元').waitFor();
 assert.equal(await contracts.evaluate(el=>el.scrollWidth<=el.clientWidth),true);
 if(CITY_LIFE_CAPTURE)await page.screenshot({path:CITY_LIFE_CAPTURE+'-company-'+mobile+'.png'});
 await click(cinema.getByRole('button',{name:'撤回申请'}));
 await cinema.getByRole('button',{name:'申请买入 240 元'}).waitFor();
 assert.match(await cinema.innerText(),/公司余额 500 元/);
 assert.match(await dialog.locator('output').innerText(),/1500 元/);
 console.log(mobile?'touch':'desktop','company / lease / withdrawal',name);
}

async function employers(page,click){
 const dialog=page.locator('#society');
 for(const [city,area,sector,company] of [[0,'商业中心',3,'喜乐城商业银行'],[3,'文旅街',11,'澄岭市报社'],
  [12,'产业园',7,'青岚市加工厂'],[15,'仓储区',8,'岚桥市货运站']]){
  await dialog.locator('select').first().selectOption(String(city));
  const group=dialog.locator('[data-city-life="'+city+'"] details[data-group="industry"]');
  await group.waitFor();
  assert.match(await group.innerText(),new RegExp(area+' · 产业与招聘'));
  if(!await group.evaluate(el=>el.open))await click(group.locator('summary'));
  const row=group.locator('[data-industry]').first();
  assert.equal(await row.getAttribute('data-industry'),String(sector));
  assert.match(await row.innerText(),new RegExp(company));
  assert.match(await row.innerText(),/已供货 \d+ 批/);
  assert.equal(await group.evaluate(el=>el.scrollWidth<=el.clientWidth),true);
  await click(row.getByRole('button',{name:'查看企业'}));
  await dialog.locator('article').filter({hasText:company+' · '}).filter({hasText:'库存'}).first().waitFor();
  await click(dialog.locator('nav').getByRole('button',{name:'全国'}));
 }
 console.log('Four districts linked to the correct employers');
}

async function run(){
 const browser=await chromium.launch({executablePath:CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const errors=[];
  // A street conversation ends in real time. Run each screen in a fresh
  // managed preview. The company form can be exercised sequentially.
  const screens=process.argv.includes('--touch')?[true]:
   process.argv.includes('--business')&&!process.argv.includes('--desktop')?[false,true]:[false];
  let previous=2;
  for(const mobile of screens){
   const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1240,height:840},isMobile:mobile,hasTouch:mobile});
   page.setDefaultTimeout(18000);
   page.on('pageerror',e=>errors.push(e.message));
   const click=locator=>mobile?locator.tap():locator.click();
   await page.goto(CITY_URL+'/city2d',{waitUntil:'domcontentloaded'});
   await click(page.locator('#civic'));
   const box=page.locator('#society article').filter({hasText:'朋友去哪儿'});
   await box.waitFor();
   if(process.argv.includes('--business')){
    await rentShop(page,box,click,mobile);
    await employers(page,click);
    await page.close();
    continue;
   }
   assert.equal(await box.locator('button[data-front]').count(),6);
   const cinema=box.locator('button[data-front]').filter({hasText:'电影院'});
   assert.match(await cinema.innerText(),/在场 2 人/);
   assert.match(await cinema.innerText(),/15 元/);
   const news=box.locator('details[data-group="news"]');
   await click(news.locator('summary'));
   assert.match(await news.innerText(),/直接阅读 4 人 · 好友转发后阅读 4 人/);
   assert.match(await news.innerText(),/公共服务评价均分 50.3/);
   await click(news.locator('summary'));
   await click(box.locator('summary').filter({hasText:'商铺经营'}));
   assert.ok((await box.innerText()).includes('电影院 · 租赁 · 累计收入 '+previous*15+' 元'));
   const travel=box.locator('details[data-group="journeys"]');
   await click(travel.locator('summary'));
   assert.match(await travel.innerText(),/出差 · 喜乐城 →/);
   assert.match(await travel.innerText(),/旅游 · 喜乐城 →/);
   await click(travel.locator('summary'));
   await cinema.scrollIntoViewIfNeeded();
   assert.equal(await box.evaluate(el=>el.scrollWidth<=el.clientWidth),true);
   if(CITY_LIFE_CAPTURE)await page.screenshot({path:CITY_LIFE_CAPTURE+'-panel-'+mobile+'.png'});
   await click(cinema);
   await page.getByText('下一站下车',{exact:true}).waitFor();
   await page.waitForFunction(()=>document.querySelector('#game').dataset.near==='road-966376559');
   // The actual painter reports only lines it drew after viewport culling.
   const speech=await page.waitForFunction(()=>{
    const line=document.querySelector('#game').dataset.speech;
    if(/结尾那趟列车|我觉得她还是回家了/.test(line))return line;
   });
   if(CITY_LIFE_CAPTURE)await page.screenshot({path:CITY_LIFE_CAPTURE+'-street-'+mobile+'.png'});
   const result=await page.evaluate(async()=>{
    const {region,simulate}=await import('/city2d-region.js');
    const {expand}=await import('/city2d-roam.js');
    const {routineScene}=await import('/city2d-routine.js');
    const data=await fetch('/api/world/society?crew=0').then(r=>r.json());
    const map=expand(region(simulate(0)),0,()=>{});
    map.syncFronts(data.firms);
    const {x,y}=document.querySelector('#game').dataset;
    const tile=map.at(+x,+y);
    const people=routineScene(map,[tile],'street',data.firms,data.now,data.routines);
    return {venue:tile.lots[3].name,chat:people.filter(q=>q.activity==='聊电影').map(q=>q.name),
     attendees:data.firms[0].cityVenues.find(v=>v.kind==='电影院').visits};
   });
   assert.equal(result.venue,'商业中心电影院');
   assert.equal(result.attendees,previous);
   assert.deepEqual(result.chat.sort(),['林青禾','许子涵'].sort());
   console.log(mobile?'touch':'desktop',result,await speech.jsonValue());
   await click(page.locator('#civic'));
   const door=page.locator('#society article').filter({hasText:'已到 · 商业中心电影院'});
   try{
    await click(door.getByRole('button',{name:'到店消费 · 支付 15 元'}));
    await door.getByText(/今天已到访 · 实付 15 元/).waitFor();
   }catch(error){
    console.error('Payment',await page.locator('#society footer').textContent(),await door.allInnerTexts());
    throw error;
   }
   assert.match(await page.locator('#society output').innerText(),/1985 元/);
   assert.equal(await door.getByRole('button').count(),0);
   previous++;
   const after=await page.evaluate(()=>fetch('/api/world/society?crew=0').then(r=>r.json()));
   assert.equal(after.account.deposit,1985);
   assert.equal(after.firms[0].cityVenues.find(v=>v.kind==='电影院').visits,previous);
   if(CITY_LIFE_CAPTURE)await page.screenshot({path:CITY_LIFE_CAPTURE+'-payment-'+mobile+'.png'});
   await page.close();
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
