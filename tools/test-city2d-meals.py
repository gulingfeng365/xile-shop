"""Spend effort through ordinary commands in an isolated account, then recover on the street."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os
out=Path(os.getenv('MEAL_DIR','/tmp/ginkgo-meals'));out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':1220,'height':840})
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.set_default_timeout(30000)
 p.goto(os.environ['CITY_URL']+'/life');p.click('[href="/city2d"]')
 p.wait_for_selector('#pocket')
 p.evaluate("""async()=>{
  async function act(a){
   const res=await fetch('/api/world/society',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({...a,request:crypto.randomUUID()})});
   const q=await res.json();if(!res.ok)throw Error(q.error);return q.me
  }
  await act({type:'lease',unit:0});
  for(let n=0;n<11;n++){
   const q=await act({type:'takeTrade',resident:32,cross:false});
   await act({type:'cancelTrade',number:q.trade.number})
  }
 }""")
 p.reload();p.wait_for_selector('#pocket')
 def state():return p.request.get(os.environ['CITY_URL']+'/api/world/society').json()
 v=state();price=v['firms'][6]['price']
 assert v['me']['energy']==4
 p.keyboard.down('ArrowRight');p.locator('#meet').filter(has_text='面包房采购员').wait_for();p.keyboard.up('ArrowRight')
 p.click('#quick')
 p.get_by_role('button',name='帮工接单').click()
 offer=p.locator('#errand')
 local=offer.get_by_role('button',name='同城接单')
 assert local.is_disabled()
 p.screenshot(path=out/'before.png')
 offer.get_by_role('button',name=f'购买营养餐 · 支付 {price} 元').click()
 offer.get_by_role('button',name='吃一份营养餐 · 恢复 35').click()
 offer.get_by_text('当前体力 39',exact=False).wait_for()
 offer.get_by_role('button',name='使用租屋休息 · 恢复 30').click()
 offer.get_by_text('当前体力 69',exact=False).wait_for()
 assert local.is_enabled()
 p.screenshot(path=out/'after.png')
 local.click()
 p.locator('#errand button').filter(has_text='贴签').first.wait_for()
 after=state()
 assert after['account']['deposit']==v['account']['deposit']-price
 assert after['me']['energy']==63 and after['me']['bag']['6']==0
 assert not errors,errors
 print('Energy 4, meal 39, rest 69, accepted job 63, debit',price)
 b.close()
