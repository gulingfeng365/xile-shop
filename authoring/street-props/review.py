"""Local /explore review, no changes to the site's renderer or controls."""
import argparse
import base64
import functools
import http.server
import os
from pathlib import Path
import shutil
import threading

from playwright.sync_api import sync_playwright


# World position, look-at target and vertical field of view in degrees.
VIEWS = {
    'west-seat': [-2.34, 1.19, -8.47, -3.57, .48, -9.8, 37],
    'east-seat': [3.14, .94, -11.44, 3.53, .46, -13.22, 38],
    'reverse': [-4.44, 1.22, -11.33, -3.57, .47, -9.8, 39],
    'planter': [-2.38, .98, -3.52, -3.74, .50, -4.38, 42],
    'east-plant': [2.43, 1.22, -5.68, 3.79, .66, -4.28, 42],
    'tree-base': [-2.93, 1.06, -.80, -4.27, .41, -1.66, 38],
    'tree': [-1.26, 1.36, .38, -4.27, 1.67, -1.66, 52],
    'street': [-1.28, 1.57, -6.55, -3.68, 1.04, -9.65, 54],
}
MOBILE = {
    'seat-mobile': [2.70, 1.15, -11.15, 3.53, .60, -13.22, 70],
    'plant-mobile': [-2.34, 1.15, -3.43, -3.74, .56, -4.38, 51],
}
HOOK = """window.streetReview = {
  install: async () => {
    const {GLTFLoader} = await import('./vendor/loaders/GLTFLoader.js');
    const gltf = await new GLTFLoader().loadAsync('/three-walk/assets/xile-props.glb');
    if (!gltf.scene.matrix.equals(new T.Matrix4())) throw Error('scene not identity');
    scene.add(gltf.scene);
    const box = new T.Box3().setFromObject(gltf.scene);
    const names = [];
    gltf.scene.traverse(o=>{if(o.isMesh) names.push(o.name)});
    return {names, min:box.min.toArray(), max:box.max.toArray()};
  },
  capture: (x,y,z,u,v,w,f) => {
    const pos=camera.position.clone(), q=camera.quaternion.clone(), proj=camera.projectionMatrix.clone();
    const fov=camera.fov;
    camera.fov=f; camera.updateProjectionMatrix();
    camera.position.set(x,y,z); camera.lookAt(u,v,w); renderer.render(scene,camera);
    const pixels=renderer.domElement.toDataURL('image/jpeg', .96);
    camera.position.copy(pos); camera.quaternion.copy(q);
    camera.fov=fov; camera.projectionMatrix.copy(proj);
    camera.projectionMatrixInverse.copy(proj).invert();
    return pixels;
  }
}; renderer.render(scene,camera);"""


class Static(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        route = self.path.split('?')[0]
        if route in ('/explore', '/explore-legacy'):
            self.path = route + '.html'
        super().do_GET()

    def log_message(self, *args):
        pass


def walk(page, mobile):
    start = page.evaluate('world.dataset.worldZ')
    if mobile:
        box = page.locator('#exp-stick').bounding_box()
        session = page.context.new_cdp_session(page)
        point = dict(x=box['x'] + box['width']*.5, y=box['y'] + box['height']*.21)
        session.send('Input.dispatchTouchEvent', dict(type='touchStart', touchPoints=[point]))
    else:
        page.keyboard.down('w')
    page.wait_for_function('z=>world.dataset.worldZ!==z', arg=start, timeout=60000)
    if mobile:
        session.send('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[]))
    else:
        page.keyboard.up('w')
    print('movement', start, page.evaluate('world.dataset.worldZ'), flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('dst', type=Path)
    parser.add_argument('--site', type=Path, default=Path(__file__).resolve().parents[2]/'site')
    parser.add_argument('--base', action='store_true')
    parser.add_argument('--mobile', action='store_true')
    args = parser.parse_args()
    args.dst.mkdir(parents=True, exist_ok=True)
    h = functools.partial(Static, directory=args.site)
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), h)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as w:
        browser = w.chromium.launch(executable_path=os.getenv('CHROME') or shutil.which('chromium'),
                                     args=['--no-sandbox', '--enable-unsafe-swiftshader'])
        page = browser.new_page(
            viewport=dict(width=390, height=760) if args.mobile else dict(width=1080, height=720),
            is_mobile=args.mobile, has_touch=args.mobile)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))

        def inject(req):
            res = req.fetch()
            body = res.text()
            assert body.count('renderer.render(scene,camera);') == 1
            req.fulfill(response=res, body=body.replace('renderer.render(scene,camera);', HOOK))

        page.route('**/renderer.js*', inject)
        page.goto(f'http://127.0.0.1:{server.server_port}/explore?peopleAt=1.17')
        assert not page.evaluate("performance.getEntriesByType('resource').some(x=>x.name.includes('.glb'))")
        enter = page.locator('#enter')
        enter.tap() if args.mobile else enter.click()
        page.wait_for_function('!!document.fullscreenElement')
        page.wait_for_function("""world.dataset.parkedCar==='ready' &&
            world.dataset.person==='ready' && world.dataset.martAsset==='blender-glb'""", timeout=120000)
        print('ready', flush=True)
        if not args.base:
            print(page.evaluate('streetReview.install()'), flush=True)
        for name, camera in (MOBILE if args.mobile else VIEWS).items():
            shot = page.evaluate('a=>streetReview.capture(...a)', camera)
            (args.dst / (name + '.jpg')).write_bytes(base64.b64decode(shot.split(',')[1]))
            print(name, flush=True)
        walk(page, args.mobile)
        page.locator('#level').click()
        page.locator('#exit').click()
        page.wait_for_function('!document.fullscreenElement')
        assert not errors, errors
        print('OK', flush=True)
        browser.close()
    server.shutdown()


if __name__ == '__main__':
    main()
