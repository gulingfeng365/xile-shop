"""Meet a resident in the street and check the same drawing after reopening."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os
out=Path(os.environ.get('LIFE_DIR','/tmp/neighbor'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    p.set_default_timeout(20000)
    errors=[]
    p.on('pageerror',lambda error:errors.append(str(error)))
    p.goto(os.environ['CITY_URL']+os.getenv('CITY_ROUTE','/open-world'))
    try:
        p.wait_for_timeout(1800)
        p.tap('#civic')
        d=p.locator('#society')
        d.get_by_text('我的',exact=True).tap()
        d.locator('summary:has-text("家人 ·")').tap()
        d.locator('p:has-text("家姐")').first.wait_for()
        p.screenshot(path=out/'family.png')
        d.locator('form button').first.tap()
        p.tap('#places [data-place=home]')
        p.wait_for_function("game.dataset.near==='home' && game.dataset.route==='idle'")
        p.keyboard.down('ArrowRight')
        p.wait_for_selector('#meet',timeout=5000)
        p.keyboard.up('ArrowRight')
        p.tap('#meet')
        p.wait_for_selector('.streetPortrait')
        seen={}
        for i in range(6):
            name=p.inner_text('#title')
            assert '岁' in name and '厘米' in name,name
            who=name.split(' · ')[0]
            if who in seen:
                assert seen[who]==name
                break
            seen[who]=name
            p.keyboard.press('Escape')
            p.tap('#meet')
        else:raise AssertionError(seen)
        p.screenshot(path=out/'meet.png')
        assert not errors,errors[:2]
        print(name)
    except Exception:
        print(errors[:2],p.inner_text('#status'),flush=True)
        p.screenshot(path=out/'error.png')
        raise
    finally:browser.close()
