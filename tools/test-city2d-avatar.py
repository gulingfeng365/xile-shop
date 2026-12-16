"""Two isolated browser accounts. Server profile, rendering, nearby presence and reload."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os
out=Path(os.getenv('LIFE_DIR','/tmp/bodies'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    pages=[]
    errors=[]
    for mobile in [True,False]:
        p=browser.new_page(viewport={'width':390 if mobile else 1140,'height':844},has_touch=mobile,is_mobile=mobile)
        p.set_default_timeout(20000)
        p.on('pageerror',lambda error:errors.append(str(error)))
        p.goto(os.environ['CITY_URL']+os.getenv('CITY_ROUTE','/open-world'))
        pages.append(p)
    def profile(p):
        r=p.request.get(os.environ['CITY_URL']+'/api/world/society?crew=0')
        assert r.ok,r.status
        return r.json()['avatar']
    def edit(p,gender,age,height,build,hair,outfit,tag):
        p.click('#civic')
        d=p.locator('#society')
        d.get_by_text('我的',exact=True).click()
        editor=d.locator('.avatarEditor')
        editor.locator('summary').click()
        for key,val in locals().copy().items():
            if key in ('age','height'):editor.locator('[name='+key+']').fill(str(val))
            if key in ('gender','build','hair','outfit'):editor.locator('[name='+key+']').select_option(str(val))
        editor.locator('canvas').scroll_into_view_if_needed()
        p.screenshot(path=out/(tag+'-editor.png'))
        with p.expect_response(lambda r:r.url.split('?')[0].endswith('/api/world/society') and r.request.method=='POST' and '"avatar"' in (r.request.post_data or '')) as response:
            editor.get_by_text('保存人物资料',exact=True).click()
        assert response.value.ok,response.value.text()[:150]
        got=profile(p)
        assert got==dict(gender=gender,age=age,height=height,build=build,hair=hair,outfit=outfit),got
        print(tag,got,flush=True)
        d.locator('form button').first.click()
        p.wait_for_timeout(1400)
        p.screenshot(path=out/(tag+'-street.png'))
        return got
    a,b=pages
    try:
        a.wait_for_timeout(1800)
        first=edit(a,'女',9,130,0,4,2,'child')
        a.keyboard.down('ArrowRight');a.wait_for_timeout(320);a.keyboard.up('ArrowRight')
        second=edit(b,'男',70,181,3,5,5,'elder')
        with b.expect_response(lambda r:'/api/world/society/presence' in r.url) as presence:
            b.wait_for_timeout(1400)
        nearby=presence.value.json()['nearby']
        assert any(v.get('avatar')==first for v in nearby),nearby
        b.screenshot(path=out/'neighbors.png')
        a.reload();a.wait_for_timeout(2100)
        assert profile(a)==first
        edit(a,'女',27,186,2,6,3,'adult')
        assert profile(b)==second
        assert not errors,errors[:3]
    except Exception:
        for i,p in enumerate(pages):p.screenshot(path=out/f'error-{i}.png')
        print(errors[:3],a.inner_text('#status'),a.inner_text('#society footer'),flush=True)
        raise
    finally:browser.close()
