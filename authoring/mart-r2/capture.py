"""Fixed camera review. Run against a local static copy, after native fullscreen."""
import base64,sys,os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from host import start
target=Path(sys.argv[1])
target.mkdir(parents=True,exist_ok=True)
views={
 'windows':[-3.68,1.40,-6,-5.8,1.4,-6,68],
 'display':[-4.19,1.14,-8.76,-5.8,1.13,-8.76,68],
 'aisle':[-9.36,.84,-6.85,-10.16,.76,-7.34,52],
 'juice':[-4.42,1.34,-8.43,-5.12,1.18,-8.53,43],
 'pack':[-4.47,1.26,-8.91,-5.12,1.34,-8.85,48],
 'counter':[-8.36,1.52,-6.79,-9.55,1.37,-5.38,55],
 'door':[-7.68,1.34,-2.64,-7.70,1.4,-5.03,67],
 'street':[.8,1.85,-7.2,-7.7,2,-7.2,68],
 'junction':[-2.3,1.61,-1.98,-5.1,1.5,-6.65,72],
 'corner':[2.41,1.65,-11.24,7.9,1.95,-7.2,70],
 'lamp':[-2.92,1.45,-10.12,-4.62,1.3,-6.3,64]
}
hook="""window.captureMart=([x,y,z,u,v,w,a])=>{
 const eye=camera.clone();
 eye.fov=a;eye.updateProjectionMatrix();eye.position.set(x,y,z);
 eye.lookAt(u,v,w);renderer.render(scene,eye);
 return renderer.domElement.toDataURL('image/jpeg',.965)
};renderer.render(scene,camera);"""
with sync_playwright() as w:
    b=w.chromium.launch(executable_path=os.getenv("CHROME","/tmp/chromium"),args=['--enable-unsafe-swiftshader','--no-sandbox'])
    p=b.new_page(viewport=dict(width=1104,height=736))
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.on('response',lambda r:errors.append(r.url) if r.status>=400 and '/api/' not in r.url else None)
    def camera(route):
        a=route.fetch()
        assert 'renderer.render(scene,camera);' in a.text()
        route.fulfill(response=a,body=a.text().replace('renderer.render(scene,camera);',hook))
    p.route('**/renderer.js*',camera)
    p.route('**/api/**',lambda r:r.fulfill(json={}))
    p.goto(start()+'/explore?peopleAt=1.17')
    assert not p.evaluate("performance.getEntriesByType('resource').some(e=>e.name.includes('.glb'))")
    p.locator('#enter').click()
    p.wait_for_function('!!document.fullscreenElement')
    p.wait_for_function("!!window.captureMart && world.dataset.martAsset==='blender-glb' && world.dataset.parkedCar==='ready' && world.dataset.person==='ready'",timeout=50000)
    p.locator('#inspect-walker').click()
    p.wait_for_timeout(700)
    for name in sys.argv[2:] or views:
        shot=p.evaluate('args=>captureMart(args)',views[name])
        (target/(name+'.jpg')).write_bytes(base64.b64decode(shot.split(',')[1]))
    p.locator('#level').click()
    p.locator('#exit').click()
    p.wait_for_function('!document.fullscreenElement')
    print('Captured',target,'errors',errors)
    b.close()
    assert not errors
