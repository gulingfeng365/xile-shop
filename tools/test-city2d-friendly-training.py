"""Exercise only the fictional race flow; both participants must consent."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

base=os.environ['CITY_URL']
assert base.startswith('http://127.0.0.1:')
out=Path(os.getenv('LIFE_DIR','/tmp/xile-friendly-training-shots'))
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    a=browser.new_page(viewport={'width':1240,'height':820})
    b=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    def press(p,x):
        (x.tap if p==b else x.click)()
    def panel(p,tab='熟人'):
        press(p,p.locator('#civic'))
        d=p.locator('#society')
        press(p,d.get_by_role('button',name=tab,exact=True))
        return d
    def state(p):
        r=p.request.get(base+'/api/world/society')
        assert r.ok,r.text()
        return r.json()
    def act(p,x,kind):
        with p.expect_response(lambda r:r.request.method=='POST' and f'"type":"{kind}"' in (r.request.post_data or '')) as info:
            press(p,x)
        assert info.value.ok,info.value.text()
        return info.value.json()
    try:
        for p in [a,b]:
            p.set_default_timeout(16000)
            p.goto(base+'/life',wait_until='domcontentloaded')
            press(p,p.get_by_role('link',name='走进银杏路'))
        before=[state(p)['life']['fitness'] for p in [a,b]]
        d=panel(a)
        act(a,d.get_by_role('button',name='约折返跑',exact=True),'issueChallenge')
        e=panel(b)
        act(b,e.get_by_role('button',name='应约 · 喜乐城 折返跑',exact=True),'joinChallenge')
        assert [state(p)['life']['fitness'] for p in [a,b]]==before
        press(a,d.get_by_role('button',name='刷新约赛',exact=True))
        done=act(a,d.get_by_role('button',name='确认开赛 · 喜乐城 折返跑',exact=True),'acceptChallenge')
        assert done['life']['fitness']==before[0]+1
        for i,p in enumerate([a,b]):
            p.reload(wait_until='domcontentloaded')
            q=panel(p,'我的')
            expect(q.get_by_text(f'体魄 {before[i]+1} · 健康',exact=False)).to_be_visible()
            assert state(p)['life']['fitness']==before[i]+1
            p.screenshot(path=out/(('desktop' if i==0 else 'touch')+'-finished-race.png'))
        print('desktop host and touch guest agreed to a real friendly race; persisted fitness rose once for both')
    except Exception:
        a.screenshot(path=out/'desktop-error.png')
        b.screenshot(path=out/'touch-error.png')
        raise
    finally:
        browser.close()
