import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {guest,sandbox} from './preview.mjs';
import {create,act} from './model.mjs';
import {writeState} from './storage.mjs';
import {lifeFamilyMode} from './world63-national-life-family.mjs';
import {lifeReportMode,lifeNamespace} from './world63-national-life-report.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';

const number=n=>n.toLocaleString('zh-CN');
const meals={cooking:['买菜自炊','买菜'],restaurant:['餐厅堂食','餐厅堂食'],
 delivery:['外卖','等候和接收外卖'],community:['社区简餐','社区取餐']};

async function checkAreaMenu(page,r){
 if(r.pensions!==undefined){
  const pool=page.locator('[data-life-income="'+(r.district??'national')+'"]');
  await pool.locator('summary').click({timeout:5000});
  const values=await pool.locator('dd').allInnerTexts();
  assert.deepEqual(values,[r.pensions,r.incomeSupport,r.contributions].map(number));
  assert.equal(r.pensions+r.incomeSupport,r.contributions);
  assert.ok(r.contributions<=Math.floor(r.earned*12/100));
  await pool.locator('summary').click();
 }
 const menu=page.locator('[data-life-dining="'+(r.district??'national')+'"]');
 await menu.locator('summary').click({timeout:5000});
 const values=await menu.locator('dl > div').evaluateAll(rows=>Object.fromEntries(
  rows.map(row=>[row.querySelector('dt').innerText,row.querySelector('dd').innerText])));
 const keys={'单位食堂（份）':'workMeals','学校食堂（份）':'schoolMeals','买菜自炊（份）':'homeCooked',
  '餐厅堂食（份）':'restaurantMeals','外卖（份）':'deliveryMeals','社区简餐（份）':'communityMeals',
  晚餐订单:'mealOrders',外卖订单:'deliveries',餐包金额:'packSales',其他餐食及食材:'mealSales',
  餐费抵扣:'mealAid',获得抵扣的家庭:'aidHomes',家庭实付:'spent'};
 assert.equal(r.mealAid,0);assert.equal(r.aidHomes,0); // First day: no prior sales.
 assert.equal(r.spent,r.mealSales+r.packSales-r.mealAid);
 for(const [label,key] of Object.entries(keys))assert.equal(values[label],number(r[key]),key);
 assert.match(await menu.innerText(),/0\.249.*3\.63/);
 await menu.locator('summary').click();
}

async function checkSettlementMenu(control,r){
 if(r.pensions!==undefined){
  const total=await control('income').innerText();
  for(const label of ['养老金 +'+number(r.pensions),'收入补助 +'+number(r.incomeSupport),'缴费 −'+number(r.contributions)])
   assert.ok(total.includes(label),label);
 }
 const menu=control('food');
 await menu.locator('summary').click();
 const rendered=await menu.innerText();
 for(const [label,key] of [['单位','workMeals'],['学校','schoolMeals'],['自炊','homeCooked'],
  ['堂食','restaurantMeals'],['外卖','deliveryMeals'],['社区简餐','communityMeals'],['实付','spent']])
  assert.ok(rendered.includes(label+' '+number(r[key])+(key==='spent'?' 联邦币':' 份')),key);
 assert.match(rendered,/抵扣 0，实付/);
 await menu.locator('summary').click();
}

async function checkHouseholdMenu(control,h,coverage){
 const {members,receipt:b,closingCash}=h;
 assert.equal(b.mealAid,0);
 assert.equal(b.spent,b.packSales+b.mealSales-b.mealAid);
 let income=h.earned+b.benefit;
 if(b.pensions!==undefined){
  income+=b.pensions+b.incomeSupport-b.contributions;
  assert.equal(b.incomeDays,1);assert.equal(b.periodIncome,income);
  const total=await control('budget').innerText();
  for(const label of ['养老金 +'+number(b.pensions),'收入补助 +'+number(b.incomeSupport),'缴费 −'+number(b.contributions)])
   assert.ok(total.includes(label),label);
  assert.ok((await control('period-income').innerText()).includes('本月累计 '+number(income)+' 联邦币（已结算 1 天'));
 }
 assert.equal(b.openingCash+income,closingCash+b.spent);
 assert.equal(b.openingPantry+b.incoming+b.otherPortions+b.received,h.pantry+h.served+b.donated);
 assert.equal(await control('receipt').innerText(),'餐包 '+number(b.packSales)+'，其他餐食和食材 '+number(b.mealSales)+
  '，餐费抵扣 0，实付 '+number(b.spent)+' 联邦币。');
 assert.ok((await control('budget').innerText()).includes('全家进餐 '+number(h.served)+' 份'));
 if(!b.bought&&b.otherPortions&&h.served)coverage.add('withoutPacks');
 const cards=control('member'),adults=members.filter(m=>m.ageGroup!=='minor').length;
 assert.equal(await cards.count(),members.length);
 const share=(total,i)=>Math.floor(total/adults)+Number(i<total%adults);
 let adult=0;
 await control('minute').fill('690');
 for(const [i,p] of members.entries()){
  const card=cards.nth(i);
  assert.equal(await card.getAttribute('data-local'),String(p.local));
  const wallet=await card.locator('[data-street="pocket"]').innerText();
  if(p.ageGroup==='minor'){
   assert.equal(p.openingPocket,0);assert.equal(p.pocket,0);
   assert.match(wallet,/未成年.*钱包 0/);coverage.add('minor');
  }else{
   assert.equal(p.openingPocket,share(b.openingCash,adult));
   assert.equal(p.pocket,share(closingCash,adult++));
   assert.equal(wallet,'钱包 · 日初 '+number(p.openingPocket)+' → 日末 '+number(p.pocket)+' 联邦币');
   if(adults>1)coverage.add('sharedWallet');
  }
  const lunch=card.locator('[data-street="lunch"]');
  assert.equal(await lunch.count(),Number(!!p.lunch));
  if(!p.lunch)continue;
  coverage.add(p.lunch);
  const work=p.lunch==='work';
  assert.match(await lunch.innerText(),work?/单位食堂.*计入带薪班次/:/学校食堂/);
  assert.match(await card.locator('[data-street="now"]').innerText(),work?/11:30.*在岗用餐/:/11:30.*学校食堂用餐/);
  if(work){
   const minutes=p.timeline.reduce((n,[a,z,task])=>n+(['workLunch','working','delivering'].includes(task)?z-a:0),0);
   assert.equal(minutes,240*p.paidShifts);
   assert.ok((await card.innerText()).includes('出勤 '+p.paidShifts+' 班'));
  }
 }
 await control('minute').fill('710');
 for(const [i,p] of members.entries())if(p.lunch)
  assert.match(await cards.nth(i).locator('[data-street="now"]').innerText(),p.lunch==='work'?/11:50 · 在岗$/:/11:50 · 学习$/);
 const o=b.order;
 if(!o){assert.equal(await control('order').count(),0);return}
 const [label,activity]=meals[o.kind],jump=control('order'),title=await jump.innerText();
 assert.ok(title.includes(label)&&title.includes(o.count+' 份 · '+number(o.paid)+' 联邦币'));
 if(o.item)assert.ok(title.includes(o.item));
 await jump.click();
 assert.equal(await control('minute').inputValue(),String(o.start));
 assert.equal(await control('play').getAttribute('aria-pressed'),'false');
 const who=cards.nth(o.adult-h.first);
 assert.equal(await who.getAttribute('data-selected'),'true');
 const following=await control('following').innerText();
 assert.ok(following.includes('模型居民 '+o.adult+' · ')&&following.includes(activity),following);
 if(o.kind==='restaurant')for(const [i,p] of members.entries()){
  const companion=p.ageGroup==='minor'&&p.lunch;
  assert.match(await cards.nth(i).locator('[data-street="now"]').innerText(),companion?/陪同家人/:/餐厅堂食/);
 }
 if(o.kind==='cooking'){
  const cook=members.findIndex(p=>p.timeline.some(s=>s[2]==='cooking'));
  assert.ok(cook>=0,'market pickup followed by home cooking');
  const step=members[cook].timeline.find(s=>s[2]==='cooking');
  await control('minute').fill(String(step[0]));
  assert.match(await cards.nth(cook).locator('[data-street="now"]').innerText(),/自炊/);
 }
 coverage.add(o.kind);
}

// Resolve a single real traveller at departure. Subsequent checks move the
// existing household clock, including the minute of reversal and journey end.
async function checkDinnerTrip(control,trip,main,calls,coverage){
 const {group,minute}=trip.query,[,kind,start]=group.split(':');
 const rider=kind==='courier',h=trip.answer.family,p=h.members[h.local-h.first];
 const slider=control('minute'),select=control('group'),scene=control('scene');
 assert.equal(minute,+start);
 await slider.fill(String(minute-1));
 await control(rider?'courier':'meal').click();
 assert.equal(await slider.inputValue(),start);
 await select.selectOption(group);
 const before=calls.length;
 if(rider){
  const position=await scene.evaluate(c=>({x:c.clientWidth*.5,y:c.clientHeight*.9-7}));
  await scene.click({position});
 }else await control('traveller').click();
 await control('budget').waitFor({timeout:6000});
 assert.equal(await control('resident').inputValue(),String(h.local));
 assert.equal(await control('play').getAttribute('aria-pressed'),'false');
 const following=control('following');
 const option=select.locator('option[value="'+group+'"]');
 if(rider){
  assert.equal(p.occupation,'快递员');assert.equal(p.work.destination,main.id);
  assert.equal(p.paidShifts,2);
  assert.match(await following.innerText(),/骑行送餐/);
  assert.match(await option.textContent(),/配送.*送餐/);
  const card=control('member').nth(h.local-h.first);
  const turn=card.locator('[data-street="segment"][data-minute="'+(minute+15)+'"]');
  assert.match(await turn.innerText(),/骑行回站/);
  await turn.click({timeout:4000});
  assert.equal(await slider.inputValue(),String(minute+15));
  assert.match(await following.innerText(),/骑行回站/);
  assert.match(await option.textContent(),/配送.*回程/);
  await slider.fill(String(minute+29));
  assert.match(await following.innerText(),/骑行回站/);
 }else{
  const label={market:/买菜/,restaurant:/餐厅堂食|陪同家人/,community:/社区取餐/}[kind];
  assert.match(await following.innerText(),label);
  assert.match(await following.innerText(),/步行/);
  assert.match(await option.textContent(),/去程/);
  await slider.fill(String(minute+main.shopWalk));
  assert.equal(await option.count(),0);
  assert.match(await following.innerText(),/到店/);
  await slider.fill(String(minute+59));
  assert.match(await following.innerText(),label);
  if(main.shopWalk>1){
   assert.match(await following.innerText(),/步行/);
   assert.match(await option.textContent(),/返家/);
  }else assert.equal(await option.count(),0);
 }
 await slider.fill(String(minute+(rider?30:60)));
 assert.equal(await option.count(),0);
 assert.equal(calls.length,before+1);
 assert.equal(calls.at(-1).group,group);
 coverage.add('trip:'+kind);
 await control('close').click();
}

test('signed population panel shows occupied opening slots before any hiring and keeps the current ledger separate',
 {skip:!process.env.PLAYWRIGHT_MODULE||!process.env.STREET_CHROMIUM},async t=>{
 const {chromium}=await import(process.env.PLAYWRIGHT_MODULE);
 const env=sandbox(),{db}=env;
 t.after(()=>db.close());
 const {id,token}=await guest(db);
 const now=1700000000000,epochId='national-initial-world.formal.v2';
 const body=process.env.NATIONAL_LIFE_REPORT?readFileSync(process.env.NATIONAL_LIFE_REPORT):null;
 const objects=body?JSON.parse(body):null;
 const samples=objects?JSON.parse(readFileSync(process.env.NATIONAL_LIFE_REPORT+'.families.json')):[];
 const calls=[];
 const published=objects?JSON.parse(Object.entries(objects).find(([key])=>key.endsWith('/reports/1'))[1]):null;
 const epochAt=published?.epochAt??now-1000;
 db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify({now,format:2}));
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epochId,'initial-national-world',0,2,epochAt);
 const state=create(now);
 act(state,id,{type:'shop',firm:6,price:18});
 await env.XILE_DB.batch(writeState(env.XILE_DB,state,7));
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now+1000,rate:50,revision:2})}});
 const reads=[];
 if(published)Object.assign(env,{WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({protocol:'world63-dual-phase-v1',worldMs:now+1000,motionMs:now+1000,rate:1.5,revision:2,paused:false})},
  WORLD63_NATIONAL_LIFE_HOUSEHOLDS:lifeFamilyMode,
  WORLD63_NATIONAL_LIFE_READER:{readHousehold:async q=>{
   calls.push(q);
   return samples.find(s=>Object.keys(q).every(k=>s.query[k]===q[k]))?.answer??null;
  }},
  WORLD63_NATIONAL_LIFE_SOURCE:published.root,WORLD63_NATIONAL_LIFE_VIEW:lifeReportMode,
  WORLD63_NATIONAL_LIFE_ARCHIVE:{get:async key=>{
   reads.push(key);
   if(!Object.hasOwn(objects,key))return null;
   const body=Buffer.from(objects[key]);
   const customMetadata={digest:createHash('sha256').update(body).digest('hex')};
   return {size:body.length,customMetadata,arrayBuffer:()=>new Uint8Array(body).buffer};
  }}});
 const app=world63OwnerEntry({}),origin='https://opening.invalid';
 const source=readFileSync(new URL('../../site/city2d-formal-population-panel.js',import.meta.url),'utf8');
 const before=db.prepare('SELECT total_changes() n').get().n;
 const motion=readFileSync(new URL('../../site/city2d-national-life-motion.js',import.meta.url),'utf8');
 const street=readFileSync(new URL('../../site/city2d-national-life-street.js',import.meta.url),'utf8');
 const views=objects?Object.entries(objects).filter(([k])=>k.includes('/street/')).map(([,v])=>JSON.parse(v)):[];
 const dining=published?.totals.packSales!==undefined;
 // The first and last local numbers are already covered. Query any extra
 // real dinner receipts once each, independent of district or export order.
 const extras=views.slice(0,2).map(v=>{
  if(!dining)return [];
  const main=v.places.find(p=>p.busRiders),cases=new Map();
  for(const {query:q,answer:{family:h}} of samples){
   if(q.district===v.district&&q.place===main.id&&q.local>1&&q.local<main.population&&h.receipt.order)
    cases.set(q.local,h);
  }
  return [...cases.values()];
 });
 const trips=views.slice(0,2).map(v=>{
  const main=v.places.find(p=>p.busRiders),groups=new Map();
  for(const s of samples){
   const q=s.query;
   if(q.district!==v.district||q.place!==main.id||!q.group?.startsWith('meal:')||q.after!==0)continue;
   const [,kind,start]=q.group.split(':');
   if(q.minute===+start&&!groups.has(kind))groups.set(kind,s);
  }
  return [...groups.values()];
 });
 const browser=await chromium.launch({executablePath:process.env.STREET_CHROMIUM,headless:true});
 t.after(()=>browser.close());
 for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:844}});
  const errors=[],coverage=new Set();
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
   const request=route.request(),url=new URL(request.url());
   if(url.origin!==origin)return route.abort();
   if(url.pathname==='/')return route.fulfill({contentType:'text/html;charset=utf-8',
     body:'<main></main><script type="module">import {mountFormalPopulationPanel} from "/panel.js";mountFormalPopulationPanel(document.querySelector("main"))</script>'});
   if(url.pathname==='/city2d-national-life-motion.js')return route.fulfill({contentType:'text/javascript;charset=utf-8',body:motion});
   if(url.pathname==='/city2d-national-life-street.js')return route.fulfill({contentType:'text/javascript;charset=utf-8',body:street});
   if(url.pathname==='/panel.js')return route.fulfill({contentType:'text/javascript;charset=utf-8',body:source});
   if(url.pathname!=='/api/world/world63/society'||request.method()!=='GET')return route.abort();
   const res=await app.fetch(new Request(url,{headers:{Cookie:'__Host-xile_session='+token,
    'X-Xile-Map-Mode':request.headers()['x-xile-map-mode']}}),env);
   return route.fulfill({status:res.status,body:await res.text(),contentType:'application/json'});
  });
  await page.goto(origin);
  await page.getByText('全国人口与编号查询',{exact:true}).click();
  await page.getByText('开局已有工作',{exact:true}).waitFor({timeout:5000});
  const n=await page.locator('dl').filter({hasText:'开局已有工作'}).innerText();
  assert.match(n,/11,791,445/);assert.match(n,/887,518/);
  if(published){
   await page.getByText('全国生活模拟 · 第 1 天',{exact:true}).waitFor({timeout:5000});
   if(dining)await checkAreaMenu(page,published.totals);
   if(published.totals.paidShifts!==undefined){
    await page.getByText('职业变化与家庭消费',{exact:true}).click();
    const extended=await page.locator('dl').filter({hasText:'获薪班次'}).innerText();
    assert.ok(extended.includes(published.totals.paidShifts.toLocaleString('zh-CN'))&&
     extended.includes(published.totals.unaffordable.toLocaleString('zh-CN')));
   }
   const section=await page.locator('dl').filter({hasText:'当天出勤'}).innerText();
   for(const k of ['worked','shoppers','spent','hungry'])
    assert.ok(section.includes(published.totals[k].toLocaleString('zh-CN')),k);
  }
  await page.getByText('查看 12 个行业的开局就业和空缺').click();
  assert.equal(await page.locator('p').filter({hasText:/已就业 .* 人 · 空缺/}).count(),12);
  await page.getByLabel('人口编号',{exact:true}).fill('1');
  await page.getByText('查询编号',{exact:true}).click();
  await page.getByText(/开局模型单位/).waitFor({timeout:5000});
  assert.match(await page.locator('main').innerText(),/岗位任务 · 窗口办事员/);
  await page.getByLabel('按地区查询人口').selectOption({index:1});
  await page.getByText('本区开局就业模型').waitFor({timeout:5000});
  if(published){
   await page.getByText('本区生活模拟 · 第 1 天',{exact:true}).waitFor({timeout:5000});
   const local=await page.locator('dl').filter({hasText:'当天出勤'}).last().innerText();
   assert.ok(local.includes(published.rows[0].worked.toLocaleString('zh-CN')));
   assert.equal(views.length,3);
   for(const [i,view] of views.slice(0,2).entries()){
    if(i)await page.getByLabel('按地区查询人口').selectOption(view.district);
    const streetLink=page.getByText('查看本区 '+view.places.length+' 个聚居点的街面回放',{exact:true});
    if(dining)await checkAreaMenu(page,published.rows.find(r=>r.district===view.district));
    await streetLink.click({timeout:6000});
    const control=k=>page.locator('[data-life-street] [data-street="'+k+'"]');
    const select=control('place'),minute=control('minute'),scene=control('scene');
    await select.waitFor({timeout:5000});
    assert.equal(await select.locator('option').count(),view.places.length);
    await select.selectOption(view.places.at(-1).id);
    assert.ok((await control('daily').innerText()).includes(view.places.at(-1).shoppers.toLocaleString('zh-CN')));
    const main=view.places.find(p=>p.busRiders);
    await select.selectOption(main.id);
    if(dining)await checkSettlementMenu(control,main);
    await minute.fill('0');
    const night=await scene.evaluate(c=>c.toDataURL());
    for(const move of ['out','back','shop','bus']){
     assert.equal(await control(move).isEnabled(),true,move);
     await control(move).click();
     const time=Number(await minute.inputValue());
     const counts=await scene.getAttribute('aria-label');
     assert.ok(time>0&&time<1440&&counts.length>30);
     if(move==='shop')assert.ok(time>=1080);
     if(move==='bus')assert.match(counts,/乘车[1-9]/);
    }
    assert.notEqual(await scene.evaluate(c=>c.toDataURL()),night);
    const riders=samples.filter(s=>s.query.place===main.id&&s.query.group?.startsWith('ride:bus:'));
    assert.equal(riders.length,2);
    const [first,second]=riders;
    await minute.fill(String(first.query.minute));
    await control('group').selectOption(first.query.group);
    if(i){
     // The outbound bus is at its boarding stop in the first minute.
     const position=await scene.evaluate(c=>({x:c.clientWidth*(.155+.25*.69),
      y:c.clientHeight*.96-17*Math.min(1.3,c.clientWidth/410,c.clientHeight/207)}));
     await scene.click({position});
    }else await scene.press('Enter');
    await control('budget').waitFor({timeout:6000});
    assert.equal(await control('resident').inputValue(),String(first.answer.family.local));
    assert.match(await control('following').innerText(),/乘车/);
    await control('next-traveller').click();
    await page.locator('[data-street="member"][data-selected="true"][data-local="'+second.answer.family.local+'"]').waitFor({timeout:6000});
    assert.equal(await control('resident').inputValue(),String(second.answer.family.local));
    const selectedCard=page.locator('[data-street="member"][data-selected="true"]');
    await selectedCard.locator('[data-street="segment"]').filter({hasText:'在岗'}).first().click();
    assert.match(await control('following').innerText(),/在岗/);
    assert.equal(await control('next-traveller').isVisible(),false);
    await control('close').click();
    for(const trip of trips[i])await checkDinnerTrip(control,trip,main,calls,coverage);
    const selected=samples.find(s=>s.query.place===main.id&&s.query.local===main.population).answer.family;
    await control('resident').fill(String(main.population));
    await control('lookup').click();
    await control('budget').waitFor({timeout:6000});
    assert.equal(await control('member').count(),selected.members.length);
    assert.equal(await control('next').isDisabled(),true);
    if(dining)await checkHouseholdMenu(control,selected,coverage);
    const text=await control('family').innerText();
    for(const member of selected.members){
     if(member.openingOccupation)assert.ok(text.includes(member.openingOccupation));
     if(member.work){
      assert.ok(text.includes(member.work.name)&&text.includes(member.work.duty));
      assert.ok(text.includes('每班 '+member.work.pay+' 联邦币'));
     }
    }
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    if(i&&process.env.NATIONAL_LIFE_SCREEN)
     await page.locator('[data-life-street]').screenshot({path:process.env.NATIONAL_LIFE_SCREEN+'-family-'+width+'.png'});
    await control('close').click();
    await control('resident').fill('1');
    await control('resident').press('Enter');
    await control('budget').waitFor({timeout:6000});
    assert.equal(await control('prev').isDisabled(),true);
    if(dining){
     const firstHome=samples.find(s=>s.query.place===main.id&&s.query.local===1).answer.family;
     await checkHouseholdMenu(control,firstHome,coverage);
     for(const family of extras[i]){
      await control('close').click();
      await control('resident').fill(String(family.local));
      await control('lookup').click();
      await control('budget').waitFor({timeout:6000});
      await checkHouseholdMenu(control,family,coverage);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
     }
    }
    await control('close').click();
    assert.equal(await control('member').count(),0);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    if(i&&process.env.NATIONAL_LIFE_SCREEN)
     await page.locator('[data-life-street]').screenshot({path:process.env.NATIONAL_LIFE_SCREEN+'-'+width+'.png'});
    const at=Number(await minute.inputValue());
    // An element screenshot can still be restoring scroll when the page is
    // taller than the phone viewport. Centre the control before tapping it.
    await control('play').evaluate(p=>p.scrollIntoView({block:'center',behavior:'instant'}));
    assert.equal(await control('play').getAttribute('aria-pressed'),'false');
    await control('play').click();
    assert.equal(await control('play').getAttribute('aria-pressed'),'true');
    await page.waitForFunction(x=>Number(document.querySelector('[data-street="minute"]').value)!==x,at,{timeout:5000,polling:100});
    await streetLink.click();
    await page.locator('[data-life-street]').waitFor({state:'detached',timeout:3000});
   }
   if(dining)for(const kind of [...Object.keys(meals),'school','work','sharedWallet','minor','withoutPacks'])
    assert.ok(coverage.has(kind),'missing signed household case '+kind+' at '+width+'px');
   if(published.totals.pensions!==undefined||trips.flat().length)
    for(const kind of ['market','restaurant','community','courier'])
     assert.ok(coverage.has('trip:'+kind),'missing dinner trip '+kind+' at '+width+'px');
   const finder=page.getByLabel('全国模拟居民序号',{exact:true});
   const called=calls.length;
   await finder.fill('25000001');await finder.press('Enter');
   await page.getByText('请输入 1 到 25000000 之间的整数。',{exact:true}).waitFor({timeout:3000});
   assert.equal(calls.length,called);
   await finder.fill('25000000');await finder.press('Enter');
   const end=views.at(-1),last=end.places.at(-1);
   await page.locator('[data-street="budget"]').waitFor({timeout:6000});
   const selected=page.locator('[data-street="member"][data-selected="true"]');
   assert.equal(await selected.getAttribute('data-local'),String(last.population));
   assert.equal(await page.getByLabel('按地区查询人口').inputValue(),end.district);
   assert.equal(await page.getByLabel('选择聚居点').inputValue(),last.id);
   assert.equal(await page.locator('[data-street="member"]').count(),4);
   assert.equal(await page.locator('[data-street="work"]').count(),2);
   assert.equal(await page.locator('[data-street="next"]').isDisabled(),true);
   assert.ok((await page.getByText(/全国模拟居民 25,000,000/).innerText()).includes('本地序号'));
   if(process.env.NATIONAL_LIFE_SCREEN)
    await page.locator('[data-life-street]').screenshot({path:process.env.NATIONAL_LIFE_SCREEN+'-last-'+width+'.png'});
  }
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);
  await page.close();
 }
 if(published){
  const prefix=lifeNamespace({epochId,epochAt},published.root);
  const series=['progress','reports/1','national-life/'+published.root+'/1/complete'].map(k=>prefix+k);
  const last=[...series,prefix+'national-life/'+published.root+'/1/street/'+views.at(-1).district];
  const one=[...series,...views.slice(0,2).flatMap((v,i)=>{
   const district=[...series,prefix+'national-life/'+published.root+'/1/street/'+v.district];
   return [...district,...Array.from({length:4+extras[i].length+trips[i].length},()=>[...district,prefix+'progress']).flat()];
  }),...last,...last,prefix+'progress'];
  assert.equal(calls.length,2*(9+extras.flat().length+trips.flat().length));
  assert.deepEqual(reads,[...one,...one]);
 }
 assert.equal(db.prepare('SELECT total_changes() n').get().n,before);
});
