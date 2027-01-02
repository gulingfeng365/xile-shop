import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {previewMarkup,comparisonFixture} from '../fixtures/page.mjs';
import {statsFixture,testService} from '../fixtures/statistics.mjs';
import {switchName} from '../src/index.mjs';

const path='/api/world/world63/society?feed=national-statistics';
const browserPath=process.env.CHROMIUM_PATH,driver=process.env.PLAYWRIGHT_MODULE;

test('the isolated scenario has 63 city comparisons, 120 monthly points and no overlaid public records',async t=>{
  const f=await statsFixture();
  t.after(f.close);
  const scenario=comparisonFixture(),opts={owner:true,enabled:true,scenario};
  assert.deepEqual(scenario.wages,[480600,360585,757476,549400]);
  assert.deepEqual(scenario.areas[0].incomes.low,[360585,293259,463341,-102756,-22756,1]);
  assert.equal(scenario.areas.length,63);
  assert.deepEqual(scenario.familyCash.map(r=>r.policy),['operating']);
  for(const {months} of scenario.familyCash)for(const q of months){
    assert.equal(q.records.length,64);
    assert.equal(q.payments.length,64);
    for(const [i,a] of q.payments.entries()){
      assert.equal(a[2],a[3]+a[4]);
      assert.equal(a[4]+a[5],q.records[i][2]);
      assert.equal(a[6],q.records[i][3]);
      assert.ok(a[1]<=a[0]&&a[8]<=a[7]);
    }
    for(const [i,n] of q.payments[0].entries()){
      const parts=q.payments.slice(1).map(r=>r[i]);
      assert.equal(n,i===12?Math.min(...parts):parts.reduce((s,r)=>s+r,0));
    }
    for(const [i,n] of q.records[0].entries())assert.equal(n,q.records.slice(1).reduce((a,r)=>a+r[i],0));
  }
  assert.doesNotMatch(JSON.stringify(scenario.familyCash),/Seal|digest|actor|slot|alias|account/);
  assert.equal(scenario.scenarios.demand.length,120);
  assert.equal(scenario.rent.regions.length,64);
  assert.doesNotMatch(JSON.stringify(scenario.rent),/receipt|digest|actor|payee|groups|band|identity/);
  for(const [i,x] of scenario.rent.regions[0].entries()){
    const total=scenario.rent.regions.slice(1).reduce((s,r)=>s+r[i],0);
    if(i===3)assert.ok(x<=total);
    else if(i===4)assert.ok(x>=total);
    else assert.ok(Math.abs(x-total)<1e-5);
  }
  const {byArea,periods,funding}=scenario.accounts;
  assert.equal(byArea.length,372);
  assert.equal(periods.length,10);
  for(const [level,total] of [['state',12],['city',63],['district',296]]){
    assert.equal(byArea.filter(a=>a[2]===level).length,total);
  }
  for(const [id,,layer,,rows] of byArea){
    if(layer==='district')continue;
    const children=byArea.filter(a=>a[3]===id&&a[0]!==id);
    for(const [i,r] of rows.entries())for(const k of [0,1,4,5,6,7,8,9,10,11,12,14])
      assert.equal(r[k],children.reduce((s,a)=>s+a[4][i][k],0));
  }
  assert.equal(funding.length,3);
  for(const [,months] of funding)for(const [i,r] of months.entries()){
    if(i)assert.equal(r[1],months[i-1][6]);
    assert.equal(r[1]+r[5],r[6]+r[3]);
  }
  const raw=await (await f.get({html:true,suffix:''})).text();
  const old=await (await f.get({html:true,suffix:'',owner:false})).text();
  assert.equal(previewMarkup(raw,{...opts,enabled:false}),raw);
  assert.equal(previewMarkup(raw,{...opts,owner:false}),raw);
  assert.equal(previewMarkup(old,opts),old);
  const html=previewMarkup(raw,{...opts,scenario:{note:'</script><script>throw 5</script>'}});
  assert.equal(html.match(/<script/g).length,1);
  assert.equal(html.match(/<style/g).length,1);
  assert.match(html,/\\u003c\/script>/);
  assert.doesNotMatch(html,/throw 5<\/script>/);
});

for(const [width,height] of [[1280,800],[390,844],[320,720]])test('R849 authenticated economy page '+width+'px, denial, retry, no data and rollback',
  {skip:!driver||!browserPath,timeout:60000},async t=>{
    const {chromium}=await import(driver);
    const f=await statsFixture();
    t.after(f.close);
    const browser=await chromium.launch({executablePath:browserPath,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
    t.after(()=>browser.close());
    const page=await browser.newPage({viewport:{width,height},locale:'zh-CN'});
    page.setDefaultTimeout(7000);
    const scenario=comparisonFixture();
    const faults=[],requested=[];
    let owner=true,error=false,enabled=true,rows=[f.record(1),f.record(2),f.record(1,{cohort:'approved-model'})];
    page.on('pageerror',e=>faults.push(e.message));
    page.on('console',m=>{if(/Content Security Policy|Refused to/.test(m.text()))faults.push(m.text())});
    await page.route('**/*',async route=>{
      const request=route.request(),u=new URL(request.url()),html=request.resourceType()==='document';
      if(u.origin!=='https://bureau.invalid'||u.pathname!=='/api/world/world63/society'||
        u.searchParams.get('feed')!=='national-statistics'||request.method()!=='GET'){
        faults.push('unexpected resource '+u.href);return route.abort();
      }
      const section=u.searchParams.get('section');
      requested.push(section);
      if(!html&&error)return route.fulfill({status:503,body:'unavailable'});
      const response=await f.get({suffix:html?'':u.search.slice('?feed=national-statistics'.length),owner,html});
      const {status,headers}=response;
      let body=await response.text();
      if(status===200&&html)body=previewMarkup(body,{owner,enabled,scenario});
      if(status===200&&!html&&section==='economy'){
        const {env,service}=testService(f.head,rows);
        env[switchName]=enabled;
        body=JSON.stringify(await service.decorate(JSON.parse(body)));
      }
      await route.fulfill({status,body,headers:Object.fromEntries(headers)});
    });
    const visit=async()=>{
      // Same-document hash navigation would retain the previous session.
      await page.goto('about:blank');
      await page.goto('https://bureau.invalid'+path+'#section=economy');
    };
    const panel=page.locator('.xl5_macro_panel'),notice=page.locator('#notice');
    const caption=label=>panel.getByRole('button',{name:label,exact:true});
    const pick=(key,x)=>panel.getByLabel(key,{exact:true}).selectOption(String(x));
    const old=page.locator('.financial');
    const overflow=()=>page.evaluate(()=>Math.max(document.documentElement.scrollWidth-innerWidth,
      ...[...document.querySelectorAll('.xl5_macro_panel,.xm-body,.xm-line,.xm-value,.xm-tools,.xm-tabs')].map(el=>el.scrollWidth-el.clientWidth)));
    async function capture(suffix){
      assert.equal(await overflow(),0);
      if(process.env.XL5_MACRO_SHOTS==='1')await page.screenshot({path:join(tmpdir(),'xl5_macro_'+width+'_'+suffix+'.png')});
    }
    const initial=f.count();
    await visit();
    await panel.waitFor();
    assert.ok(await old.count()>=5);
    assert.match(await panel.innerText(),/-14\.85%/);
    await capture('chart');
    await pick('对照情景','supply');
    assert.match(await panel.innerText(),/-11\.26%/);
    await pick('时长',120);
    await pick('查看月份',120);
    assert.match(await panel.innerText(),/2035-12/);
    await pick('时长',12);
    assert.equal(await panel.getByLabel('查看月份').inputValue(),'12');
    await caption('年度核算').click();
    assert.match(await panel.innerText(),/94,911\.52/);
    assert.match(await panel.innerText(),/92,330\.88/);
    assert.match(await panel.innerText(),/104,781\.01/);
    await capture('annual');
    for(const [level,total] of [['state',12],['city',63],['district',296]]){
      await pick('核算层级',level);
      assert.equal(await panel.getByLabel('核算地区').locator('option').count(),total);
      if(level==='city'){
        await pick('核算地区','YD-XL-XLC');
        assert.match(await panel.innerText(),/喜乐城 · 2026 年/);
        assert.match(await panel.innerText(),/3,213\.32 亿/);
      }
    }
    await pick('核算地区','YD-XL-XLC-YX');
    assert.equal(await overflow(),0);
    await pick('核算年份',9);
    assert.match(await panel.innerText(),/银杏区 · 2035 年/);
    assert.doesNotMatch(await panel.innerText(),/NaN|undefined|波兰/);
    await pick('核算层级','federal');
    assert.equal(await panel.getByLabel('核算地区').count(),0);
    await caption('资本订单').click();
    assert.match(await panel.innerText(),/-1\.16%/);
    assert.match(await panel.innerText(),/97\.17%/);
    await capture('orders');
    await pick('开局方案','continuing');
    assert.match(await panel.innerText(),/-16\.52%/);
    await pick('开局方案','staged');
    assert.match(await panel.innerText(),/-69\.16%/);
    await pick('采购月份',0);
    assert.match(await panel.innerText(),/没有上期数据/);
    await pick('开局方案','operating');
    await pick('采购月份',11);
    assert.match(await panel.innerText(),/2026-12/);
    await caption('63 城与购买力').click();
    assert.equal(await panel.getByLabel('城市').locator('option').count(),63);
    assert.match(await panel.innerText(),/-1,027\.56/);
    assert.match(await panel.innerText(),/-227\.56/);
    await capture('household');
    await pick('城市',scenario.areas.at(-1).id);
    await pick('家庭类型','parents');
    assert.ok((await panel.innerText()).includes(scenario.areas.at(-1).name));
    await caption('工资与银行').click();
    assert.equal(await panel.getByLabel('银行地区').locator('option').count(),64);
    assert.match(await panel.innerText(),/12,531,590/);
    assert.match(await panel.innerText(),/7,488 个候选网点/);
    assert.equal(await panel.getByLabel('银行名称').locator('option').count(),9);
    assert.match(await panel.innerText(),/全国性商业银行 9 家 · 州银行 6 家/);
    await pick('银行名称','xile-commercial');
    assert.match(await panel.innerText(),/喜乐商业银行/);
    assert.match(await panel.innerText(),/候选机构，未开通代发/);
    await pick('银行名称','wangxian');
    assert.match(await panel.innerText(),/忘羡银行/);
    assert.match(await panel.innerText(),/909,469/);
    assert.match(await panel.innerText(),/未开通代发/);
    assert.match(await panel.locator('.xm-staff').innerText(),/14,925/);
    assert.match(await panel.locator('.xm-staff').innerText(),/12,871/);
    assert.match(await panel.locator('.xm-staff').innerText(),/1,025/);
    await capture('banks');
    await panel.locator('.xm-staff').scrollIntoViewIfNeeded();
    await capture('office');
    await pick('银行地区','YD-XL-03');
    await pick('银行类型','city');
    assert.match(await panel.innerText(),/松泽银行/);
    assert.match(await panel.locator('.xm-staff').innerText(),/松泽银行在松泽市的用工/);
    assert.match(await panel.locator('.xm-staff').innerText(),/572/);
    await pick('银行类型','state');
    assert.match(await panel.innerText(),/喜乐州银行/);
    assert.match(await panel.innerText(),/喜乐州、镜湖州/);
    await pick('银行类型','cooperative');
    assert.equal(await panel.getByLabel('银行名称').locator('option').count(),5);
    assert.match(await panel.innerText(),/合作银行/);
    await capture('local');
    await caption('家庭收支').click();
    assert.equal(await panel.getByLabel('收支地区').locator('option').count(),64);
    assert.match(await panel.innerText(),/6,593,220 户/);
    assert.match(await panel.innerText(),/15\.14 亿/);
    assert.match(await panel.innerText(),/0.2578/);
    assert.match(await panel.innerText(),/未计市场租金/);
    await capture('cash');
    await pick('收支地区','YD-XL-XLC');

    assert.match(await panel.innerText(),/喜乐城 · 家庭资金/);
    assert.equal(await panel.getByLabel('收支月份').locator('option').count(),3);
    const last=await panel.getByLabel('收支月份').locator('option').last().getAttribute('value');
    await pick('收支月份',last);
    assert.match(await panel.innerText(),/0.2294/);
    assert.doesNotMatch(await panel.innerText(),/尚未核对|NaN|undefined/);
    await pick('收支明细','payments');
    assert.match(await panel.innerText(),/喜乐城 · 工资到账/);
    await pick('收支地区','YD');
    assert.match(await panel.innerText(),/12,502,235 人/);
    assert.match(await panel.innerText(),/1,783,757 人/);
    assert.match(await panel.innerText(),/59\.73/);
    assert.match(await panel.innerText(),/762\.46 亿/);
    await capture('payments');
    assert.doesNotMatch(await panel.innerText(),/NaN|undefined|个人姓名/);
    await pick('收支月份','2026-01');
    assert.match(await panel.innerText(),/640\.54/);
    assert.match(await panel.innerText(),/1,782,464 人/);
    await caption('居住压力').click();
    assert.equal(await panel.getByLabel('合并组付租比例').inputValue(),'0.5');
    assert.match(await panel.innerText(),/2,235,527 人/);
    assert.match(await panel.innerText(),/988,544 人/);
    assert.match(await panel.innerText(),/200 万至 350 万人/);
    assert.match(await panel.innerText(),/在参考区间内/);
    await capture('renters');
    await pick('合并组付租比例',0);
    assert.match(await panel.innerText(),/低于参考区间/);
    assert.match(await panel.innerText(),/1,246,983 人/);
    await pick('合并组付租比例',1);
    assert.match(await panel.innerText(),/3,224,071 人/);
    await pick('居住地区','YD-XL-XLC');
    assert.match(await panel.innerText(),/喜乐城 · 90 天预算估计/);
    assert.match(await panel.innerText(),/3,224,071 人/);
    await pick('居住地区','YD');
    await pick('租住假设','adjusted');
    assert.equal(await panel.getByLabel('合并组付租比例').count(),0);
    assert.match(await panel.innerText(),/1,246,983 人/);
    assert.match(await panel.innerText(),/17,805 人/);
    assert.match(await panel.innerText(),/1\.43%/);
    assert.match(await panel.innerText(),/0 – 158,162/);
    assert.match(await panel.innerText(),/0\.2377/);
    assert.match(await panel.innerText(),/0\.249/);
    assert.match(await panel.innerText(),/25,714 人/);
    assert.match(await panel.innerText(),/市场租住 5%/);
    await capture('rent');
    await pick('居住地区','YD-XL-XLC');
    assert.match(await panel.innerText(),/8,996 人/);
    assert.doesNotMatch(await panel.innerText(),/25,714 人/);
    await pick('租住假设','all');
    assert.match(await panel.innerText(),/151,199 户/);
    assert.doesNotMatch(await panel.innerText(),/8,996 人/);
    await pick('居住地区','YD');
    assert.match(await panel.innerText(),/452,887 户/);
    assert.match(await panel.innerText(),/3\.42%/);
    assert.match(await panel.innerText(),/614,799,032\.2/);
    await capture('allrent');
    await pick('居住地区','YD-BC-04');
    assert.match(await panel.innerText(),/无缺口/);
    assert.doesNotMatch(await panel.innerText(),/NaN|Infinity|undefined/);
    await caption('月结来源').click();
    assert.match(await panel.innerText(),/104/);
    await pick('结算月','2026-01');
    await panel.locator('summary').click();
    assert.match(await panel.innerText(),/14,800/);
    await pick('统计范围','registered');
    assert.match(await panel.innerText(),/没有可核验/);
    await pick('统计范围','approved-model');
    assert.match(await panel.innerText(),/296 \/ 296/);
    await capture('source');
    const refresh=()=>page.locator('#refresh').click();
    error=true;await refresh();
    await notice.getByText(/暂时无法核验/).waitFor();
    assert.equal(await panel.count(),0);
    assert.equal(await page.locator('#export').isDisabled(),true);
    error=false;rows=[];await refresh();await panel.waitFor();
    await caption('月结来源').click();
    assert.match(await panel.innerText(),/没有可核验/);
    owner=false;await refresh();
    await notice.getByText(/无权查看/).waitFor();
    assert.equal(await panel.count(),0);
    assert.equal(await old.count(),0);
    await visit();
    await page.locator('#content[aria-busy=false]').waitFor();
    assert.equal(await notice.innerText(),'');
    assert.equal(await page.locator('[data-section="economy"]').count(),0);
    assert.equal(await panel.count(),0);
    enabled=false;owner=true;await visit();await old.first().waitFor();
    assert.equal(await panel.count(),0);
    assert.equal(f.count(),initial);
    assert.deepEqual(faults,[]);
    t.diagnostic(JSON.stringify({width,height,requests:requested.length,extraWrites:f.count()-initial,overflow:await overflow()}));
  });
