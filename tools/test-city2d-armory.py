"""Exercise the receipt-backed armory through the life entry in Chromium."""
from base64 import b64decode
from pathlib import Path
import os

from playwright.sync_api import sync_playwright

out = Path(os.getenv('ARMORY_DIR', '/tmp/city-armory'))
out.mkdir(parents=True, exist_ok=True)
url = os.environ['CITY_URL']

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    player = browser.new_page(viewport={'width': 1280, 'height': 880})
    player.set_default_timeout(18000)
    errors = []
    player.on('pageerror', lambda error: errors.append(str(error)))
    player.goto(url + '/life')
    player.click('[href="/city2d"]')
    player.wait_for_selector('#armoryOpen')
    player.click('#armoryOpen')
    panel = player.locator('#armory')

    def reply(action, command):
        with player.expect_response(lambda r: f'"op":"{command}"' in (r.request.post_data or '')
                                    and r.url.endswith('/society')) as pending:
            action()
        result = pending.value
        assert result.ok, (command, result.text())
        return result.json()

    def press(label, command, group=panel):
        return reply(lambda: group.get_by_role('button', name=label, exact=True).click(), command)

    first = press('购买 2 份零件 · 36 元', 'parts')
    assert first['account']['deposit'] == 1964
    built = press('组装 · 2 零件', 'assemble', panel.locator('section').first)
    assert built['me']['armory']['parts'] == 0
    paid = press('地下购买 · 460 元', 'buy')
    assert paid['account']['deposit'] == 1504
    press('装备', 'equip', panel.locator('section').first)
    reply(lambda: panel.get_by_label('彗星涂装').select_option('1'), 'finish')
    press('丢弃', 'drop', panel.locator('section').first)
    picked = press('拾取彗星', 'pick')
    assert picked['me']['armory']['items']['comet']['finish'] == 1
    press('装备', 'equip', panel.locator('section').first)
    panel.get_by_role('button', name='关闭枪支面板').click()
    player.wait_for_selector('#useItem[data-sidearm]')
    player.screenshot(path=out/'desktop.png')
    game=player.locator('#game').bounding_box()
    scale=min(2.15,max(game['width']/840,game['height']/560,.93))
    player.mouse.move(game['x']+150*scale,game['y']+158*scale)
    shot = reply(lambda: player.keyboard.press('j'), 'fire')
    muzzle = player.wait_for_function(
        "game.dataset.muzzleFlash === 'true' && game.toDataURL('image/png')"
    ).json_value()
    (out/'muzzle.png').write_bytes(b64decode(muzzle.split(',', 1)[1]))
    assert shot['armorySignals'][-1]['kind'] == 'shot'
    assert shot['me']['armory']['case']['level'] == 2
    player.wait_for_selector('#surrender')
    player.screenshot(path=out/'response.png')
    arrest = reply(lambda: player.click('#surrender'), 'surrender')
    assert arrest['me']['armory']['case']['stage'] == 'custody'
    assert arrest['me']['armory']['selected'] is None
    player.wait_for_function("document.querySelector('#orderStatus').textContent==='拘留期满'", timeout=32000)
    release = reply(lambda: player.click('#surrender'), 'release')
    assert 'case' not in release['me']['armory']
    assert release['me']['armory']['reputation'] < 100

    mobile = browser.new_context(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True).new_page()
    mobile.on('pageerror', lambda error: errors.append(str(error)))
    mobile.goto(url+'/life')
    mobile.tap('[href="/city2d"]')
    mobile.tap('#armoryOpen')
    holder = mobile.locator('#armory')
    holder.get_by_role('button',name='从储物箱偷取',exact=True).first.tap()
    holder.get_by_text('彗星',exact=True).wait_for()
    holder.get_by_role('button',name='装备',exact=True).tap()
    holder.get_by_text('彗星 · 手持',exact=True).wait_for()
    mobile.screenshot(path=out/'mobile-panel.png')
    holder.get_by_role('button',name='关闭枪支面板').tap()
    mobile.wait_for_selector('#game[data-aiming=true]')
    box=mobile.locator('#game').bounding_box()
    mobile.touchscreen.tap(box['x']+box['width']*.58,box['y']+box['height']*.68)
    with mobile.expect_response(lambda r:'"op":"fire"' in (r.request.post_data or '') and r.url.endswith('/society')) as touched:
        mobile.tap('#useItem[data-sidearm]')
    assert touched.value.ok,touched.value.text()
    mobile_result=touched.value.json()
    assert mobile_result['me']['armory']['case']['level'] >= 2
    assert abs(mobile_result['armorySignals'][-1]['dy'])>2
    mobile.screenshot(path=out/'mobile-fire.png')
    assert not errors,errors
    print('Verified desktop and touch firing, three acquisition routes, bank debits, retained finish, custody and release.')
