"""Both map entries must ignore the legacy local year and only read archives."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
out=Path(os.getenv('LIFE_DIR','/tmp/replay'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for key,route in [('LEGACY','/life'),('CITY','/open-world')]:
        p=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
        p.set_default_timeout(18000)
        errors=[]
        posts=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('request',lambda r:posts.append(r.post_data) if r.method=='POST' and r.url.split('?')[0].endswith('/api/world/society') else None)
        p.add_init_script("localStorage.setItem('ginkgoYears','199')")
        p.goto(os.environ[key+'_URL']+route)
        if route=='/life':p.tap('a.primary[href="/city2d"]')
        p.wait_for_timeout(3000)
        assert not errors,errors[:1]
        assert p.locator('#advance').count()==0
        assert '推进一年' not in p.content()
        assert p.locator('#publicWorks').count()==int(key=='CITY')
        p.screenshot(path=out/('entry-'+key+'.png'))
        before=len(posts)
        p.tap('#grow')
        p.wait_for_selector('#growth[open]')
        print(key,p.url,p.inner_text('#growth'),flush=True)
        p.screenshot(path=out/('replay-'+key+'.png'))
        p.tap('#growth form button')
        assert p.evaluate("localStorage.ginkgoYears")=='199' and not errors
        assert len(posts)==before,posts[before:]
        p.close()
    b.close()
