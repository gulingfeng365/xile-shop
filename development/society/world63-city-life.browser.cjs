// CITY_NATIONAL=1 SOCIETY_CITY_LIFE=isolated node tools/with-society-preview.mjs node development/society/world63-city-life.browser.cjs
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {CITY_URL,CHROMIUM_PATH,CITY_LIFE_CAPTURE}=process.env;
assert.match(CITY_URL??'',/^http:\/\/127\.0\.0\.1:\d+$/);

async function run(){
 const browser=await chromium.launch({executablePath:CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const errors=[];
  const screens=process.argv.includes('--touch')?[true]:process.argv.includes('--desktop')?[false]:[false,true];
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
   assert.equal(await box.locator('button').count(),6);
   const cinema=box.getByRole('button',{name:/电影院/});
   assert.match(await cinema.innerText(),/在场 2 人/);
   assert.match(await cinema.innerText(),/15 元/);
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
