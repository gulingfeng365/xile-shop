"""The old-life handoff happens only when the actual player confirms it."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

base=os.environ['CITY_URL']
assert base.startswith('http://127.0.0.1:')
out=Path(os.getenv('LIFE_DIR','/tmp/xile-lineage-shots'))
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    user=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    other=b.new_page(viewport={'width':1240,'height':820})
    try:
        for p,k in [(user,'OWNER'),(other,'OTHER')]:
            p.context.add_cookies([dict(name='trial_id',value=os.environ['TRIAL_LINEAGE_'+k],url=base,httpOnly=True,sameSite='Lax')])
            p.goto(base+'/life',wait_until='domcontentloaded')
            p.get_by_role('link',name='走进银杏路').click()
        sealed=user.locator('#incident')
        expect(sealed.get_by_text('创建角色并继承',exact=True)).to_be_visible(timeout=15000)
        assert user.request.get(base+'/api/world/society').json()['lineageHistory']==[]
        sealed.get_by_label('新角色姓名').fill('云松')
        with user.expect_response(lambda r:r.request.method=='POST' and '"type":"continueLife"' in (r.request.post_data or '')) as got:
            sealed.get_by_text('创建角色并继承',exact=True).tap()
        assert got.value.ok,got.value.text()
        response=got.value.json()
        assert response['life']['generation']==2 and response['account']['deposit']==1250 and response['me']['bag']['6']==3
        user.reload(wait_until='domcontentloaded')
        user.locator('#civic').tap()
        panel=user.locator('#society')
        panel.get_by_role('button',name='我的',exact=True).tap()
        panel.get_by_text('已确认的角色接续',exact=True).tap()
        expect(panel.get_by_text('第 1 代 → 第 2 代 · 新角色',exact=False)).to_be_visible()
        user.screenshot(path=out/'touch-confirmed-lineage.png')
        other.locator('#civic').click()
        panel=other.locator('#society')
        panel.get_by_role('button',name='我的',exact=True).click()
        expect(panel.get_by_text('已确认的角色接续',exact=True)).to_have_count(0)
        print('player confirmed succession on touch, exact assets retained, reload retains own record only')
    finally:
        b.close()
