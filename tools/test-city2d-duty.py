"""Private local service, no public accounts. Takes at least 310 seconds."""
import os
from playwright.sync_api import sync_playwright
import time
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    base=os.getenv('CITY_URL','http://127.0.0.1:3009')
    issues=[]
    member=b.new_context(viewport={'width':390,'height':844})
    def join(context):
        p=context.new_page()
        p.on('pageerror',lambda e:issues.append(str(e)))
        p.goto(base+'/life')
        p.click('[href="/city2d"]')
        p.wait_for_selector('#pocket')
        return p
    def hit(p,label):
        p.get_by_role('button',name=label,exact=True).first.click()
    def command(p,label):
        with p.expect_response(lambda r:r.url.endswith('/api/world/society') and r.request.method=='POST') as result:
            hit(p,label)
        assert result.value.ok,result.value.text()[:100]
        return result.value.json()
    p=join(member)
    other=join(b.new_context(viewport={'width':1280,'height':840}))
    p.click('#civic');hit(p,'勤务')
    command(p,'报名通信员')
    start=time.monotonic()
    v=command(p,'报到值勤 · 四小时 20')
    assert v['me']['assignment']['amount']==20
    v=command(p,'帮忙联系家人')
    assert v['me']['assignment']['done']
    assert v['account']['deposit']==2000
    p.keyboard.press('Escape')
    p.click('#pocket')
    p.locator('#inventory button',has_text='银杏伞').click()
    other.wait_for_function("Number(game.dataset.nearby)>0")
    other.wait_for_timeout(2800)
    other.screenshot(path='/tmp/other-player.png')
    v=other.request.post(base+'/api/world/society/presence',headers={'Origin':base},data={'room':'street','x':160,'y':200}).json()
    assert v['nearby'][0]['item']=='umbrella' and v['nearby'][0]['team']==1,v
    p.close()
    other.wait_for_timeout(17000)
    assert other.evaluate("game.dataset.nearby")== '0'
    p=join(member)
    p.click('#civic')
    p.wait_for_selector('#society button:has-text("领取勤务津贴")')
    print('Combination of uniform, umbrella, other viewer, offline and resumed assignment passed',flush=True)
    p.wait_for_selector('#society button:enabled:has-text("领取勤务津贴")',timeout=338000)
    result=command(p,'领取勤务津贴 20')
    elapsed=time.monotonic()-start
    print('Service payment after',round(elapsed,2),'seconds incl. offline',result['account'],flush=True)
    assert elapsed>303 and result['account']['deposit']==2020
    assert not issues,issues
    b.close()
