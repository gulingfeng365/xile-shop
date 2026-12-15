"""Verify paint persistence, visible peer vehicles and a shared municipal order."""
from playwright.sync_api import sync_playwright
import os,time,uuid
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    url=os.environ['CITY_URL']
    owner=b.new_context(viewport={'width':390,'height':840},has_touch=True)
    other=b.new_context()
    errors=[]
    def start(ctx):
        p=ctx.new_page()
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.set_default_timeout(23000)
        p.goto(url+'/life')
        p.click('[href="/city2d"]')
        p.wait_for_selector('#pocket')
        return p
    p=start(owner)
    def garage():
        p.click('#mobility')
        p.locator('#transport nav button:text-is("私家车")').click()
        assert p.locator('.swatch').count()==24
    def model(style,color):
        p.locator('button[data-model="'+style+'"]').click()
        p.wait_for_selector('#transport canvas[data-model="'+style+'"][data-paint="'+str(color)+'"]')
    garage()
    model('sedan',0)
    p.locator('.swatch').nth(23).click()
    p.get_by_label('车身涂装').select_option('4')
    model('compact',1)
    assert p.get_by_label('车身涂装').input_value()=='0'
    p.locator('.swatch').nth(11).click()
    model('sedan',23)
    p.reload()
    p.wait_for_selector('#pocket')
    garage()
    model('compact',11)
    p.click('#transport button:text-is("原厂色")')
    model('compact',1)
    model('sedan',23)
    assert p.get_by_label('车身涂装').input_value()=='4'
    p.get_by_label('车身涂装').scroll_into_view_if_needed()
    p.screenshot(path='/tmp/paint-menu.png')
    viewer=start(other)
    p.click('#transport button:text-is("调车并驾驶")')
    p.wait_for_selector('#game[data-car=true]')
    def seen():
        with viewer.expect_response(lambda r:r.url.endswith('/presence') and r.request.method=='POST') as r:
            viewer.wait_for_timeout(120)
        return r.value.json().get('nearby',[])
    for _ in range(10):
        if any(x.get('paint')==23 and x.get('livery')==4 and x.get('style')=='sedan' for x in seen()):break
    else:raise AssertionError('peer paint missing')
    print('Per-model color restored, custom paint 23 reached another player',flush=True)
    viewer.wait_for_timeout(900)
    viewer.screenshot(path='/tmp/paint-peer.png')
    p.click('#vehicle')
    def services(page):
        response=page.request.post(url+'/api/world/society',headers={'Origin':url},
            data=dict(type='apply',firm=9,role=0 if page==p else 1,request=str(uuid.uuid4())))
        assert response.ok,response.text()[:100]
        page.click('#civic')
        page.click('#society button:text-is("车队")')
        page.get_by_label('营运车型分类').select_option('8')
        item=page.locator('#society article',has_text='道路压路机')
        item.locator('button:has-text("全款购车")').click()
        item.locator('button:has-text("确认支付")').click()
    services(p)
    p.wait_for_selector('#society article:has-text("道路抢修")')
    p.screenshot(path='/tmp/commission.png')
    def state(ctx):
        return ctx.request.get(url+'/api/world/society').json()
    initial=state(owner)
    p.locator('#society article',has_text='道路抢修').locator('button:has-text("接单")').click()
    p.wait_for_selector('#society article:has-text("车队在途")')
    p.close()
    services(viewer)
    viewer.wait_for_selector('#society button:has-text("驾驶营运车")')
    assert viewer.locator('#society article:has-text("道路抢修")').count()==0
    print('Road repair reserved, second player cannot duplicate',flush=True)
    deadline=time.monotonic()+118
    while time.monotonic()<deadline:
        q=state(other)
        if q['districts'][0].get('passUntil',0)>q['tick']:break
        time.sleep(3)
    else:raise AssertionError('municipal work did not finish')
    p=start(owner)
    p.click('#civic')
    p.click('#society button:text-is("车队")')
    p.click('#society button:has-text("收取运费 30")')
    p.wait_for_selector('#society article:has-text("已收 30 元")')
    final=state(owner)
    assert final['account']['deposit']==initial['account']['deposit']+30
    assert not errors,errors
    print('Offline road repair visible to another driver, payment credited',flush=True)
    b.close()
