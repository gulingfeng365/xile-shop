"""Wait for the regular bus and observe the pedestrian behind its glass."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(os.getenv('OCCLUSION_DIR','/tmp/ginkgo-occlusion'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':845},has_touch=True)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(os.environ['CITY_URL']+'/life')
 p.click('[href="/city2d"]')
 p.wait_for_selector('#pocket')
 p.tap('#turnRight')
 p.wait_for_selector('#game[data-yaw="1"]')
 p.wait_for_selector('#game[data-occluded=true]',timeout=95000)
 p.screenshot(path=out/'bus.png')
 p.wait_for_selector('#game[data-occluded=false]',timeout=10000)
 p.screenshot(path=out/'after.png')
 assert p.get_attribute('#game','data-near')=='home'
 assert not errors,errors
 b.close()
