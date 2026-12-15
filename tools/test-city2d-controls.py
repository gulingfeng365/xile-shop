"""Verify actual canvas taps, screen-relative movement, driving and indoor return."""
import math,os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=browser.new_page(viewport={'width':1260,'height':860})
 p.set_default_timeout(35000)
 faults=[]
 p.on('pageerror',lambda e:faults.append(str(e)))
 p.goto(os.environ['CITY_URL']+'/life')
 p.click('[href="/city2d"]')
 p.wait_for_selector('#game[data-near=home]')
 def turn(k):
  p.keyboard.press('x')
  for _ in range(min(k,16-k)):p.keyboard.press('c' if k<9 else 'q')
  p.wait_for_selector(f'#game[data-yaw="{k}"]')
 turn(4)
 p.keyboard.down('ArrowDown')
 p.wait_for_function('Number(game.dataset.x)>235')
 p.keyboard.up('ArrowDown')
 assert p.get_attribute('#game','data-y')=='200'
 p.reload()
 p.wait_for_selector('#game[data-near=home]')
 for _ in range(3):p.click('#zoomOut')
 turn(8)
 r=p.locator('#game').bounding_box()
 scale=max(.93,r['width']/840,r['height']/560)*.68
 # The shop back wall is 480 units east, its ground line 161 units north.
 p.mouse.click(r['x']+r['width']/2-480*scale,r['y']+r['height']/2+54*scale)
 p.wait_for_selector('#game[data-route=walking]',timeout=9000)
 p.wait_for_selector('#game[data-route=idle][data-near=shop]')
 p.keyboard.press('e')
 p.wait_for_selector('#game[data-location=shop][data-yaw="0"]')
 assert p.locator('#orbit').is_hidden()
 p.keyboard.press('e')
 p.wait_for_selector('#game[data-location=street][data-yaw="8"]')
 print('Shop rear picked, entry and return retained 180 degrees',flush=True)
 p.reload();p.wait_for_selector('#game[data-near=home]')
 p.click('#vehicle')
 turn(4)
 p.keyboard.down('ArrowDown')
 p.wait_for_function('Number(game.dataset.x)>1100')
 p.keyboard.up('ArrowDown')
 assert abs(float(p.get_attribute('#game','data-heading')))<.01
 p.screenshot(path='/tmp/orbit-steering.png')
 print('Quarter turn steering continued east across a block seam',flush=True)
 assert not faults,faults[:3]
 browser.close()
