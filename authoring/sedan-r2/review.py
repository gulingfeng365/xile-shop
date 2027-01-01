"""Capture the parked model in the real /explore renderer without editing shared code."""
import argparse
import base64
import functools
import http.server
import json
import os
from pathlib import Path
import shutil
import threading

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
CAMERAS = {
    # camera xyz, target xyz, vertical FOV
    'front': [-1.91, 1.27, -3.01, 1.43, .71, -6.76, 37],
    'lamp': [.11, .82, -3.44, .90, .59, -4.74, 36],
    'rim': [-.64, .41, -5.54, .63, .36, -5.54, 39],
    'tread': [-.20, .36, -4.68, .62, .33, -5.59, 39],
    'glass': [-1.85, 1.4, -6.21, 1.06, 1.07, -7.25, 37],
    'rear': [-1.09, 1.22, -10.95, 1.43, .70, -7.41, 37],
    'tail': [.22, .93, -10.63, .81, .69, -9.19, 36],
    'hood': [1.60, 1.70, -3.36, 1.43, .87, -5.42, 38],
}
SNAP = '''window.sedanShot=(x,y,z,u,v,w,f)=>{
  const pos=camera.position.clone(),quat=camera.quaternion.clone(),fov=camera.fov;
  camera.fov=f;camera.updateProjectionMatrix();camera.position.set(x,y,z);
  camera.lookAt(u,v,w);renderer.render(scene,camera);
  const url=renderer.domElement.toDataURL("image/jpeg",.96);
  camera.position.copy(pos);camera.quaternion.copy(quat);camera.fov=fov;camera.updateProjectionMatrix();return url;
};renderer.render(scene,camera);'''


class Handler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        route = self.path.split('?')[0]
        if route in ('/explore', '/explore-legacy'):
            self.path = route + '.html'
        super().do_GET()

    def log_message(self, *args):
        pass


def controls(page, out, mobile):
    def activate(selector):
        button = page.locator(selector)
        if mobile:
            button.tap(timeout=60000)
        else:
            button.click(timeout=60000)

    kind = 'touch' if mobile else 'desktop'
    state = "document.querySelector('#exp-view').dataset"
    activate('#exp-drive-toggle')
    page.wait_for_function(f"{state}.carView === 'chase'")
    page.screenshot(path=str(out / (kind + '-chase.jpg')), quality=92)
    activate('#exp-drive-view')
    page.wait_for_function(f"{state}.carView === 'hood'")
    start = page.evaluate(f"{state}.carZ")
    if mobile:
        box = page.locator('#exp-stick').bounding_box()
        session = page.context.new_cdp_session(page)
        point = dict(x=box['x'] + box['width']*.5, y=box['y'] + box['height']*.21)
        session.send('Input.dispatchTouchEvent', dict(type='touchStart', touchPoints=[point]))
    else:
        page.keyboard.down('w')
    page.wait_for_function(f"z => {state}.carZ !== z", arg=start, timeout=60000)
    if mobile:
        session.send('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[]))
    else:
        page.keyboard.up('w')
    activate('#exp-drive-brake')
    page.wait_for_function(f"Number({state}.carSpeed) === 0", timeout=60000)
    print('moved', kind, start, page.evaluate(f"{state}.carZ"), flush=True)
    activate('#exp-drive-toggle')
    page.wait_for_function(f"{state}.carView === 'parked'")
    report = page.evaluate(Path(__file__).with_name('drive-check.js').read_text())
    (out / (kind + '-axles.json')).write_text(json.dumps(report, indent=2) + '\n')
    print(report, flush=True)


def run():
    parser = argparse.ArgumentParser()
    parser.add_argument('out', type=Path)
    parser.add_argument('--mobile', action='store_true')
    parser.add_argument('--site', type=Path, default=ROOT/'site')
    parser.add_argument('--drive', action='store_true',
                        help='Start near the car using a temporary street handoff, no camera injection')
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=args.site))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.getenv('CHROME') or shutil.which('chromium'),
            args=['--no-sandbox', '--enable-unsafe-swiftshader'])
        page = browser.new_page(
            viewport=dict(width=390, height=760) if args.mobile else dict(width=1080, height=720),
            is_mobile=args.mobile, has_touch=args.mobile)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))

        def route(request):
            response = request.fetch()
            request.fulfill(response=response, body=response.text().replace('renderer.render(scene,camera);', SNAP))

        if args.drive:
            page.add_init_script('''if (location.pathname === '/explore') {
              sessionStorage.setItem('xile-world-handoff-v1', JSON.stringify({
                from:'legacy', to:'three', p:{x:-.18,z:6.95,a:1.57,pitch:0}, at:Date.now()
              }));
            }''')
        elif not args.mobile:
            page.route('**/renderer.js*', route)
        url = f'http://127.0.0.1:{server.server_port}/explore?peopleAt=1.17'
        page.goto(url + ('&transfer=street' if args.drive else ''))
        assert not page.evaluate("performance.getEntriesByType('resource').some(x=>x.name.includes('.glb'))")
        page.locator('#enter').click(timeout=60000)
        page.wait_for_function('!!document.fullscreenElement')
        page.wait_for_selector('canvas[data-parked-car="ready"]', timeout=90000)
        print('car ready', flush=True)
        if args.drive:
            controls(page, args.out, args.mobile)
        elif not args.mobile:
            for key, camera in CAMERAS.items():
                shot = page.evaluate('a=>window.sedanShot(...a)', camera)
                (args.out / (key + '.jpg')).write_bytes(base64.b64decode(shot.split(',')[1]))
                print(key, flush=True)
        else:
            page.screenshot(path=str(args.out / 'mobile.jpg'))
        page.locator('#level').click()
        page.locator('#exit').click()
        page.wait_for_function('!document.fullscreenElement')
        browser.close()
        assert not errors, errors
        print('fullscreen enter / model / exit OK', flush=True)
    server.shutdown()


if __name__ == '__main__':
    run()
