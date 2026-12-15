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
    p.click('#society [data-listing="5"] button:has-text("全款购车")')
    p.screenshot(path='/tmp/purchase.png')
    v=act(p,'确认支付 145,177')
    assert v['account']['deposit']==354823
    assert v['me']['caravan']['plate']=='杏·00001'
    p.screenshot(path='/tmp/rideboard.png')
    first=v['firms'][7]
    start=time.monotonic()
    v=act(p,'接单 · 约 100 秒')
    assert v['me']['ride']['boxes']==5 and v['firms'][7]['stock']==first['stock']-5
    p.close()
    q=panel(b.new_context())
    q.click('#society [data-listing="4"] button:has-text("全款购车")')
    other=act(q,'确认支付 89,612')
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
    assert v['account']['deposit']==354859
    assert v['firms'][6]['delivered']>=5
    v=act(p,'保养 760')
    assert v['account']['deposit']==354099
    p.click('#society button:has-text("转让收回")')
    v=act(p,'确认转让')
    assert v['account']['deposit']==466719 and 'caravan' not in v['me']
    buyer=panel(b.new_context(viewport={'width':400,'height':880}))
    buyer.click('#society button:has-text("购买二手车")')
    buyer.locator('#society article',has_text='历史营运').scroll_into_view_if_needed()
    buyer.screenshot(path='/tmp/used.png')
    other=act(buyer,'确认过户')
    assert other['me']['caravan']['priorTrips']==1 and other['me']['caravan']['model']==5
    assert other['me']['caravan']['plate']=='杏·00003'
    assert other['account']['deposit']==500000-other['me']['caravan']['paid']
    assert not other['districts'][0]['preowned']
    print('New driver purchased used vehicle with previous service history',flush=True)
    assert not issues,issues
    print('Freight arrived offline, paid once, serviced and sold',flush=True)
    b.close()
