"""Local browser comparison only. The injected hook never changes site files."""
import argparse
import base64
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        path=self.path.split('?')[0]
        if path in ['/explore','/explore-legacy']:
            self.path=path+'.html'
        super().do_GET()

    def log_message(self, *_):
        pass


VIEWS = {
    'post':[-7.48,1.61,8.25,-7.70,1.91,3.275,53],
    'post-walk':[-7.70,1.64,5.68,-7.70,1.91,3.275,86],
    'post-entry':[-7.03,1.40,4.99,-7.72,1.34,3.275,73],
    'archive':[-7.95,1.82,-10.52,-7.80,2.60,-13.80,85],
    'archive-window':[-8.83,1.51,-12.29,-9.73,1.47,-13.80,69],
    'archive-side':[-2.34,1.65,-16.44,-4.725,1.66,-16.53,65],
    'telecom':[7.71,1.68,8.17,7.70,2.07,3.25,57],
    'civic':[7.56,1.88,-10.42,7.7,2.69,-14,83],
    'corner':[-3.02,1.53,-11.00,-7.34,2.44,-14.4,62],
    'reveal':[-6.46,1.51,-13.15,-7.50,1.50,-13.80,66],
    'avenue':[-1.32,1.60,-0.38,-5.0,1.71,1.65,64],
}
PHONE = {'mobile':[-7.69,1.64,5.64,-7.70,1.82,3.275,88]}
CLEARANCE = {
    'civic-side':[2.18,1.35,-13.92,4.55,1.45,-15.03,62],
    'civic-sill':[3.86,.63,-14.12,4.50,.63,-14.86,64],
    'civic-plinth':[4.15,.32,-15.87,4.47,.39,-14.85,47],
}
TOUCH = {'civic-mobile':[3.10,1.34,-14.05,4.55,1.14,-14.95,76]}
HOOK = """
if(!window.facadeShot){
  window.facadeShot = ([x,y,z,tx,ty,tz,fov])=>{
    const eye=camera.clone();
    eye.fov=fov; eye.updateProjectionMatrix();
    eye.position.set(x,y,z); eye.lookAt(tx,ty,tz);
    renderer.render(scene,eye);
    return renderer.domElement.toDataURL('image/jpeg',.966);
  };
  window.facadeMount = async()=>{
    const {GLTFLoader}=await import('./vendor/loaders/GLTFLoader.js');
    const gltf=await new GLTFLoader().loadAsync(
      new URL('./assets/xile-facades.glb',import.meta.url).href);
    scene.add(gltf.scene);
    gltf.scene.updateMatrixWorld(true);
    let meshes=0, triangles=0;
    gltf.scene.traverse(o=>{
      if(!o.isMesh)return;
      ++meshes; triangles+=(o.geometry.index||o.geometry.attributes.position).count/3;
    });
    return {meshes,triangles,root:gltf.scene.matrixWorld.toArray()};
  };
}
renderer.render(scene,camera);
"""


def capture(browser, url, out, baseline, mobile, quick, clearance, asset):
    errors = []
    p=browser.new_page(viewport=dict(width=390 if mobile else 1080,height=760 if mobile else 720),
                       is_mobile=mobile,has_touch=mobile)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
    def inject(route):
        res=route.fetch()
        src=res.text()
        assert src.count('renderer.render(scene,camera);')==1
        route.fulfill(response=res,body=src.replace('renderer.render(scene,camera);',HOOK))
    p.route('**/renderer.js*',inject)
    if asset:
        p.route('**/xile-facades.glb',lambda r:r.fulfill(path=asset,content_type='model/gltf-binary'))
    p.route('**/api/**',lambda route:route.fulfill(json={}))
    p.goto(url+'/explore?peopleAt=1.17')
    assert not p.evaluate("performance.getEntriesByType('resource').some(e=>e.name.includes('.glb'))")
    p.locator('#enter').click()
    p.wait_for_function('!!document.fullscreenElement')
    p.wait_for_function("""!!window.facadeShot && world.dataset.martAsset==='blender-glb'
                       && world.dataset.parkedCar==='ready' && world.dataset.person==='ready'""",timeout=85000)
    if not baseline:
        info=p.evaluate('()=>facadeMount()')
        assert info['root']==[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
        print('loaded',info,flush=True)
    # Check actual motion before taking review shots. Reset preserves camera parity.
    start=p.evaluate('Number(world.dataset.worldZ)')
    if mobile:
        box=p.locator('#exp-stick').bounding_box()
        contact={'x':box['x']+.5*box['width'],'y':box['y']+.21*box['height']}
        client=p.context.new_cdp_session(p)
        client.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[contact]))
    else:
        p.keyboard.down('w')
    p.wait_for_function('v=>Number(world.dataset.worldZ)>v+.02',arg=start,timeout=20000)
    if mobile:
        client.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
    else:
        p.keyboard.up('w')
    p.locator('#reset').click()
    p.wait_for_function('v=>Math.abs(Number(world.dataset.worldZ)-v)<.01',arg=start)
    p.locator('#inspect-walker').click()
    p.wait_for_timeout(350)
    views=(TOUCH if mobile else CLEARANCE) if clearance else (PHONE if mobile else VIEWS)
    for i,(name,args) in enumerate(views.items()):
        if quick and i>4:continue
        shot=p.evaluate('a=>facadeShot(a)',args)
        (out/(name+'.jpg')).write_bytes(base64.b64decode(shot.split(',')[1]))
    p.locator('#level').click()
    p.locator('#exit').click()
    p.wait_for_function('!document.fullscreenElement')
    p.close()
    assert not errors,errors
    print('mobile' if mobile else 'desktop','passed',flush=True)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('out',type=Path)
    parser.add_argument('--baseline',action='store_true')
    parser.add_argument('--quick',action='store_true')
    parser.add_argument('--clearance',action='store_true')
    parser.add_argument('--asset',type=Path)
    args=parser.parse_args()
    args.out.mkdir(exist_ok=True,parents=True)
    site=Path(__file__).resolve().parents[2]/'site'
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(site))) as server:
        Thread(target=server.serve_forever,daemon=True).start()
        url='http://127.0.0.1:%d'%server.server_port
        with sync_playwright() as w:
            b=w.chromium.launch(executable_path=os.getenv('CHROME') or None,
                                args=['--no-sandbox','--enable-unsafe-swiftshader'])
            for mobile in ([False] if args.quick else [False,True]):
                capture(b,url,args.out,args.baseline,mobile,args.quick,args.clearance,args.asset)
            b.close()
        server.shutdown()


if __name__=='__main__':
    main()
