"""Cash, cargo, late delivery, shared board and logout on a clean test bank."""
import os
from playwright.sync_api import sync_playwright
import time
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    base=os.getenv('CITY_URL','http://127.0.0.1:3015')
    issues=[]
    def panel(ctx):
        p=ctx.new_page()
        p.set_default_timeout(13000)
        p.on('pageerror',lambda e:issues.append(str(e)))
        p.goto(base+'/life')
        p.click('[href="/city2d"]')
        p.wait_for_selector('#pocket')
        p.click('#civic')
        p.click('#society button:text-is("车队")')
        return p
    def act(p,title):
        with p.expect_response(lambda r:r.url.endswith('/api/world/society') and r.request.method=='POST') as response:
            p.locator('#society button',has_text=title).first.click()
        assert response.value.ok,response.value.text()[:180]
        return response.value.json()
    owner=b.new_context(viewport={'width':390,'height':830})
    p=panel(owner)
    v=act(p,'登记 320')
    assert v['account']['deposit']==1680
    assert v['me']['caravan']['plate']=='杏·00001'
    p.screenshot(path='/tmp/rideboard.png')
    first=v['firms'][7]
    start=time.monotonic()
    v=act(p,'接单 · 约 100 秒')
    assert v['me']['ride']['boxes']==5 and v['firms'][7]['stock']==first['stock']-5
    p.close()
    q=panel(b.new_context())
    other=act(q,'登记 265')
    assert all(r['kind']!=4 for r in other['rideBoard'])
    v=act(q,'接单 · 约 35 秒')
    assert v['me']['ride']['seats']==2
    act(q,'将订单和运费转给货运站')
    print('Registered two vehicles, competed for cargo, delegated passenger trip',flush=True)
    q.close()
    while time.monotonic()-start<103: time.sleep(2)
    p=panel(owner)
    p.wait_for_selector('#society button:has-text("收取运费")')
    v=act(p,'收取运费')
    assert v['account']['deposit']==1716
    assert v['firms'][6]['delivered']>=5
    v=act(p,'保养 12')
    assert v['account']['deposit']==1704
    v=act(p,'转让收回')
    assert v['account']['deposit']==1864 and 'caravan' not in v['me']
    assert not issues,issues
    print('Freight arrived offline, paid once, serviced and sold',flush=True)
    b.close()
