"""Actual browser, unmodified simulation time, eastward drive from Ginkgo Road.
Requires a local server on localhost:3000. Allow well over 71 minutes.
"""
import time
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':930,'height':680})
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(os.getenv('CITY_URL','http://localhost:3000')+'/life')
 p.click('[href="/city2d"]')
 p.wait_for_selector('#game[data-near=home]')
 p.click('#vehicle')
 p.wait_for_selector('#game[data-car=true]')
 width=3360*840
 start=time.monotonic()
 p.keyboard.down('ArrowRight')
 old=-1
 marks=set()
 while True:
  pos=int(p.get_attribute('#game','data-x'))
  elapsed=time.monotonic()-start
  marker=pos//100000
  if marker not in marks or pos<=old:
   marks.add(marker)
   print(round(elapsed,2),pos,round(100*pos/width,1),round((pos-160)/max(1,elapsed),1),errors[:2],flush=True)
   p.screenshot(path='/tmp/road-run-'+str(marker)+'.png')
  if pos<=old:break
  old=pos
  p.wait_for_timeout(6000)
 p.keyboard.up('ArrowRight')
 assert pos>width-120,(width-pos,errors)
 assert elapsed>4200
 assert not errors,errors[:3]
 print('Edge reached in',round(elapsed/60,2),'wall minutes')
 b.close()
