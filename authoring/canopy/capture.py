"""Fixed cameras in the actual district. Reuse the mart review host and entry."""
from pathlib import Path
import sys,os,base64
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'mart-r2'))
from host import start

poses={
 'corner':[2.41,1.65,-11.24,7.9,1.95,-7.2,70],
 'avenue':[0,1.64,-1.30,0,2.82,-12,64],
 'ginkgo':[-1.56,1.73,6.45,-4.18,2.53,4,72],
 'walkway':[-2.28,1.64,-12.91,-4.13,2.46,-16.28,64],
 'signs':[.18,1.75,-5.10,-2.63,2.45,-10.82,67],
 'green':[8.4,1.69,9.42,8.8,2.47,13.4,63],
 'civic':[3.78,1.62,-9.88,7.47,2.22,-14.26,69],
 'post':[-3.84,1.65,7.25,-7.68,1.96,3.25,72],
 'street':[0,1.64,-1.3,0,1.65,-9,66]
}
target=Path(sys.argv[1])
target.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--enable-unsafe-swiftshader','--no-sandbox'])
    p=b.new_page(viewport=dict(width=960,height=640))
    p.set_default_timeout(90000)
    logs=[]
    p.on('pageerror',lambda e:logs.append(str(e)))
    p.on('console',lambda m:logs.append(m.text[:180]) if m.type=='error' else None)
    def lens(route):
        response=route.fetch()
        anchor='renderer.render(scene,camera);'
        assert response.text().count(anchor)==1
        route.fulfill(response=response,body=response.text().replace(anchor,"""window.viewFrom=([x,y,z,u,v,w,fov])=>{
          const cam=camera.clone();
          cam.fov=fov;cam.updateProjectionMatrix();cam.position.set(x,y,z);cam.lookAt(u,v,w);
          renderer.render(scene,cam);
          return renderer.domElement.toDataURL('image/jpeg',.976)
        };"""+anchor))
    p.route('**/renderer.js*',lens)
    p.route('**/api/**',lambda r:r.fulfill(json={}))
    p.goto(start()+'/explore?peopleAt=1.17')
    assert not p.evaluate("performance.getEntriesByType('resource').some(e=>e.name.includes('.glb'))")
    p.locator('#enter').click()
    p.wait_for_function("!!document.fullscreenElement && !!window.viewFrom && world.dataset.martAsset==='blender-glb' && world.dataset.person==='ready' && world.dataset.parkedCar==='ready'")
    if sys.argv[2]!='base':p.wait_for_function('value=>world.dataset.district===value',arg=sys.argv[2])
    p.locator('#inspect-walker').click()
    p.wait_for_timeout(350)
    for key in sys.argv[3:] or poses:
        frame=p.evaluate('a=>viewFrom(a)',poses[key])
        (target/(key+'.jpg')).write_bytes(base64.b64decode(frame.split(',')[1]))
    p.locator('#exit').click()
    p.wait_for_function('!document.fullscreenElement')
    b.close()
    print(target,logs)
    assert not logs
