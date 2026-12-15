"""Passenger warning, custody, reload, branch consequences and asset continuity.
Run with a fresh isolated preview. Optional INCIDENT_OUTCOME selects assertions,
never a request field. The deterministic fixture runs in the test process only.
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
    def drag(direction):
        box=p.locator('#stick').bounding_box()
        x,y=box['x']+box['width']/2,box['y']+box['height']/2
        p.mouse.move(x,y);p.mouse.down()
        p.mouse.move(x,y+direction*box['height']*.47,steps=3)
        p.mouse.up()
    def data():
        return actors.request.get(api).json()
    p.goto(url+'/life')
    p.click('[href="/city2d"]')
    p.wait_for_selector('#pocket')
    board()
    p.wait_for_function("game.dataset.reaction.includes('direct') && game.dataset.speech.length>0")
    assert 'call' not in p.get_attribute('#game','data-reaction')
    if os.getenv('STOP_VIEWS'):
        from pathlib import Path
        out=Path(os.environ['STOP_VIEWS']);out.mkdir(exist_ok=True,parents=True)
        p.screenshot(path=out/'warning.png')
    drag(1)
    p.wait_for_selector('#incident:not([open])',state='attached')
    assert 'incident' not in data()['me']
    print('Withdrew safely',flush=True)
    board();hit('仍要争抢驾驶权','#incident')
    p.wait_for_selector('#incident:is([data-stage=driving],[data-stage=escort],[data-stage=custody])')
    if p.get_attribute('#incident','data-stage')=='driving':
        scene('driving')
        p.wait_for_selector('#incidentChoices [data-power]')
        with p.expect_response(lambda r:r.request.method=='POST' and '"choice":"power"' in (r.request.post_data or '')) as reply:
            drag(-1)
        assert reply.value.json()['life']['report']['powerAt']>0
        p.wait_for_selector('#incidentChoices [data-power]:disabled')
        p.wait_for_function("document.querySelector('#lever').textContent==='牵引中 · 下拉停车'")
        print('Joystick traction accepted',flush=True)
        p.wait_for_function("game.dataset.reaction.includes('call')",timeout=4500)
        print('Passenger response',p.get_attribute('#game','data-reaction'),p.get_attribute('#game','data-speech'),flush=True)
        if os.getenv('STOP_VIEWS'):
            p.wait_for_timeout(550)
            p.screenshot(path=out/'witness.png')
            from pathlib import Path
            out=Path(os.environ['STOP_VIEWS']);out.mkdir(exist_ok=True,parents=True)
            p.locator('#incident button:text-is("拒绝停车")').wait_for()
            p.wait_for_function("document.querySelector('#lever').textContent==='下拉停车'")
            for k in range(16):
                if k:p.click('#turnRight')
                p.wait_for_selector(f'#game[data-yaw="{k}"]')
                p.screenshot(path=out/f'stop-{k:02}.png')
            p.click('#north')
            print('Stopped train and officers at all 16 bearings',flush=True)
        p.reload();scene('driving')
        drag(1)
        if os.getenv('STOP_VIEWS'):
            p.wait_for_selector('#game[data-encounter=escort]')
            for step in range(3):
                p.wait_for_timeout(420)
                p.screenshot(path=out/f'escort-{step}.png')
    scene('custody')
    p.reload();scene('custody')
    print('Detained and restored after reload',flush=True)
    hit_release=p.locator('#incident button:has-text("办理离所")')
    hit_release.click(timeout=55000)
    p.wait_for_selector('#game[data-near="district-0-1"]')
    print('Police station release',flush=True)
    if os.getenv('INCIDENT_OUTCOME')=='legacy':
        p.click('#civic');hit('车队','#society')
        p.click('#society [data-listing="0"] button:has-text("全款购车")')
        p.click('#society button:has-text("确认支付 122,897")')
        p.wait_for_selector('#society button:has-text("驾驶营运车")')
        p.keyboard.press('Escape')
        before=data()
        for i in range(2):
            if i:p.set_viewport_size({'width':390,'height':850})
            board();hit('仍要争抢驾驶权','#incident')
            scene('driving')
            hit('拒绝停车','#incident');scene('lastCall')
            hit('确认拒停，承担风险','#incident');scene('dead')
            p.reload();scene('dead')
            if not i:p.locator('#incidentChoices button').first.click()
            else:
                p.fill('#incidentChoices input','顾北')
                hit('创建角色并继承','#incident')
            p.wait_for_selector('#incident:not([open])',state='attached')
            v=data()
            assert v['life']['generation']==i+2 and v['account']==before['account']
            assert v['me']['caravan']==before['me']['caravan']
            if i:assert v['life']['name']=='顾北'
            print('Successor',v['life']['name'],v['account'],flush=True)
    assert not errors,errors
    b.close()
