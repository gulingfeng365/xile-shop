// CITY_NATIONAL=1 SOCIETY_CITY_LIFE=isolated node tools/with-society-preview.mjs node development/society/world63-city-life.browser.cjs
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {CITY_URL,CHROMIUM_PATH,CITY_LIFE_CAPTURE}=process.env;
assert.match(CITY_URL??'',/^http:\/\/127\.0\.0\.1:\d+$/);

async function run(){
 const browser=await chromium.launch({executablePath:CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const errors=[];
  for(const mobile of [false,true]){
   const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1240,height:840},isMobile:mobile,hasTouch:mobile});
   page.setDefaultTimeout(18000);
   page.on('pageerror',e=>errors.push(e.message));
   const click=locator=>mobile?locator.tap():locator.click();
   await page.goto(CITY_URL+'/city2d',{waitUntil:'domcontentloaded'});
   await click(page.locator('#civic'));
   const box=page.locator('#society article').filter({hasText:'朋友去哪儿'});
   await box.waitFor();
   assert.equal(await box.locator('button').count(),6);
   await click(box.locator('summary'));
   assert.match(await box.innerText(),/电影院 · 租赁 · 累计收入 30 元/);
   assert.equal(await box.evaluate(el=>el.scrollWidth<=el.clientWidth),true);
   if(CITY_LIFE_CAPTURE)await page.screenshot({path:CITY_LIFE_CAPTURE+'-panel-'+mobile+'.png'});
   await click(box.getByRole('button',{name:/电影院/}));
   await page.getByText('下一站下车',{exact:true}).waitFor();
   await page.waitForFunction(()=>document.querySelector('#game').dataset.near==='road-966376559');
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
   assert.equal(result.attendees,2);
   assert.deepEqual(result.chat.sort(),['林青禾','许子涵'].sort());
   if(CITY_LIFE_CAPTURE)await page.screenshot({path:CITY_LIFE_CAPTURE+'-street-'+mobile+'.png'});
   console.log(mobile?'touch':'desktop',result);
   await page.close();
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
