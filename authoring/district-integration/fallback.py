"""Browser tests with a stale district response, opt-out, or fullscreen denied."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
import sys,os,json
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'mart-r2'))
from host import start

report={}
url=start()+'/explore?peopleAt=1.17'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),
                               args=['--enable-unsafe-swiftshader','--no-sandbox'])
    for mode in ('denied','legacy','stale-canopy','bad-facades'):
        p=browser.new_page(viewport={'width':810,'height':540})
        p.set_default_timeout(95000)
        requests=[]
        errors=[]
        warnings=[]
        p.on('request',lambda r:requests.append(Path(urlsplit(r.url).path).name))
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda msg:warnings.append(msg.text) if msg.type=='warning' and 'Retaining the original street' in msg.text else None)
        p.route('**/api/**',lambda r:r.fulfill(json={}))
        if mode=='denied':
            p.add_init_script("Object.defineProperty(document,'fullscreenEnabled',{value:false})")
        if mode=='stale-canopy':
            # Return a valid but unrelated, already distributed model.
            p.route('**/assets/xile-canopy.glb*',lambda r:r.fulfill(path=here.parents[1]/'site/three-walk/assets/xile-props.glb'))
        if mode=='bad-facades':
            p.route('**/assets/xile-facades.glb*',lambda r:r.fulfill(body='malformed',content_type='model/gltf-binary'))
        p.goto(url+('&asset=legacy' if mode=='legacy' else ''))
        assert not any(s.endswith('.glb') for s in requests)
        p.locator('#enter').click()
        if mode=='denied':
            p.wait_for_function("!document.fullscreenElement && document.querySelector('#notice').textContent.includes('全屏')")
            assert not any(s.endswith('.glb') or s=='district-assets.js' for s in requests)
            mounted='none'
        else:
            p.wait_for_function("!!document.fullscreenElement && world.dataset.person==='ready' && world.dataset.parkedCar==='ready'")
            if mode=='legacy':
                assert 'district-assets.js' not in requests
                assert not any(s in requests for s in ('xile-canopy.glb','xile-props.glb','xile-facades.glb','xile-mart.glb'))
                assert p.evaluate("world.dataset.martAsset==='legacy'")
                mounted='legacy'
            else:
                mounted='facades,props' if mode=='stale-canopy' else 'canopy,props'
                p.wait_for_function('v=>world.dataset.district===v',arg=mounted)
                assert len(warnings)==1,warnings
            start_z=p.evaluate('world.dataset.worldZ')
            p.keyboard.down('w')
            p.wait_for_function("z=>world.dataset.worldZ!==z",arg=start_z)
            p.keyboard.up('w')
            p.locator('#exit').click()
            p.wait_for_function('!document.fullscreenElement')
            p.wait_for_url('**/')
        assert not errors,errors
        report[mode]=dict(active=mounted,errors=errors,fallbackWarnings=len(warnings))
        print(mode,report[mode],flush=True)
        p.close()
    browser.close()
(here/'fallback.json').write_text(json.dumps(report,indent=2)+'\n')
