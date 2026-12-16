"""Actual browser, unmodified simulation time, eastward drive from Ginkgo Road.
Requires a local server on localhost:3000. Allow over 214 minutes, or run DRIVE_LEG=0,1,2 separately.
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
 leg=os.getenv('DRIVE_LEG')
 if leg in ('1','2'):
  p.click('#trip')
  p.click('[data-reserve="'+('春麦原' if leg=='1' else '雨松林海')+'"]')
 p.click('#vehicle')
 p.wait_for_selector('#game[data-car=true]')
 width=10080*840
 goal=width if leg is None or leg=='2' else (int(leg)+1)*3360*840+400
 initial=int(p.get_attribute('#game','data-x'))
 assert abs(initial-int(leg or 0)*3360*840)<800
 start=time.monotonic()
 p.keyboard.down('ArrowRight')
 old=-1
 marks=set()
 while True:
  pos=int(p.get_attribute('#game','data-x'))
  elapsed=time.monotonic()-start
  marker=pos//100000
  if marker not in marks or pos<=old or pos>=goal:
   marks.add(marker)
   print(round(elapsed,2),pos,round(100*pos/width,1),round((pos-initial)/max(1,elapsed),1),errors[:2],flush=True)
   p.screenshot(path=os.getenv('LIFE_DIR','/tmp')+'/road-run-'+str(marker)+'.png')
  if pos<=old or pos>=goal:break
  old=pos
  p.wait_for_timeout(6000)
 p.keyboard.up('ArrowRight')
 assert pos>goal-120,(goal-pos,errors)
 assert elapsed>(4200 if leg else 12600)
 assert not errors,errors[:3]
 print('Segment completed in',round(elapsed/60,2),'wall minutes')
 b.close()
