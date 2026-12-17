"""The former employee sees actual dates and status; a second account does not."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

base = os.environ['CITY_URL']
out = Path(os.getenv('LIFE_DIR', '/tmp/xile-employment-history-shots'))
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    owner = b.new_page(viewport={'width':1240,'height':820})
    player = b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    def press(p,x):
        (x.tap if p == player else x.click)()
    def my(p):
        press(p,p.locator('#civic'))
        dlg=p.locator('#society')
        press(p,dlg.get_by_role('button',name='我的',exact=True))
        return dlg
    def setup(p,body):
        r=p.request.post(base+'/api/world/society',data=body,headers={'origin':base,'content-type':'application/json'})
        assert r.ok,r.text()
        return r.json()
    try:
        for p in (owner, player):
            p.set_default_timeout(15000)
            p.goto(base+'/open-world',wait_until='domcontentloaded')
        work=setup(owner,{'type':'found','city':0,'sector':6,'name':'晓日面包社','request':'history-browser-found'})
        firm=next(i for i,q in enumerate(work['firms']) if q['name']=='晓日面包社')
        hired=setup(player,{'type':'apply','firm':firm,'role':0,'request':'history-browser-hire'})
        assert hired['me']['firm']==firm
        player.reload(wait_until='domcontentloaded')
        panel=my(player)
        before=panel.locator('article').filter(has_text='工作履历')
        expect(before.get_by_text('入职',exact=False).last).to_be_visible()
        with player.expect_response(lambda r:r.request.method=='POST' and '"type":"quit"' in (r.request.post_data or '')) as received:
            press(player,panel.get_by_role('button',name='离职',exact=True))
        assert received.value.ok and received.value.json()['me']['firm'] is None
        player.reload(wait_until='domcontentloaded')
        panel=my(player)
        history=panel.locator('article').filter(has_text='工作履历')
        expect(history.get_by_text('离职',exact=False).last).to_be_visible()
        expect(history.get_by_text('晓日面包社',exact=False)).to_have_count(2)
        player.screenshot(path=out/'touch-private-employment-history.png')
        owner.reload(wait_until='domcontentloaded')
        other=my(owner)
        expect(other.get_by_text('工作履历',exact=True)).to_have_count(0)
        print('confirmed hire, touch quit, reload retains both; real employer cannot see private record')
    except Exception:
        owner.screenshot(path=out/'owner-error.png')
        player.screenshot(path=out/'player-error.png')
        raise
    finally:
        b.close()
