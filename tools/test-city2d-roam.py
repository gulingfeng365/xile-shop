"""Run against the local tools/preview-city2d.py server in a fresh browser."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    page = browser.new_page(viewport={'width': 1280, 'height': 850})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(os.getenv('CITY_URL','http://localhost:3000')+'/life')
    page.click('[href="/city2d"]')
    page.wait_for_selector('#game[data-near="home"]')
    page.click('#trip')
    page.check('#navigate')
    page.locator('#lines button').last.click()
    assert '东海岸' in page.inner_text('#bearing')
    assert page.get_attribute('#game','data-near') == 'home'
    page.click('#vehicle')
    page.keyboard.down('ArrowRight')
    page.wait_for_function('Number(game.dataset.x)>1000')
    page.keyboard.up('ArrowRight')
    page.click('#vehicle')
    page.click('#trip')
    page.locator('#lines button').last.click()
    assert int(page.get_attribute('#game','data-x')) > 2800000

    def walk(selector):
        control = page.locator(selector).first
        destination = control.get_attribute('data-place')
        control.click()
        page.wait_for_function("k=>game.dataset.near===k&&game.dataset.route==='idle'", arg=destination)

    walk('#places button')
    page.click('#action')
    walk('[data-place="stairs"]')
    page.click('#action')
    assert page.get_attribute('#game','data-floor') == '2'
    walk('[data-place="service"]')
    page.click('#action')
    for sign in page.inner_text('#body'):
        if sign in '◆●★▲':
            page.get_by_role('button',name=sign,exact=True).click()
    assert '12 券' in page.inner_text('#wallet')
    page.click('#placeNote form button')
    walk('[data-place="exit"]')
    page.click('#action')
    page.click('#action')
    page.set_viewport_size({'width':390,'height':844})
    page.click('#trip')
    page.locator('#lines button').first.click()
    assert page.get_attribute('#game','data-near') == 'bus'
    page.reload()
    page.wait_for_function("document.querySelector('#wallet').textContent.includes('12 券')")
    assert not errors, errors
    browser.close()
    print('Travel, driving, floor activity, mobile return and persistence passed')
