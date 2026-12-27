"""Invoked only by tools/national-game-check.mjs against its ephemeral test DB."""
import json, os, sys
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

origin=os.environ['CITY_URL']
assert origin.startswith('http://127.0.0.1:')
out=Path(sys.argv[1]) if len(sys.argv)>1 else None
if out:out.mkdir(parents=True,exist_ok=True)
def session(browser,role,width=1300):
    ctx=browser.new_context(viewport={'width':width,'height':850},service_workers='block')
    if role:
        ctx.add_cookies([{'name':'__Host-xile_session','value':os.environ[role],
          'domain':'127.0.0.1','path':'/','secure':True,'httpOnly':True,'sameSite':'Lax'}])
    ctx.route('**/*',lambda route:route.continue_() if route.request.url.startswith(origin+'/') else route.abort())
    return ctx
def capture(page,name):
    if out:page.screenshot(path=str(out/(name+'.png')))
def check(browser):
    for role in [None,'TEST_USER']:
        ctx=session(browser,role)
        for url in ['/lab','/_labs/national-life','/_labs/national-life.html']:
            r=ctx.request.get(origin+url)
            assert r.status==404 and 'no-store' in r.headers['cache-control']
        ctx.close()
    print('Lab unavailable to visitor and normal user',flush=True)
    ctx=session(browser,'TEST_LAB')
    page=ctx.new_page()
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)[:240]))
    page.on('console',lambda msg:print('lab',msg.text[:180],flush=True) if msg.type=='error' else None)
    r=page.goto(origin+'/lab#national-life')
    assert r.status==200, r.status
    t=page.locator('a[href="#national-life"]')
    expect(t).to_have_attribute('aria-current','page')
    app=page.frame_locator('#lab-panel')
    expect(app.locator('#clock')).to_have_text('第 1 天',timeout=30000)
    app.locator('[data-tab="homes"]').click()
    expect(app.locator('#content')).to_contain_text('8,154,066')
    app.locator('#city').select_option('0')
    expect(app.locator('#neighborhood')).to_be_visible(timeout=15000)
    app.locator('#unitDetails summary').click()
    expect(app.locator('#newLayout svg')).to_have_count(1)
    capture(page,'lab-housing')
    app.locator('[data-tab="property"]').click()
    expect(app.locator('#quotation')).to_contain_text('参考月租')
    app.locator('[data-tab="services"]').click()
    expect(app.locator('#serviceSchools')).to_contain_text('学生去向')
    app.locator('#trialCapacity').fill('0')
    app.locator('#runTrial').click()
    expect(app.locator('#clock')).to_have_text('第 2 天')
    expect(app.locator('#trialReadout')).to_contain_text('本日设定 0 个学位')
    app.locator('#trialSite').select_option(index=9)
    expect(app.locator('#trialStock')).to_be_visible()
    app.locator('#trialCapacity').fill('50')
    app.locator('#trialStock').fill('6')
    app.locator('#runTrial').click()
    expect(app.locator('#clock')).to_have_text('第 3 天')
    expect(app.locator('#trialReadout')).to_contain_text('接诊 6 人，剩余 0 份')
    before=app.locator('#servicePatients').inner_text()
    assert '此前排队就诊' in before
    app.locator('#serviceToday').scroll_into_view_if_needed()
    capture(page,'lab-services')
    for width in [390,320,1300]:
        page.set_viewport_size({'width':width,'height':850})
        assert app.locator('body').evaluate('e=>e.scrollWidth<=document.documentElement.clientWidth+1')
    with page.expect_download() as download:
        app.locator('#save').click()
    saved=download.value.path().read_bytes()
    trial=json.loads(saved)
    assert trial['schema']=='xile-national-life-v4'
    assert trial['changes'][-1]['trial']['stock']==6
    app.locator('#next').click()
    expect(app.locator('#clock')).to_have_text('第 4 天')
    expect(app.locator('#trialReadout')).to_have_count(0)
    trial['changes'][-1]['trial']['verified']=True
    def restore(payload):
        app.locator('#file').set_input_files({'name':'exercise.json','mimeType':'application/json','buffer':payload})
    restore(json.dumps(trial).encode())
    expect(app.locator('#message')).to_contain_text('无效的网点推演设置')
    expect(app.locator('#clock')).to_have_text('第 4 天')
    restore(saved)
    expect(app.locator('#clock')).to_have_text('第 3 天')
    expect(app.locator('#trialReadout')).to_contain_text('接诊 6 人')
    assert app.locator('#servicePatients').inner_text()==before
    legacy={**trial,'schema':'xile-national-life-v3','changes':trial['changes'][:1]}
    legacy.pop('servicesBuiltOn',None)
    restore(json.dumps(legacy).encode())
    expect(app.locator('#clock')).to_have_text('第 1 天')
    expect(app.locator('#trialReadout')).to_have_count(0)
    print('Single campus closure, attendance, stock limit, rejection, v3 and v4 replay passed',flush=True)
    app.locator('#completeServices').click()
    expect(app.locator('#completeServices')).to_be_disabled()
    expect(app.locator('#serviceProgress')).to_contain_text('第 2 天开放')
    expect(app.locator('#facilityMap')).to_be_visible(timeout=15000)
    expect(app.locator('#facilityResult')).to_contain_text('已核实相邻街区连通')
    expect(app.locator('#facilityResult')).to_contain_text('次日开放')
    assert app.locator('#facilityMap').evaluate('e=>e.getContext("2d").getImageData(835,580,1,1).data[3]===255')
    app.locator('#facilityWing').select_option('1')
    expect(app.locator('#facilityResult')).to_contain_text('2号教学楼')
    app.locator('#facilityKind').select_option('3')
    expect(app.locator('#facilityResult')).to_contain_text('诊室')
    expect(app.locator('#facilityWing')).to_be_disabled()
    app.locator('#next').click()
    expect(app.locator('#clock')).to_have_text('第 2 天')
    expect(app.locator('#facilityResult')).to_contain_text(' / 60')
    expect(app.locator('#content .cards')).to_contain_text('候学 0 人')
    expect(app.locator('#serviceTrial')).to_have_count(0)
    assert app.locator('#serviceSchools table').first.locator('tbody tr').count()<=40
    app.locator('#serviceSchools .paged .next').first.click()
    expect(app.locator('#serviceSchools .paged small').first).to_contain_text('第 2 /')
    app.locator('#facilityMapPanel').scroll_into_view_if_needed()
    capture(page,'lab-expanded')
    for width in [390,320,1300]:
        page.set_viewport_size({'width':width,'height':850})
        assert app.locator('body').evaluate('e=>e.scrollWidth<=document.documentElement.clientWidth+1')
    app.locator('[data-network="mapped"]').click()
    expect(app.locator('#content .cards')).not_to_contain_text('候学 0 人')
    expect(app.locator('#facilityMap')).to_have_count(0)
    app.locator('#city').select_option('all')
    app.locator('#completeServices').click()
    expect(app.locator('#serviceProgress')).to_contain_text('62 城')
    app.locator('#next').click()
    expect(app.locator('#clock')).to_have_text('第 3 天')
    expect(app.locator('#content .cards')).to_contain_text('候学 0 人')
    expect(app.locator('#serviceBuild')).to_contain_text('63 / 63')
    expect(app.locator('#serviceBuild')).to_contain_text('3,000,312')
    report=app.locator('#content .cards').inner_text()
    with page.expect_download() as download:
        app.locator('#save').click()
    expanded=download.value.path().read_bytes()
    payload=json.loads(expanded)
    assert payload['servicesBuiltOn']==[1]+[2]*62
    payload['servicesBuiltOn'][62]=4
    restore(json.dumps(payload).encode())
    expect(app.locator('#message')).to_contain_text('补建记录')
    app.locator('#reset').click();app.locator('#restart').click()
    expect(app.locator('#clock')).to_have_text('第 1 天')
    expect(app.locator('#completeServices')).to_be_enabled()
    restore(expanded)
    expect(app.locator('#clock')).to_have_text('第 3 天')
    expect(app.locator('#completeServices')).to_be_disabled()
    assert report==app.locator('#content .cards').inner_text()
    print('Owner city / nationwide campus and clinic build, queues, street access, mobile and replay passed',flush=True)
    app.locator('#city').select_option('0')
    app.locator('#reset').click();app.locator('#empty').click()
    expect(app.locator('#completeBuild')).to_be_enabled()
    app.locator('#completeBuild').click()
    expect(app.locator('#completeBuild')).to_be_disabled()
    expect(app.locator('#batchReport')).to_contain_text('989,096')
    assert not errors,errors
    print('Owner lab district, building, floor, price and one-city construction passed',flush=True)
    app.locator('#reset').click();app.locator('#restart').click()
    expect(app.locator('#clock')).to_have_text('第 1 天')
    app.locator('[data-tab="market"]').click()
    app.locator('#limitSector').select_option('7')
    app.locator('#limitDays').fill('3')
    app.locator('#availablePct').fill('0')
    app.locator('#runProduction').click()
    expect(app.locator('#clock')).to_have_text('第 4 天')
    expect(app.locator('#productionReport')).to_contain_text('加工厂可用产能 0%')
    expect(app.locator('#outputChart')).to_contain_text('试验 0，对照 2,975,994')
    expect(app.locator('#supplyOrders')).to_contain_text('周转金不足')
    expect(app.locator('#localBudgets')).to_contain_text('有预算但缺货')
    app.locator('[data-days="7"]').click()
    expect(app.locator('#clock')).to_have_text('第 11 天',timeout=15000)
    expect(app.locator('#productionReport')).to_contain_text('已跟踪复产后 7 天')
    expect(app.locator('#productionReport')).to_contain_text('-7,083,407')
    app.locator('#compareMetric').select_option('profit')
    chart=app.locator('#outputChart').inner_text()
    expect(app.locator('#outputChart svg rect')).to_have_count(21)
    app.locator('#productionReport').scroll_into_view_if_needed()
    capture(page,'lab-enterprise')
    for width in [390,320,1300]:
        page.set_viewport_size({'width':width,'height':850})
        assert app.locator('body').evaluate('e=>e.scrollWidth<=document.documentElement.clientWidth+1')
    with page.expect_download() as download:
        app.locator('#save').click()
    business=download.value.path().read_bytes()
    payload=json.loads(business)
    assert payload['changes'][1]['production']=={'city':0,'sector':7,'availablePct':0}
    assert [row['days'] for row in payload['changes']]==[1,3,7]
    payload['changes'][1]['production']['cash']=50000
    restore(json.dumps(payload).encode())
    expect(app.locator('#message')).to_contain_text('限产城市')
    expect(app.locator('#clock')).to_have_text('第 11 天')
    app.locator('#next').click()
    expect(app.locator('#clock')).to_have_text('第 12 天')
    restore(business)
    expect(app.locator('#clock')).to_have_text('第 11 天')
    assert chart==app.locator('#outputChart').inner_text()
    app.locator('#city').select_option('1')
    expect(app.locator('#productionReport')).to_have_count(0)
    app.locator('#city').select_option('all')
    expect(app.locator('#testCity')).to_have_value('0')
    app.locator('#testCity').select_option('62')
    app.locator('#limitDays').fill('1')
    app.locator('#limitSector').select_option('8')
    app.locator('#availablePct').fill('50')
    app.locator('#runProduction').click()
    expect(app.locator('#clock')).to_have_text('第 12 天')
    expect(app.locator('#productionReport')).to_contain_text('货运站可用产能 50%')
    assert not errors,errors
    print('Industry capacity, unmet orders, production recovery, mobile, replay and invalid input passed',flush=True)
    ctx.close()
    ctx=session(browser,'TEST_USER')
    page=ctx.new_page();page.set_default_timeout(25000)
    requests=[];bad=[]
    page.on('request',lambda req:requests.append(urlparse(req.url).path))
    page.on('response',lambda res:bad.append((res.status,urlparse(res.url).path)) if res.status>=400 else None)
    page.on('pageerror',lambda e:errors.append(str(e)[:240]))
    page.on('console',lambda msg:print('console',msg.text[:180],flush=True) if msg.type=='error' else None)
    try:
        response=page.goto(origin+'/open-world',wait_until='domcontentloaded')
        assert response.status==200, response.status
        expect(page.locator('body')).not_to_have_attribute('data-world63-map-loading','',timeout=32000)
        expect(page.locator('#trip')).to_have_text('找地点')
        assert '/world63-assets/city2d-area-prices.js' not in requests
        assert not any('_labs' in p or p.startswith('/lab') for p in requests)
        assert ctx.request.get(origin+'/world63-assets/city2d-urban-apartment-catalogue.js').status==404
        assert ctx.request.get(origin+'/world63-assets/_labs/national-life').status==404
        page.locator('#trip').click()
        expect(page.locator('#travel')).to_be_visible()
        assert not page.locator('[data-urban-apartment-read-only]').count()
        assert '住宅实际房号查询' not in page.locator('#travel').inner_text()
        summary=page.locator('#localLivingCosts > summary')
        summary.click()
        expect(page.locator('#area-results')).to_contain_text('参考月租',timeout=18000)
        assert 'road-' not in page.locator('#localLivingCosts').inner_text()
        assert '/world63-assets/city2d-area-prices.js' in requests
        expect(page.locator('#area-offers')).to_contain_text('本市可见挂牌',timeout=13000)
        expect(page.locator('#area-offers')).to_contain_text('7 天租金')
        expect(page.locator('#area-offers')).to_contain_text('面包房营养餐')
        print(page.locator('#area-offers').inner_text(),flush=True)
        baseline=page.locator('#area-results').inner_text()
        page.locator('#area-quality').select_option('2')
        assert page.locator('#area-results').inner_text()!=baseline
        page.locator('#area-people').select_option('4')
        assert page.input_value('#area-beds')=='4'
        page.locator('#area-income').fill('0')
        expect(page.locator('#area-balance')).to_contain_text('还差')
        expect(page.locator('#area-week')).to_contain_text('仍可负担 0 套')
        expect(page.locator('#area-week')).to_contain_text('当前现货还差')
        page.locator('#area-income').fill('55555')
        expect(page.locator('#area-week')).to_contain_text('仍可负担 30 套')
        assert 'road-' not in page.locator('#area-week').inner_text()
        expect(page.locator('#area-balance')).to_contain_text('可余')
        for w in [1300,390,320]:
            page.set_viewport_size({'width':w,'height':850})
            page.locator('#area-results').scroll_into_view_if_needed()
            assert page.locator('#localLivingCosts').evaluate('(e)=>e.scrollWidth<=e.clientWidth+1'),w
            capture(page,'local-costs-'+str(w))
        page.locator('#area-week').scroll_into_view_if_needed()
        capture(page,'local-week-budget')
        summary.click()
        expect(page.locator('#area-income')).to_have_count(0)
        expect(page.locator('#area-week')).to_have_count(0)
        summary.click()
        expect(page.locator('#area-income')).to_have_value('')
        expect(page.locator('#area-week')).to_contain_text('填写月收入')
        go=page.locator('#localLivingCosts input[value="中心医院"]')
        term=go.get_attribute('title')
        go.click()
        expect(page.locator('#findMapDestination')).to_have_value(term)
        expect(page.locator('#localLivingCosts')).not_to_have_attribute('open','')
        assert not any('_labs' in p or 'national-life' in p or 'urban-apartment-catalogue' in p or '55555' in p for p in requests)
        print('Player prices, budget, privacy and native map search passed',term,flush=True)
        assert not errors,errors
    except Exception:
        capture(page,'diagnostic')
        print('map',page.url,errors[:3],bad[:9],page.locator('body').inner_text()[:350],flush=True)
        raise
    finally:ctx.close()
with sync_playwright() as runner:
    browser=runner.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN','/usr/bin/chromium'))
    try:check(browser)
    finally:browser.close()
