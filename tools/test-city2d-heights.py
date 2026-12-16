"""Three independent account profiles, one camera and the same school gate."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os
out=Path(os.getenv('LIFE_DIR','/tmp/heights'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    errors=[]
    pupils=[]
    try:
        for i,(age,cm) in enumerate([(9,124),(30,195),(22,160)]):
            p=browser.new_page(viewport={'width':1220,'height':830},device_scale_factor=2 if i==2 else 1)
            p.set_default_timeout(45000)
            p.on('pageerror',lambda e:errors.append(str(e)))
            pupils.append(p)
            p.goto(os.environ['CITY_URL']+os.getenv('CITY_ROUTE','/open-world'))
            p.wait_for_timeout(1400)
            p.click('#civic')
            d=p.locator('#society')
            d.get_by_text('我的',exact=True).click()
            if i==2:d.get_by_text('街头显示身高 · 关').click()
            editor=d.locator('.avatarEditor')
            editor.locator('summary').click()
            for k,v in [('age',age),('height',cm)]:
                editor.locator('input[name='+k+']').fill(str(v))
            for k,v in [('gender','男'),('build','1'),('hair','0'),('outfit','1')]:
                editor.locator('select[name='+k+']').select_option(v)
            with p.expect_response(lambda r:r.request.method=='POST' and '"avatar"' in (r.request.post_data or '')) as response:
                editor.get_by_text('保存人物资料',exact=True).click()
            assert response.value.json()['avatar']['height']==cm
            d.locator('form button').first.click()
            target='shop' if os.getenv('INDOOR') else 'home'
            p.click('#places [data-place='+target+']')
            p.wait_for_function("target=>game.dataset.near===target&&game.dataset.route==='idle'",arg=target)
            if os.getenv('INDOOR'):
                p.click('#action')
                p.wait_for_function('game.dataset.x==="420"')
                p.wait_for_timeout(500)
            if not os.getenv('INDOOR'):
                start=int(p.get_attribute('#game','data-x'))
                p.keyboard.down('ArrowRight')
                p.wait_for_function('x=>+game.dataset.x>=x',arg=start+[190,309,248][i])
                p.keyboard.up('ArrowRight')
            elif i!=2:
                start=int(p.get_attribute('#game','data-x'))
                key='ArrowLeft' if i==0 else 'ArrowRight'
                p.keyboard.down(key)
                p.wait_for_function('x=>Math.abs(+game.dataset.x-x)>78',arg=start)
                p.keyboard.up(key)
            print(cm,p.get_attribute('#game','data-x'),p.get_attribute('#game','data-y'),flush=True)
        for i in range(5):p.click('#zoomIn')
        p.wait_for_function('game.dataset.nearby>=2')
        p.wait_for_timeout(1900)
        p.locator('#game').screenshot(path=out/'line.png')
        p.screenshot(path=out/'page.png')
        assert not errors,errors[:2]
        p.reload()
        p.wait_for_timeout(1800)
        p.click('#civic')
        d.get_by_text('我的',exact=True).click()
        d.get_by_text('街头显示身高 · 开').click()
        print('OK',flush=True)
    except Exception:
        print(errors[:3],p.inner_text('#status'),flush=True)
        p.screenshot(path=out/'failure.png')
        raise
    finally:browser.close()
