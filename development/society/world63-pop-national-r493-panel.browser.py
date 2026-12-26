"""Local actual R493+national Workerd with a fixture signed cookie, no production browser."""
import json, sys, os, urllib.request, urllib.error
from playwright.sync_api import sync_playwright, expect
origin=sys.argv[1]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('NATIONAL_CHROMIUM','/tmp/chromium'),args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':360,'height':780},is_mobile=True,has_touch=True,device_scale_factor=2)
    page=ctx.new_page()
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    # Fixture cookie is checked by the original A2 against a test-only sessions
    # table, not a bypass; use request routing to attach it on loopback.
    def local_transport(route):
        req=route.request
        assert req.url.startswith(origin+'/'), 'only loopback fixture is allowed'
        headers={k:v for k,v in req.headers.items() if k.lower() not in ('host','content-length','accept-encoding')}
        headers['cookie']='__Host-xile_session=fixture-cookie-qa'
        if req.method=='POST': headers['origin']=origin
        call=urllib.request.Request(req.url,data=req.post_data_buffer if req.method=='POST' else None,headers=headers,method=req.method)
        try: res=urllib.request.urlopen(call,timeout=20)
        except urllib.error.HTTPError as e: res=e
        content=res.read()
        route.fulfill(status=res.status,headers={k:v for k,v in res.headers.items() if k.lower() not in ('content-length','transfer-encoding','content-encoding','connection')},body=content)
        res.close()
    page.route(origin+'/**',local_transport)
    response=page.goto(origin+'/occupation-national-pilot')
    assert response.status==200, (response.status,page.locator('body').inner_text()[:300])
    expect(page.locator('#status')).to_contain_text('尚有 295 区')
    assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    page.locator('#step').tap()
    expect(page.locator('#status')).to_contain_text('尚有 294 区')
    page.reload()
    expect(page.locator('#status')).to_contain_text('尚有 294 区')
    assert page.locator('#progress').get_attribute('value')=='2'
    assert page.locator('#counts tr').count()==17
    assert '2/296' in page.locator('#education-status').inner_text()
    assert page.locator('#education-counts tr').count()==9
    assert '25,000,000' in page.locator('#summary').inner_text()
    assert not errors,errors
    print(json.dumps({'viewport':'360x780 touch','step':True,'refreshPreservesCursor':True,'overflow':False,'errors':errors}))
    b.close()
