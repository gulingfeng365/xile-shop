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
INDEX={**STAMP,'definition':'world63-pop-index-v1','identityBasis':'generated-frozen-baseline-not-registered-cid','currentAggregate':AG}
DIST=[{'district':'YD-TEST-'+str(i),'population':25000000//296} for i in range(296)]
HTML="""<!DOCTYPE html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<body style="margin:8px;font:16px system-ui"><main id="host"></main><script type="module">
import {createOccupationDirectory} from '/city2d-occupation-panel.js';
const industries=Array.from({length:12},(_,i)=>({name:'行业 '+i,jobs:[{title:'岗位'+i}]}));
createOccupationDirectory()(document.querySelector('#host'),{city:0,cityName:'测试市',industries,officialOnly:true,model:{modelPopulation:25000000,bySector:new Map()}});
</script></body></html>"""
def run(browser,w,h):
    page=browser.new_page(viewport={'width':w,'height':h})
    requests=[]; errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    def route(r):
        u=urlparse(r.request.url)
        if u.path=='/':return r.fulfill(status=200,content_type='text/html; charset=utf-8',body=HTML)
        if u.path=='/api/world/world63/society':
            q=parse_qs(u.query);requests.append(q)
            assert r.request.method=='GET' and r.request.headers.get('x-xile-map-mode')=='national-63'
            if q['feed']==['occupation-formal']:response={'formalPopulationRegistry':REG}
            elif 'resident' in q:
                n=int(q['resident'][0]);response={'populationIndex':{**INDEX,'resident':{
                'ordinal':n,'definition':'world63-pop-index-v1','populationReference':f"world63-pop-index-v1:{STAMP['epochId']}:{STAMP['epochAt']}:{n:08d}",
                'generatedBase':True,'registeredCid':None,'registeredGeneration':None,'materialized':False,'addedPopulation':0,
                'baselineDistrict':'YD-TEST-0','baselineCity':0,'initialOccupation':{'status':'model-employed','roleTitle':'教师','actualAssignment':False},
                'household':{'modelSize':3,'position':1,'actualHome':None}}}}
            elif 'district' in q:
                response={'populationIndex':{**INDEX,'district':{'district':q['district'][0],'population':100},'currentAggregate':{**AG,'population':100,'jobs':60,'employed':50,'seeking':1,'unclassified':49}}}
            else:response={'populationIndex':{**INDEX,'index':{'definition':'world63-pop-index-v1','population':25000000,'districtCount':296,'cityCount':63,'districts':DIST}}}
            return r.fulfill(status=200,content_type='application/json',body=json.dumps(response,ensure_ascii=False))
        if u.path in ['/city2d-occupation-panel.js','/city2d-occupation-catalog.js','/city2d-formal-population-panel.js']:
            return r.fulfill(status=200,content_type='application/javascript; charset=utf-8',body=(SITE/u.path[1:]).read_text())
        return r.fulfill(status=404,body='not found')
    page.route('http://fixture.invalid/**',route)
    page.goto('http://fixture.invalid/')
    panel=page.locator('[data-formal-population-panel]')
    panel.locator('summary').wait_for()
    assert not requests
    panel.locator('summary').click()
    panel.get_by_text('正式存量 · 7 版',exact=True).wait_for()
    panel.get_by_text('生成基础人口 · 7 版',exact=True).wait_for()
    assert len(requests)==2 and panel.get_by_text('25,000,000',exact=True).count()==2
    assert panel.get_by_text('全国实际在岗',exact=True).count()==1
    panel.get_by_role('textbox',name='人口编号').fill('25000001')
    panel.get_by_role('button',name='查询编号').click()
    panel.get_by_text('请输入 1 至 25000000 的整数编号。',exact=True).wait_for()
    assert len(requests)==2
    panel.get_by_role('textbox',name='人口编号').fill('25000000')
    panel.get_by_role('button',name='查询编号').click()
    panel.get_by_text('生成基础人口 · 25000000',exact=True).wait_for()
    panel.get_by_text('初始模型职业：教师',exact=True).wait_for()
    panel.get_by_text('当前实际任职、居住、到岗与资产：未知。该模型身份未物化为正式 CID。',exact=True).wait_for()
    panel.get_by_role('combobox',name='按地区查询人口').select_option('YD-TEST-0')
    panel.get_by_text('YD-TEST-0 · 基准人口',exact=True).wait_for()
    assert len(requests)==4, requests
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'horizontal overflow'
    assert not errors, errors
    page.close();print(f'PASS {w}x{h}: official panel, two lazy GETs, number bounds, district lookup, unknown preserved, no horizontal overflow')
with sync_playwright() as playwright:
    browser=playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,headless=True,args=['--no-sandbox'])
    try:
        for width,height in [(360,720),(1280,900)]:run(browser,width,height)
    finally:browser.close()

