"""Exercise actual transport and street actions in a local browser."""
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=b.new_page(viewport={'width':1280,'height':850})
    issues=[]
    p.on('pageerror',lambda e:(issues.append(str(e)),print(str(e),flush=True)))
    p.set_default_timeout(16000)
    p.goto(os.getenv('CITY_URL','http://127.0.0.1:3015')+'/life')
    p.click('[href="/city2d"]')
    p.wait_for_selector('#game[data-near=home]')
    def hit(label):
        p.locator('#transport').get_by_role('button',name=label,exact=True).first.click()
    def walk(prefix):
        p.locator('[data-place^="'+prefix+'"]').first.click()
        p.wait_for_function("game.dataset.near.startsWith('"+prefix+"')&&game.dataset.route==='idle'")
        p.click('#action')
    def shot(n):
        p.wait_for_timeout(150)
        if os.getenv('ART_CHECK'):p.screenshot(path='/tmp/rail-'+n+'.png')
    def go(title):
        p.click('#mobility');hit('轨道交通');hit(title)
        p.wait_for_selector('#game:not([data-passenger])',timeout=180000)
    go('直达杏林广场');shot('boulevard')
    walk('skyN-')
    p.wait_for_function('Number(game.dataset.height)>60')
    shot('deck')
    p.wait_for_function("game.dataset.near.startsWith('skyS-')&&!game.dataset.height")
    walk('skyS-')
    p.wait_for_function("game.dataset.near.startsWith('skyN-')&&!game.dataset.height")
    print('Crossed in both directions',flush=True)
    walk('metro-')
    shot('subway')
    walk('service')
    assert '地铁' in p.inner_text('#transport section')
    hit('上车出发')
    shot('ride')
    p.wait_for_selector('#transport:not([open])',state='attached',timeout=24000)
    assert p.evaluate("game.dataset.location.startsWith('metro-')")
    walk('exit')
    walk('tram-')
    assert '有轨电车' in p.inner_text('#transport section')
    hit('上车出发')
    p.wait_for_selector('#transport:not([open])',state='attached',timeout=23000)
    print('Metro and tram completed',flush=True)
    for i,name in enumerate(['文昌快速路','临海货运路','环湖公路']):
        go('六车道 · '+name)
        shot('wide'+str(i))
        p.click('#vehicle')
        p.wait_for_selector('#game[data-car=true]')
        start=int(p.get_attribute('#game','data-x'))
        p.keyboard.down('ArrowRight')
        p.wait_for_function('Number(game.dataset.x)>'+str(start+910))
        p.keyboard.up('ArrowRight')
        p.click('#vehicle')
    assert not issues,issues
    print('Three 6-lane roads driven across block boundaries',flush=True)
    b.close()
