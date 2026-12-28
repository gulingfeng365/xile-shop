"""Local browser fixture only: actual occupation directory + new read-only panel.
No production requests, sign-in credentials, or data writes."""
from pathlib import Path
from urllib.parse import urlparse, parse_qs
import json, os
from playwright.sync_api import sync_playwright
SITE=Path(__file__).resolve().parents[1]/'site'
STAMP={'epochId':'national-initial-world.formal.v2','epochAt':1700000000000,'worldVersion':7,'readOnly':True}
AG={'source':'formal-saved-aggregate-labour-ledger','population':25000000,'jobs':12678963,'employed':11791445,'seeking':0,'unclassified':13208555,'registeredEmployment':None}
REG={**STAMP,'schema':'world63-formal-pop-registry-v1','source':'official-society-entities-snapshot','model':{'population':25000000,'addedPopulation':0},
     'formal':{'players':{'records':14,'verifiedCivilIdentity':10,'identityUnverified':4,'verifiedAppointments':1,'noRecordedAppointment':9,'assignmentUnverified':0},
      'npcs':{'records':4095,'knownEconomicSlots':4094,'activeEconomicSlots':4090,'unverifiedEconomicSlots':1,'verifiedCivilIdentity':0,'identityUnverified':4095},
      'employers':{'records':819},'knownUniqueCivilIdentity':10,'duplicateCidRecords':0,'registeredTotal':None,'nationalEmploymentTotal':None,'actualDutyTotal':None},
      'own':{'appointment':'verified-appointment'}}
HISTORY={'population':25000000,'admitted':600000,'aliasOnly':True,'addedPopulation':0,'authorizesAssets':False,
         'authorizesEmployment':False,'currentRegistered':None,'manifestId':'b'*64,'historicalRegistered':None}
INDEX={**STAMP,'historicalC38Allocation':HISTORY,'definition':'world63-pop-index-v1','identityBasis':'generated-frozen-baseline-not-registered-cid','currentAggregate':AG}
DIST=[{'district':'YD-TEST-'+str(i),'population':25000000//296} for i in range(296)]
DIST[0]['population']+=25000000%296
ORIGIN='http://127.0.0.1:18131'
ASSETS={'/city2d-occupation-panel.js','/city2d-occupation-catalog.js','/city2d-formal-population-panel.js','/city2d-public-service-panel.js'}
HTML="""<!DOCTYPE html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'self' 'unsafe-inline';style-src 'unsafe-inline';connect-src 'self'">
<body style="margin:8px;font:16px system-ui"><dialog open style="width:94%;box-sizing:border-box;padding:4px">
<details open id="directory"><summary>全职业与用工统计</summary><main id="host"></main></details></dialog><script type="module">
import {createOccupationDirectory} from '/city2d-occupation-panel.js';
// Hold only parsed synthetic response bodies, so the old request can finish after abort.
const read=window.fetch.bind(window);window.held=[];
window.fetch=async(...args)=>{
 const hold=window.hold,response=await read(...args);
 if(!hold)return response;
 const body=await response.json();
 return {ok:response.ok,status:response.status,json:()=>new Promise(resolve=>window.held.push(()=>resolve(body)))};
};
const industries=Array.from({length:12},(_,i)=>({name:'行业 '+i,jobs:[{title:'岗位'+i}]}));
createOccupationDirectory()(document.querySelector('#host'),{city:0,cityName:'测试市',industries,officialOnly:true,model:{modelPopulation:25000000,bySector:new Map()}});
</script></body></html>"""
def run(browser,w,h):
    context=browser.new_context(viewport={'width':w,'height':h},service_workers='block')
    page=context.new_page()
    page.set_default_timeout(8000)
    requests=[]; errors=[]; version=7
    page.on('pageerror',lambda err:errors.append(str(err)))
    def reject(r):
        errors.append('Unexpected request')
        return r.abort()
    def route(r):
        u=urlparse(r.request.url)
        if f'{u.scheme}://{u.netloc}'!=ORIGIN or r.request.method!='GET':
            return reject(r)
        if u.path=='/':return r.fulfill(status=200,content_type='text/html; charset=utf-8',body=HTML)
        if u.path=='/api/world/world63/society':
            q=parse_qs(u.query)
            if (r.request.headers.get('x-xile-map-mode')!='national-63' or
                q.get('feed') not in (['occupation-formal'],['occupation-population-index']) or
                set(q)-{'feed','resident','district'}):return reject(r)
            requests.append(q)
            if q['feed']==['occupation-formal']:response={'formalPopulationRegistry':{**REG,'worldVersion':version}}
            elif q.get('resident')==['23']:return r.fulfill(status=401,body='{}')
            elif 'resident' in q:
                n=int(q['resident'][0]);response={'populationIndex':{**INDEX,'resident':{
                'ordinal':n,'definition':'world63-pop-index-v1','populationReference':f"world63-pop-index-v1:{STAMP['epochId']}:{STAMP['epochAt']}:{n:08d}",
                'generatedBase':True,'registeredCid':None,'registeredGeneration':None,'materialized':False,'addedPopulation':0,
                'baselineDistrict':'YD-TEST-0','baselineCity':0,'initialOccupation':{'status':'model-employed','roleTitle':'教师','actualAssignment':False},
                'household':{'modelSize':3,'position':1,'actualHome':None}}}}
            elif 'district' in q:
                response={'populationIndex':{**INDEX,'district':{'district':q['district'][0],'population':100},'currentAggregate':{**AG,'population':100,'jobs':60,'employed':50,'seeking':1,'unclassified':49}}}
            else:response={'populationIndex':{**INDEX,'worldVersion':version,'index':{'definition':'world63-pop-index-v1','population':25000000,'districtCount':296,'cityCount':63,'districts':DIST}}}
            return r.fulfill(status=200,content_type='application/json',body=json.dumps(response,ensure_ascii=False))
        if u.path in ASSETS:
            return r.fulfill(status=200,content_type='application/javascript; charset=utf-8',body=(SITE/u.path[1:]).read_text())
        return reject(r)
    # Catch all URLs, including popups. No real HTTP listener or route passthrough.
    context.route('**/*',route)
    page.goto(ORIGIN+'/')
    panel=page.locator('[data-formal-population-panel]')
    panel.locator('summary').wait_for()
    assert not requests
    panel.locator('summary').click()
    panel.get_by_text('正式存量 · 7 版',exact=True).wait_for()
    panel.get_by_text('生成基础人口 · 7 版',exact=True).wait_for()
    assert len(requests)==2 and panel.get_by_text('25,000,000',exact=True).count()==3
    link=panel.locator('a')
    assert link.get_attribute('href')=='/api/world/world63/society?feed=national-statistics'
    assert link.get_attribute('rel')=='noopener noreferrer'
    assert panel.get_by_text('全国实际在岗',exact=True).count()==1
    panel.get_by_role('textbox',name='人口编号').fill('25000001')
    panel.get_by_role('button',name='查询编号').click()
    panel.get_by_text('请输入 1 至 25000000 的整数编号。',exact=True).wait_for()
    assert len(requests)==2
    panel.get_by_role('textbox',name='人口编号').fill('25000000')
    panel.get_by_role('button',name='查询编号').click()
    panel.get_by_text('生成基础人口 · 25000000',exact=True).wait_for()
    panel.get_by_text('初始模型职业：教师',exact=True).wait_for()
    panel.get_by_text('当前实际任职、居住、到岗与资产：未知。该模型编号尚未获得可核证正式 CID。',exact=True).wait_for()
    panel.get_by_role('combobox',name='按地区查询人口').select_option('YD-TEST-0')
    panel.get_by_text('YD-TEST-0 · 基准人口',exact=True).wait_for()
    assert len(requests)==4, requests
    def cleared():
        page.wait_for_function("""() => {
          const panel=document.querySelector('[data-formal-population-panel]');
          return !panel.textContent.includes('本人任职') && !panel.textContent.includes('YD-TEST-')
            && Array.from(panel.querySelectorAll('input')).every(el=>!el.value)
            && panel.querySelector('select').options.length===1 && panel.querySelectorAll('form')[1].hidden;
        }""")
    def visible(n):
        panel.get_by_text(f'正式存量 · {n} 版',exact=True).wait_for()
        panel.get_by_text(f'生成基础人口 · {n} 版',exact=True).wait_for()
    panel.get_by_role('textbox',name='历史PN').fill('PN000000012')
    outer=page.locator('#directory > summary')
    outer.click();cleared();assert len(requests)==4
    version=8;outer.click();visible(8);assert len(requests)==6
    refresh=panel.get_by_role('button',name='刷新全国统计')
    page.evaluate('window.hold=true')
    refresh.click()
    page.wait_for_function('() => window.held.length===2')
    panel.locator('summary').click();cleared()
    version=9;page.evaluate('window.hold=false')
    panel.locator('summary').click();visible(9)
    page.evaluate('window.held.splice(0).forEach(done=>done())')
    page.evaluate('()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
    visible(9);assert len(requests)==10
    panel.get_by_role('textbox',name='人口编号').fill('23')
    panel.get_by_role('button',name='查询编号').click()
    panel.get_by_text('登录状态或查询权限待核验，请确认后刷新。',exact=True).wait_for()
    cleared();version=10;refresh.click();visible(10)
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'horizontal overflow'
    assert panel.evaluate('node=>node.scrollWidth<=node.clientWidth+1'), 'panel overflow'
    page.locator('dialog').evaluate('d=>d.close()');cleared()
    assert not panel.evaluate('node=>node.open')
    assert len(requests)==13
    assert not errors, errors
    context.close()
    print(f'PASS {w}x{h} two lazy GETs, bounds, district, folds, stale snapshot, 401, dialog and statistics link; {len(requests)} synthetic GETs, no writes or external requests')

if __name__=='__main__':
    with sync_playwright() as playwright:
        browser=playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,headless=True)
        try:
            for width,height in [(320,568),(360,720),(1280,900)]:run(browser,width,height)
        finally:browser.close()
