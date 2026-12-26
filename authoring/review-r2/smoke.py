"""Check the unmodified local entry point. Intercept API data only."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys, json, os
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'mart-r2'))
from host import start

out=Path(sys.argv[1])
out.mkdir(parents=True,exist_ok=True)
district='--district' in sys.argv
items={'tea':'绿意补给茶','soda':'柑橘气泡饮','unsweetened-oolong':'无糖乌龙茶','noodles':'夜读热汤面'}
fixture={'user':{'id':'test'},'inventory':[dict(id=k,name=v,quantity=2) for k,v in items.items()]}
url=start()+'/explore?peopleAt=1.17'
report={}
with sync_playwright() as w:
    b=w.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--enable-unsafe-swiftshader','--no-sandbox'])
    for mobile in (False,True):
        name='touch' if mobile else 'desktop'
        size={'width':390,'height':760} if mobile else {'width':960,'height':640}
        p=b.new_page(viewport=size,is_mobile=mobile,has_touch=mobile)
        p.set_default_timeout(60000)
        errors=[]
        assets=[]
        def response(r):
            if r.status>=400:errors.append([r.status,r.url])
            if '.glb' in r.url:assets.append(r.url.split('/')[-1].split('?')[0])
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text[:180]) if m.type=='error' else None)
        p.on('response',response)
        p.route('**/api/**',lambda r:r.fulfill(json=fixture))
        p.goto(url)
        def activate(css):
            elm=p.locator(css)
            elm.tap() if mobile else elm.click()
        def shot(label):
            p.screenshot(path=out/(name+'-'+label+'.jpg'),type='jpeg',quality=94)
        assert not assets and not p.evaluate("performance.getEntriesByType('resource').some(e=>e.name.includes('.glb'))")
        activate('#enter')
        p.wait_for_function('!!document.fullscreenElement')
        p.wait_for_function("world.dataset.person==='ready' && world.dataset.parkedCar==='ready' && world.dataset.martAsset==='blender-glb'")
        if district:p.wait_for_function("world.dataset.district==='canopy,facades,props'")
        assert not any(key+'.glb' in assets for key in items)
        shot('street')
        activate('#inspect-walker')
        p.wait_for_timeout(450)
        shot('walker')
        activate('#level')
        for key,label in items.items():
            activate('#exp-bag-open')
            activate('[aria-label="拿出'+label+'"]')
            art=p.wait_for_selector('#exp-carry-view image[data-grip="'+key+'"]')
            assert art.get_attribute('href').startswith('data:image/png;base64,')
            p.wait_for_timeout(500)
            if key in ('noodles','soda'):shot(key)
            if key=='soda':
                before=p.evaluate('world.dataset.worldZ')
                if mobile:
                    box=p.locator('#exp-stick').bounding_box()
                    cd=p.context.new_cdp_session(p)
                    cd.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[dict(x=box['x']+box['width']/2,y=box['y']+box['height']*.21)]))
                else:p.keyboard.down('w')
                p.wait_for_function('z=>world.dataset.worldZ!==z',arg=before)
                if mobile:cd.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
                else:p.keyboard.up('w')
                after=p.evaluate('world.dataset.worldZ')
                assert p.locator('#exp-carry-view').is_visible()
            activate('#exp-put-away')
            p.wait_for_selector('#exp-carry-view',state='hidden')
            print(name,key,'returned',flush=True)
        expect={'ginkgo-walker.glb','xile-mart.glb','xile-sedan.glb',*(k+'.glb' for k in items)}
        if district:expect.update(['xile-canopy.glb','xile-facades.glb','xile-props.glb'])
        assert set(assets)==expect,assets
        activate('#exit')
        p.wait_for_function('!document.fullscreenElement')
        p.wait_for_url('**/',timeout=30000)
        assert not errors,errors
        report[name]=dict(viewport=size,chromium=b.version,rawEntry=True,fullscreen=True,assets=assets,
                          heldAndReturned=list(items),moveWhileHolding=[before,after],exit=p.url.endswith('/'),errors=errors)
        (out/'result.json').write_text(json.dumps(report,indent=2)+'\n')
        p.close()
    b.close()
