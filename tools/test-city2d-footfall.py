"""Human entry, 3 cities, a real street interaction, the village and the city center."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path(os.getenv('LIFE_DIR','/tmp/r75'));out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for mobile in [False,True]:
        p=b.new_page(viewport={'width':390,'height':844} if mobile else {'width':1280,'height':860},is_mobile=mobile,has_touch=mobile)
        p.set_default_timeout(12000)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.goto(os.environ['CITY_URL']+'/life')
        p.click('[href="/city2d"]');p.wait_for_selector('#armoryOpen')
        s=p.locator('#society')
        def go(city,dest):
            p.click('#civic')
            s.locator('nav button').first.click()
            s.locator('form select').select_option(str(city))
            if dest=='center':
                s.locator('.sectors button').nth(6).click()
                p.wait_for_selector(f'#game[data-near="district-{city}-6"]')
            else:
                s.locator('[aria-label="选择街区"]').select_option('30' if dest=='village' else '0')
                s.get_by_role('button',name='到站下车').click()
            p.wait_for_timeout(850)
            total,visitors=p.locator('#game').evaluate('e=>[+e.dataset.people,+e.dataset.visitors]')
            print('mobile' if mobile else 'desktop',city,dest,total,visitors,flush=True)
            p.screenshot(path=out/('city-%s-%s-%s.png'%(city,dest,'mobile' if mobile else 'desktop')))
            assert not errors,errors
            return visitors
        for city in range(3):
            center=go(city,'center')
            assert center>=8
            if city==0:
                p.click('#everyday')
                picker=p.locator('#rides select')
                who=picker.locator('option[value^="walk-"]').first.get_attribute('value')
                picker.select_option(who)
                p.get_by_role('button',name='行程与邀约').click()
                with p.expect_response(lambda r:'"op":"chat"' in (r.request.post_data or '')) as response:
                    p.get_by_role('button',name='停下来聊聊').click()
                assert response.value.ok,response.value.text()[:160]
                data=response.value.json()
                assert data['routines'][who]['label']=='驻足聊天'
                assert data['me']['streetBonds'][who]['trust']==1
                p.wait_for_timeout(1000)
                p.screenshot(path=out/('guest-talk-'+str(mobile)+'.png'))
            go(city,'district')
            village=go(city,'village')
            assert center>village,(center,village)
        p.close()
    b.close()
