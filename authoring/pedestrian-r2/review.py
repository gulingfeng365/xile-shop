"""Local /explore captures. All camera and clip hooks are confined to Playwright."""
import argparse
import base64
import functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import threading

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
SHOTS = {
    # X,Y,Z of camera and target in browser world, then vertical field of view
    'portrait': [-2.80, 1.71, -6.17, -3.05, 1.655, -6.90, 33],
    'face': [-3.05, 1.70, -6.20, -3.05, 1.69, -6.90, 28],
    'front': [-3.05, 1.16, -5.16, -3.05, .95, -6.95, 63],
    'side': [-1.22, 1.16, -6.95, -3.05, .95, -6.95, 63],
    'back': [-3.05, 1.16, -8.74, -3.05, .95, -6.95, 63],
    'torso': [-2.82, 1.34, -5.85, -3.05, 1.23, -6.95, 46],
    'profile': [-2.28, 1.66, -6.86, -3.05, 1.655, -6.90, 33],
}
DRAW = '''window.snap=(x,y,z,u,v,w,fov)=>{
  camera.fov=fov; camera.updateProjectionMatrix();
  camera.position.set(x,y,z); camera.lookAt(u,v,w);
  sun.shadow.needsUpdate=true;
  renderer.render(scene,camera);
  return renderer.domElement.toDataURL("image/jpeg",.96);
};renderer.render(scene,camera);'''
SAMPLE = '''async (idle)=>{
  const T=await import('/three-walk/vendor/three.module.min.js'),v=new T.Vector3();
  let shoes, frames=[];
  ped.traverse(o=>{if(o.material?.name==='Sneakers')shoes=o});
  const count=idle?16:48;
  for(let i=0;i<=count;i++){
    pose(1.17+(idle?0:i/24),idle?i/4:0,idle?0:1);
    ped.updateMatrixWorld(true);
    let feet=[[],[]];
    for(let j=0;j<shoes.geometry.attributes.position.count;j++){
      v.fromBufferAttribute(shoes.geometry.attributes.position,j);
      const k=+(v.x>0);
      shoes.applyBoneTransform(j,v).applyMatrix4(shoes.matrixWorld);
      feet[k].push([v.y-.038,v.z,j]);
    }
    const z=ped.position.z;
    let url='';
    if(idle && i%4===0)url=snap(-2.80,1.52,z+.84,-3.05,1.47,z,54);
    if(!idle && i%3===0)url=snap(-1.22,1.16,z,-3.05,.95,z,63);
    frames.push([feet.map(f=>f.sort((a,b)=>a[0]-b[0]).slice(0,1)[0]),url]);
  }
  return frames;
}'''


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.split('?')[0] in ['/explore', '/explore-legacy']:
            self.path = self.path.split('?')[0]+'.html'
        super().do_GET()

    def log_message(self, *_):
        pass


def hook(route):
    response = route.fetch()
    source = response.text().replace('return {root,update', 'window.pose=setPose;window.ped=root;return {root,update')
    route.fulfill(response=response, body=source.replace('renderer.render(scene,camera);', DRAW))


def save(path, url):
    path.write_bytes(base64.b64decode(url.split(',')[1]))


def run(args):
    out = Path(args.out)
    out.mkdir(exist_ok=True, parents=True)
    serve = functools.partial(Handler, directory=str(ROOT/'site'))
    with ThreadingHTTPServer(('127.0.0.1', 0), serve) as server, sync_playwright() as w:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        browser = w.chromium.launch(executable_path=os.getenv('CHROME') or None,
                                    args=['--no-sandbox','--enable-unsafe-swiftshader'])
        for mode in ['fixed'] if args.quick else ['fixed','gait','desktop','mobile']:
            mobile = mode=='mobile'
            size = (390,760) if mobile else (480,360) if mode=='gait' else (960,640)
            p = browser.new_page(viewport=dict(zip(('width','height'),size)),is_mobile=mobile,has_touch=mobile)
            errors = []
            p.on('pageerror', lambda e:errors.append(str(e)))
            p.route('**/ginkgo-walker.glb*',
                    lambda r:r.fulfill(path=args.model,content_type='model/gltf-binary'))
            if mode in ['fixed','gait']:
                p.route('**/renderer.js*',hook)
                p.route('**/pedestrian.js*',hook)
            p.goto(f'http://127.0.0.1:{server.server_port}/explore?peopleAt=1.17')
            assert not p.evaluate("performance.getEntriesByType('resource').some(x=>x.name.includes('.glb'))")
            p.locator('#enter').click()
            p.wait_for_function('!!document.fullscreenElement')
            p.wait_for_selector('#inspect-walker',timeout=65000)
            p.locator('#inspect-walker').click()
            p.wait_for_timeout(650)
            if mode=='fixed':
                for name, camera in SHOTS.items():
                    save(out/f'{name}.jpg',p.evaluate('a=>snap(...a)',camera))
            elif mode=='gait':
                for key in ['Walk','Idle']:
                    frames=p.evaluate(SAMPLE,key=='Idle')
                    for i,(_,url) in enumerate(frames):
                        if url: save(out/f'{key}-{i:02}.jpg',url)
                    (out/f'{key}.json').write_text(json.dumps([f for f,u in frames],indent=1)+'\n')
            else:
                p.screenshot(path=out/f'{mode}.jpg',quality=94)
                p.locator('#level').click()
            p.locator('#exit').click()
            p.wait_for_function('!document.fullscreenElement')
            assert not errors, errors
            p.close()
            print(mode,'passed',flush=True)
        browser.close()
        server.shutdown()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('model')
    parser.add_argument('out')
    parser.add_argument('--quick', action='store_true')
    run(parser.parse_args())
