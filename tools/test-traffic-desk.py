"""Drive on the real shared clock, then inspect and settle the camera ticket."""
import os
import base64
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path(os.environ.get('LIFE_DIR','/tmp/traffic-desk'))
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    attempts=int(os.environ.get('TRAFFIC_ATTEMPTS','10'))
    for mobile in (False,True):
        prefix='touch' if mobile else 'desktop'
        p=browser.new_page(viewport={'width':390,'height':844} if mobile else {'width':1240,'height':820},is_mobile=mobile,has_touch=mobile)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        def tap(button):
            button.tap() if mobile else button.click()
        def shot(name):
            p.screenshot(path=out/(prefix+'-'+name+'.png'))
        try:
            p.goto(os.environ['CITY_URL']+os.getenv('CITY_PATH','/open-world'))
            for attempt in range(attempts):
                p.wait_for_timeout(2200)
                tap(p.locator('#vehicle'))
                p.wait_for_function("game.dataset.car==='true'")
                x=int(p.get_attribute('#game','data-x'))
                # Begin at the start of red. Never skip time or modify the signal.
                for light in ('绿灯','红灯'):
                    p.wait_for_selector('#game[data-signal="'+light+'"]',timeout=18000)
                # Let the server observe a stopped vehicle after the phase change.
                with p.expect_response(lambda r:r.url.endswith('/presence') and r.request.post_data_json.get('driving')) as observation:
                    p.wait_for_timeout(300)
                assert observation.value.ok
                assert p.get_attribute('#game','data-signal')=='红灯'
                if mobile:
                    c=p.context.new_cdp_session(p)
                    b=p.locator('#stick').bounding_box()
                    c.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':b['x']+.84*b['width'],'y':b['y']+.5*b['height']}]})
                else:p.keyboard.down('ArrowRight')
                p.wait_for_function('x=>+game.dataset.x>x+155',arg=x,timeout=6000)
                if mobile:c.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
                else:p.keyboard.up('ArrowRight')
                p.wait_for_function("document.querySelector('#status').textContent.includes('交警抓拍')",timeout=11000)
                if attempt in (0,attempts-1):shot(f'{attempt+1:02d}-crossing')
                tap(p.locator('#civic'))
                d=p.locator('#society')
                tap(d.get_by_text('交警',exact=True))
                evidence=d.get_by_alt_text('路口固定摄像头抓拍').first
                p.evaluate('sessionStorage.clear()')
                pay=d.get_by_text('缴纳 60 元',exact=True)
                assert pay.count()==1,d.inner_text()
                ticket_card=pay.locator('xpath=..')
                title=ticket_card.locator('b').inner_text()
                ticket_id=int(title.split('#',1)[1].split(' ',1)[0])
                evidence=ticket_card.get_by_alt_text('路口固定摄像头抓拍').first
                evidence.wait_for()
                evidence.scroll_into_view_if_needed()
                assert evidence.evaluate('img=>img.naturalWidth>0')
                fixed=evidence.get_attribute('src')
                assert fixed.startswith('data:image/png;base64,')
                if attempt in (0,attempts-1):
                    (out/(prefix+f'-{attempt+1:02d}-camera.png')).write_bytes(base64.b64decode(fixed.split(',')[1]))
                pay.scroll_into_view_if_needed()
                if attempt in (0,attempts-1):shot(f'{attempt+1:02d}-ticket')
                with p.expect_response(lambda r:r.request.method=='POST' and '"pay"' in (r.request.post_data or '')) as res:
                    tap(pay)
                data=res.value.json()
                expected=2000-60*(attempt+1)
                assert data['account']['deposit']==expected and data['me']['tickets'][0]['id']==ticket_id and data['me']['tickets'][0]['paid']
                d.get_by_text('待缴 0 笔',exact=False).first.wait_for()
                if attempt in (0,attempts-1):shot(f'{attempt+1:02d}-paid')
                p.reload()
                p.wait_for_timeout(2200)
                tap(p.locator('#civic'))
                tap(d.get_by_text('交警',exact=True))
                ticket_card=d.locator('article').filter(has_text=f'闯红灯 · #{ticket_id} · 已缴清')
                ticket_card.get_by_text(f'闯红灯 · #{ticket_id} · 已缴清',exact=True).wait_for()
                evidence=ticket_card.get_by_alt_text('路口固定摄像头抓拍').first
                evidence.wait_for()
                assert evidence.get_attribute('src')==fixed
                assert not pay.count() and not errors,errors
                print(prefix,f'{attempt+1}/{attempts} paid once',data['account']['deposit'],flush=True)
                p.keyboard.press('Escape')
        except Exception:
            print(errors,p.inner_text('#status'),flush=True)
            shot('error')
            raise
        finally:p.close()
    browser.close()
