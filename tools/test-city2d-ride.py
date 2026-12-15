"""Normal random roll from the tram stop to release.
Run with a fresh isolated preview.
"""
from playwright.sync_api import sync_playwright
import os, time
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    actors=b.new_context(viewport={'width':1240,'height':810})
    p=actors.new_page()
    url=os.getenv('CITY_URL','http://127.0.0.1:3035')
    api=url+'/api/world/society'
    errors=[]
    p.set_default_timeout(27000)
    p.on('pageerror',lambda e:(errors.append(str(e)),print(e,flush=True)))
    def hit(label,root='#transport'):
        p.locator(root).get_by_role('button',name=label,exact=True).first.click()
    def scene(stage):
        p.wait_for_selector('#incident[open][data-stage="'+stage+'"]',timeout=180000)
        if os.getenv('ART_CHECK'):p.screenshot(path='/tmp/event-'+stage+'.png')
    def board():
        p.click('#mobility');hit('轨道交通');hit('直达杏林广场')
        p.click('[data-place^=tram-]')
        p.wait_for_function("game.dataset.route==='idle' && game.dataset.near.startsWith('tram-')")
        p.click('#action');hit('上车出发')
        hit('争抢驾驶权')
        scene('warning')
    def data():
        return actors.request.get(api).json()
    p.goto(url+'/life')
    p.click('[href="/city2d"]')
    p.wait_for_selector('#pocket')
    from pathlib import Path
    out=Path(os.getenv('RIDE_DIR','/tmp/tram-ride'))
    out.mkdir(exist_ok=True,parents=True)
    start=time.monotonic()
    def snap(name):
        p.screenshot(path=out/(name+'.png'))
        print(name,round(time.monotonic()-start,1),p.inner_text('#incidentTitle'),p.inner_text('#incidentBody'),
              p.get_attribute('#game','data-x'),p.get_attribute('#game','data-y'),flush=True)
    board()
    snap('01-warning')
    before=data()
    hit('仍要争抢驾驶权','#incident')
    p.wait_for_selector('#incident:is([data-stage=driving],[data-stage=escort],[data-stage=custody])')
    v=data()
    print('Server result',v['me']['incident']['test'],'energy',before['me']['energy'],v['me']['energy'],flush=True)
    assert v['me']['energy']==before['me']['energy']-12
    if p.get_attribute('#incident','data-stage')=='driving':
        snap('02-driving')
        p.get_by_role('button',name='拒绝停车',exact=True).wait_for()
        snap('03-stop')
        hit('拒绝停车','#incident');scene('lastCall')
        p.get_by_role('button',name='确认拒停，承担风险',exact=True).wait_for()
        snap('04-warning')
        hit('停车配合','#incident')
    p.wait_for_selector('#game[data-encounter=escort]')
    snap('05-escort')
    p.wait_for_selector('#game[data-transfer=ride]')
    p.wait_for_timeout(2300)
    snap('06-drive')
    scene('custody');snap('07-custody')
    p.reload();scene('custody')
    p.locator('#incident button:has-text("办理离所")').click(timeout=55000)
    p.wait_for_selector('#game[data-near="district-0-1"]')
    p.screenshot(path=out/'08-release.png')
    v=data()
    print('Release',v['life']['record'],v['life']['health'],v['account']==before['account'],flush=True)
    assert 'incident' not in v['me'] and not errors,errors
    b.close()
