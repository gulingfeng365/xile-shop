"""Watch a dispatched NPC through a freight-station junction, on a fresh national clock."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path(os.getenv('LIFE_DIR','/tmp/driver-tour'))
out.mkdir(parents=True,exist_ok=True)
city=int(os.getenv('CITY','15'))
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=browser.new_page(viewport={'width':1060,'height':790})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    d=p.locator('#society')
    try:
        p.goto(os.environ['CITY_URL']+'/open-world')
        p.wait_for_timeout(2400)
        p.click('#civic')
        p.select_option('#society form select',str(city))
        p.wait_for_timeout(1400)
        d.get_by_text('招聘',exact=True).click()
        d.locator('section > select').last.select_option(str(city*12+8))
        d.get_by_text('前往货运站',exact=True).click()
        p.wait_for_selector(f'#game[data-near="district-{city}-8"]',timeout=300000)
        print('Freight station',city,p.inner_text('#status'),flush=True)
        p.wait_for_function('Number(game.dataset.couriers)>0',timeout=520000)
        print('Freight approach',p.get_attribute('#game','data-couriers'),flush=True)
        p.screenshot(path=out/f'approach-{city}.png')
        p.wait_for_timeout(3000)
        p.screenshot(path=out/f'truck-{city}.png')
        p.wait_for_function('Number(game.dataset.couriers)===0',timeout=50000)
        p.screenshot(path=out/f'clear-{city}.png')
        assert not errors,errors
        print('Cleared',flush=True)
    except Exception:
        print(errors,p.inner_text('#status'),flush=True)
        p.screenshot(path=out/f'error-{city}.png')
        raise
    finally:browser.close()
