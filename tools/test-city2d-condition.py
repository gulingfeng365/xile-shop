"""Run through a full fatigue and recovery cycle on foot in a fresh browser."""
import os,time
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=b.new_page(viewport={'width':1220,'height':840})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(os.environ['CITY_URL']+'/life')
    p.click('[href="/city2d"]')
    p.wait_for_selector('#pocket')
    p.click('#vehicle')
    p.click('#vehicle')
    p.keyboard.down('Shift')
    p.keyboard.down('ArrowRight')
    p.wait_for_selector('#breath:visible')
    p.wait_for_function('Number(game.dataset.stamina)<95')
    x=int(p.get_attribute('#game','data-x'))
    pace=int(p.get_attribute('#game','data-pace'))
    p.screenshot(path='/tmp/r70/run.png')
    p.wait_for_function("breath.innerText.includes('放慢脚步')",timeout=35000)
    p.screenshot(path='/tmp/r70/winded.png')
    p.keyboard.up('ArrowRight')
    p.keyboard.up('Shift')
    end=int(p.get_attribute('#game','data-x'))
    assert int(p.get_attribute('#game','data-pace'))<pace
    print('Ran',end-x,'units, slowed from',pace,'to',p.get_attribute('#game','data-pace'),flush=True)
    p.reload()
    p.wait_for_selector('#pocket')
    p.wait_for_selector('#breath:visible')
    assert int(p.get_attribute('#game','data-stamina'))<80
    p.wait_for_selector('#breath',state='hidden',timeout=25000)
    assert not errors,errors
    print('Fatigue persisted through reload, recovered at rest',flush=True)
    b.close()
