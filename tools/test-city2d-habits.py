"""Real mobile requests and restored desktop state in the same temporary account."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path(os.getenv('LIFE_DIR','/tmp'))/'world'
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=browser.new_page(has_touch=True,viewport={'width':390,'height':844})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(os.environ['CITY_URL']+'/life')
    page.tap('[href="/city2d"]')
    def open_life():
        page.wait_for_selector('#game[data-near="home"]')
        page.tap('#civic')
        page.wait_for_selector('#society output:has-text("试玩银行")')
        page.locator('#society nav button').nth(3).tap()
    open_life()
    def play():
        with page.expect_response(lambda r:r.url.endswith('/api/world/society') and r.request.method=='POST' and 'habit' in r.request.post_data) as r:
            page.get_by_role('button',name='石头',exact=True).tap()
        assert r.value.ok,r.value.text()[:120]
        return r.value.json()['life']
    assert play()['mood']==100
    page.evaluate("""async()=>{
     for(let n=1;n<59;n++){
      const res=await fetch('/api/world/society',{method:'POST',headers:{'Content-Type':'application/json'},
       body:JSON.stringify({type:'habit',key:'game',hand:n%3,request:crypto.randomUUID()})});
      if(!res.ok)throw Error(await res.text())
     }
    }""")
    assert play()['mood']==82
    page.locator('#society meter[value="600"]').wait_for()
    page.get_by_text('生活习惯',exact=False).first.scroll_into_view_if_needed()
    page.screenshot(path=out/'habit-390.png')
    page.set_viewport_size({'width':1280,'height':850})
    page.reload()
    open_life()
    page.locator('#society meter[value="600"]').wait_for()
    page.screenshot(path=out/'habit-1280.png')
    assert play()['mood']==100
    assert not errors,errors
    browser.close()
