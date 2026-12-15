"""Two real browser sessions on the walking map, with isolated game accounts."""
from base64 import b64decode
from pathlib import Path
import json
import os

from playwright.sync_api import sync_playwright

url = os.environ['CITY_URL']
out = Path(os.getenv('ARMORY_DIR', '/tmp/city-armory-r73'))
out.mkdir(parents=True, exist_ok=True)

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    errors = []

    def enter():
        page = browser.new_page(viewport={'width': 1280, 'height': 860})
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.set_default_timeout(18000)
        page.goto(url + '/life')
        page.click('[href="/city2d"]')
        page.wait_for_selector('#armoryOpen')
        return page

    def run(page, op, perform):
        with page.expect_response(lambda r: r.url.endswith('/society') and f'"op":"{op}"' in (r.request.post_data or '')) as pending:
            perform()
        assert pending.value.ok, pending.value.text()
        return pending.value.json()

    def presence(page):
        return json.loads(next_presence(page))

    def next_presence(page):
        with page.expect_request(lambda r:r.url.endswith('/presence') and '"room"' in (r.post_data or '')) as sample:
            page.wait_for_timeout(30)
        return sample.value.post_data

    def move(page,key,duration):
        page.keyboard.down(key)
        page.wait_for_timeout(duration)
        page.keyboard.up(key)
        return presence(page)

    def aim(page,point):
        box=page.locator('#game').bounding_box()
        scale=min(2.15,max(box['width']/840,box['height']/560,.93))
        page.mouse.move(box['x']+point['x']*scale,box['y']+(point['y']-12)*scale)

    shooter, target=enter(),enter()
    position=move(target,'s',225)
    print('Target position',position['x'],position['y'],flush=True)
    assert position['y']>220
    shooter.click('#armoryOpen')
    panel=shooter.locator('#armory')
    cards=panel.locator('#armoryControls section')
    assert cards.count()==10
    panel.get_by_role('button',name='土制',exact=True).click()
    assert cards.count()==4
    panel.get_by_role('button',name='制式',exact=True).click()
    assert cards.count()==6
    panel.get_by_role('button',name='全部',exact=True).click()
    gallery=panel.evaluate("""panel => {
      const sample=document.createElement('canvas');
      sample.width=1080;sample.height=460;
      const ctx=sample.getContext('2d');
      ctx.fillStyle='#f2e8d5';ctx.fillRect(0,0,1080,460);
      ctx.font='bold 22px sans-serif';ctx.fillStyle='#2c5346';
      ctx.fillText('银杏路 · 枪支目录',28,38);
      [...panel.querySelectorAll('#armoryControls section')].forEach((card,i)=>{
        const x=27+(i%5)*208,y=65+Math.floor(i/5)*190;
        ctx.fillStyle='#fff8e8';ctx.beginPath();ctx.roundRect(x,y,192,166,11);ctx.fill();
        ctx.drawImage(card.querySelector('canvas'),x+4,y+5,184,100);
        ctx.font='bold 18px sans-serif';ctx.fillStyle='#2c5346';
        ctx.fillText(card.querySelector('h3').textContent,x+12,y+124);
        ctx.font='14px sans-serif';ctx.fillText(card.querySelector('.armory-family').textContent,x+12,y+147);
      });
      return sample.toDataURL();
    }""")
    (out/'catalog.png').write_bytes(b64decode(gallery.split(',')[1]))
    run(shooter,'buy',lambda:cards.nth(0).get_by_role('button',name='地下购买 · 320 元',exact=True).click())
    run(shooter,'buy',lambda:cards.nth(1).get_by_role('button',name='地下购买 · 460 元',exact=True).click())
    run(shooter,'equip',lambda:cards.nth(0).get_by_role('button',name='装备',exact=True).click())
    drop=run(shooter,'drop',lambda:cards.nth(1).get_by_role('button',name='丢弃',exact=True).click())['armoryDrops'][0]
    panel.get_by_role('button',name='关闭枪支面板').click()
    origin=move(shooter,'a',290)
    assert origin['x']<140
    aim(shooter,drop)
    fired=run(shooter,'fire',lambda:shooter.keyboard.press('j'))
    prop=fired['armorySignals'][-1]['impact']
    assert prop['id']=='drop:'+drop['key'],prop
    assert prop['to']['x']>drop['x']
    frame=shooter.wait_for_function("game.dataset.muzzleFlash==='true' && game.toDataURL('image/png')").json_value()
    (out/'metal-hit.png').write_bytes(b64decode(frame.split(',')[1]))
    shooter.wait_for_timeout(800)
    aim(shooter,position)
    hit=run(shooter,'fire',lambda:shooter.keyboard.press('j'))
    impact=hit['armorySignals'][-1]['impact']
    assert impact['kind']=='player' and impact['damage']>0,impact
    target.wait_for_selector('#hitNotice')
    target.screenshot(path=out/'player-hit.png')
    life=target.evaluate("fetch('/api/world/society').then(r=>r.json()).then(r=>r.life)")
    assert life['health']==100-impact['damage']
    assert hit['me']['armory']['case']['offences'][-1]['classification']=='犯罪'
    shooter.wait_for_selector('#surrender')
    arrest=run(shooter,'surrender',lambda:shooter.click('#surrender'))
    assert arrest['me']['armory']['case']['stage']=='criminalHold'
    assert arrest['me']['armory']['case']['seized']==['comet']
    shooter.wait_for_selector('[data-place="gate"]')
    shooter.locator('[data-place="gate"]').click()
    shooter.wait_for_function("game.dataset.near==='gate' && game.dataset.route==='idle'")
    shooter.keyboard.press('e')
    actions=shooter.locator('#placeNote')
    actions.get_by_role('button',name='尝试越狱',exact=True).wait_for()
    actions.screenshot(path=out/'jail-actions.png')
    shooter.keyboard.press('Escape')
    shooter.wait_for_function("document.querySelector('#orderStatus').textContent.includes('服刑')",timeout=29000)
    shooter.screenshot(path=out/'sentence.png')
    assert not errors,errors
    print('Ten-model gallery, shared prop displacement, live player HP, criminal custody, confiscation, court and escape menu passed.')
