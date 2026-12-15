"""A pedestrian finds work by walking up, carries real stock and receives one payment."""
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=browser.new_page(viewport={'width':1210,'height':810})
 faults=[]
 page.on('pageerror',lambda e:faults.append(str(e)))
 page.set_default_timeout(26000)
 page.goto(os.environ['CITY_URL']+'/life');page.click('[href="/city2d"]')
 page.wait_for_selector('#game[data-near=home]')
 page.wait_for_function("document.querySelector('#society output').textContent.includes('50 倍')")
 def state():return page.request.get(os.environ['CITY_URL']+'/api/world/society').json()
 def click(selector,name):page.locator(selector).get_by_role('button',name=name,exact=True).first.click()
 before=state()
 page.keyboard.down('ArrowRight')
 page.locator('#meet').filter(has_text='面包房采购员').wait_for()
 page.keyboard.up('ArrowRight')
 page.keyboard.press('e')
 click('#placeNote','帮工接单')
 click('#errand','同城接单')
 page.locator('#errand button').filter(has_text='贴签').first.wait_for()
 reserved=state()
 assert before['firms'][6]['stock']==reserved['firms'][6]['stock']+1
 click('#errand','贴签 · 营养餐')
 page.locator('#errand button').filter(has_text='前往').first.wait_for()
 page.screenshot(path='/tmp/street-parcel.png')
 page.reload();page.wait_for_selector('#game[data-near=home]')
 page.locator('#errand button').filter(has_text='前往').first.wait_for()
 page.click('#civic');click('#society','我的')
 click('#society','搭车到喜乐城中心医院')
 page.wait_for_selector('#game[data-near="district-0-4"]')
 page.locator('#errand button').filter(has_text='E · 交付').wait_for()
 page.keyboard.press('e')
 page.wait_for_selector('#errand',state='hidden')
 page.screenshot(path='/tmp/street-delivered.png')
 after=state()
 assert not after['me'].get('trade')
 assert after['account']['deposit']==before['account']['deposit']+4
 assert after['firms'][4]['material']==1
 assert not faults,faults
 print('Supplier, parcel, reload, hospital receipt and payment passed')
 browser.close()
