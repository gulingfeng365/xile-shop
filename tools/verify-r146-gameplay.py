#!/usr/bin/env python3
"""Playwright close-ups for hand-anchored weapons, street cars, and combatFire."""
import json, os, subprocess, time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ART = Path('/opt/cursor/artifacts')
ART.mkdir(parents=True, exist_ok=True)
BUNDLE = Path('/tmp/world63-owner-worker.mjs')

def build_bundle():
    packed = subprocess.check_output(
        ['python3', str(ROOT / 'tools/build-city2d-worker.py'), '--world63-owner-rollout'],
        cwd=ROOT, text=True,
    )
    entry = (ROOT / 'development/society/world63-owner-entry.mjs').resolve().as_uri()
    BUNDLE.write_text(packed.replace("'./world63-owner-entry.mjs'", json.dumps(entry)), encoding='utf-8')

SERVER = r'''
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';
import {sandbox, guest} from './development/society/preview.mjs';
import {initializePausedNationalWorld} from './development/society/fresh-national-world.mjs';
import {newBlankPlayer} from './development/society/player-shape.mjs';

const {default: edge} = await import(pathToFileURL('/tmp/world63-owner-worker.mjs').href);
const env = sandbox(), raw = 1802480205842;
let clockPaused = true, clockSamplingAt = Date.now();
Object.assign(env, {
  SOCIETY: 'enabled',
  WORLD63_OWNER_ROLLOUT: 'owner-approved-v1',
  WORLD_CLOCK: {fetch: () => Response.json({
    worldMs: clockPaused ? raw : raw + Math.max(0, Date.now() - clockSamplingAt) * 50,
    paused: clockPaused, rate: clockPaused ? 0 : 50, revision: clockPaused ? 1 : 2
  })}
});
const owner = await guest(env.db);
env.XILE_OWNER_UID = owner.id;
env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(owner.id, JSON.stringify(newBlankPlayer()));
if (!(await initializePausedNationalWorld(env, {worldMs: raw, revision: 1})).ok) throw Error('world init failed');
clockSamplingAt = Date.now(); clockPaused = false;

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, origin);
    const headers = {...req.headers};
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = chunks.length ? Buffer.concat(chunks) : undefined;
    const out = await edge.fetch(new Request(url, {method: req.method, headers, body}), env);
    res.writeHead(out.status, Object.fromEntries(out.headers));
    res.end(Buffer.from(await out.arrayBuffer()));
  } catch (error) {
    console.error(error);
    res.writeHead(500); res.end(String(error));
  }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const origin = 'http://127.0.0.1:' + server.address().port;
console.log(JSON.stringify({origin, token: owner.token, id: owner.id}));
'''

def start_server():
    proc = subprocess.Popen(
        ['node', '--input-type=module', '-e', SERVER],
        cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
        env={**os.environ, 'CITY_NATIONAL': '1'},
    )
    line = proc.stdout.readline()
    if not line:
        raise RuntimeError(proc.stderr.read() or 'preview failed to start')
    return proc, json.loads(line)

def wait_until(page, expression, timeout=20000):
    deadline = time.time() + timeout / 1000
    last = None
    while time.time() < deadline:
        last = page.evaluate(expression)
        if last:
            return last
        page.wait_for_timeout(120)
    raise TimeoutError(f'timed out waiting for {expression!r}: {last}')

def wait_map(page):
    wait_until(
        page,
        "document.body?.hasAttribute('data-world63-owner-play') && document.querySelector('#game')?.dataset.x",
        timeout=45000,
    )

def api(page, origin, payload):
    payload = {**payload, 'request': payload.get('request') or ('r146-' + os.urandom(8).hex())}
    res = page.request.post(
        origin + '/api/world/world63/society',
        data=json.dumps(payload),
        headers={'Content-Type': 'application/json', 'X-Xile-Map-Mode': 'national-63', 'Origin': origin},
    )
    try:
        body = res.json()
    except Exception:
        body = {'error': res.text()}
    return {'status': res.status, 'body': body}

def close_dialogs(page):
    page.evaluate("() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); }")

def player_clip(page, pad=90):
    box = page.locator('#game').bounding_box()
    info = page.evaluate("""() => {
      const canvas = document.querySelector('#game');
      const world = document.querySelector('.world');
      const rect = world.getBoundingClientRect();
      return {x:+canvas.dataset.x, y:+canvas.dataset.y, left:rect.left, top:rect.top, width:rect.width, height:rect.height};
    }""")
    cx = info['left'] + info['width'] / 2
    cy = info['top'] + info['height'] / 2
    return {
        'x': max(0, cx - pad),
        'y': max(0, cy - pad - 20),
        'width': pad * 2,
        'height': pad * 2 + 20,
    }

def open_owner(browser, origin, token, width, height, mobile=False):
    context = browser.new_context(
        viewport={'width': width, 'height': height},
        device_scale_factor=1,
        is_mobile=mobile,
        has_touch=mobile,
    )
    page = context.new_page()
    client = context.new_cdp_session(page)
    client.send('Network.setCookie', {
        'name': '__Host-xile_session', 'value': token, 'url': origin + '/',
        'secure': True, 'httpOnly': True, 'sameSite': 'Lax', 'path': '/',
    })
    page.goto(origin + '/open-world', wait_until='domcontentloaded')
    wait_map(page)
    close_dialogs(page)
    return context, page

def equip(page, origin, model):
    issued = api(page, origin, {'type': 'armory', 'op': 'issue', 'model': model})
    if issued['status'] != 200:
        equipped = api(page, origin, {'type': 'armory', 'op': 'equip', 'model': model})
        assert equipped['status'] == 200, equipped
    page.reload(wait_until='domcontentloaded')
    wait_map(page)
    close_dialogs(page)
    wait_until(page, "!document.querySelector('#combatFire')?.hidden", timeout=20000)

def aim_side(page, side):
    box = page.locator('#game').bounding_box()
    x = box['x'] + box['width'] * (0.78 if side > 0 else 0.22)
    y = box['y'] + box['height'] * 0.52
    page.mouse.move(x, y)
    page.mouse.click(x, y)
    page.wait_for_timeout(250)

def fire_visible(page):
    return page.evaluate("""() => {
      const fire = document.querySelector('#combatFire');
      if (!fire || fire.hidden) return null;
      const style = getComputedStyle(fire);
      const box = fire.getBoundingClientRect();
      return {
        display: style.display, visibility: style.visibility, z: style.zIndex,
        w: box.width, h: box.height, x: box.x, y: box.y,
        clipped: box.bottom > window.innerHeight + 1 || box.right > window.innerWidth + 1 || box.top < 0 || box.left < 0
      };
    }""")

def main():
    build_bundle()
    proc, info = start_server()
    origin, token = info['origin'], info['token']
    chrome = os.getenv('CHROMIUM_PATH') or os.getenv('CHROMIUM_BIN') or '/usr/bin/google-chrome'
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=chrome, args=['--no-sandbox'])
            context, page = open_owner(browser, origin, token, 1280, 860, False)
            page.keyboard.press('ArrowUp')
            page.wait_for_timeout(400)
            page.keyboard.press('ArrowLeft')
            page.wait_for_timeout(400)
            page.screenshot(path=str(ART / 'r146-desktop-street-traffic.png'))
            page.screenshot(path=str(ART / 'r146-parking-bay-traffic.png'), clip={'x': 0, 'y': 280, 'width': 520, 'height': 280})
            cars = page.evaluate("() => JSON.parse(document.querySelector('#game').dataset.npcCars || '[]')")
            nearby = page.evaluate("() => JSON.parse(document.querySelector('#game').dataset.nearbyRoad || '[]')")
            overlaps = []
            bodies = [{'x': c['x'], 'y': c['y']} for c in cars] + [{'x': c['x'], 'y': c['y']} for c in nearby]
            for i, a in enumerate(bodies):
                for b in bodies[i+1:]:
                    if abs(a['x']-b['x']) < 78 and abs(a['y']-b['y']) < 34:
                        overlaps.append((a, b))
            Path(ART / 'r146-traffic-overlap.json').write_text(json.dumps({'cars': cars, 'nearby': nearby, 'overlaps': overlaps}, indent=2))
            page.screenshot(path=str(ART / 'r146-street-parking-closeup.png'), clip=player_clip(page, 220))

            equip(page, origin, 'ak47')
            wait_until(page, "document.querySelector('.world')?.classList.contains('combat-armed')")
            page.keyboard.press('Equal')
            page.keyboard.press('Equal')
            page.keyboard.press('Equal')
            page.wait_for_timeout(200)
            fire = fire_visible(page)
            assert fire and fire['display'] != 'none' and fire['w'] >= 90, fire
            assert not fire['clipped'], fire
            aim_side(page, 1)
            page.screenshot(path=str(ART / 'r146-ak47-aim-right.png'), clip=player_clip(page, 150))
            aim_side(page, -1)
            page.screenshot(path=str(ART / 'r146-ak47-aim-left.png'), clip=player_clip(page, 150))
            page.locator('#combatFire').screenshot(path=str(ART / 'r146-desktop-combatFire.png'))
            page.screenshot(path=str(ART / 'r146-desktop-armed-hud.png'))

            equip(page, origin, 'deagle')
            aim_side(page, 1)
            page.keyboard.press('Equal')
            page.keyboard.press('Equal')
            page.keyboard.press('Equal')
            page.wait_for_timeout(200)
            page.screenshot(path=str(ART / 'r146-deagle-aim-right.png'), clip=player_clip(page, 150))
            context.close()

            mobile, mpage = open_owner(browser, origin, token, 390, 844, True)
            equip(mpage, origin, 'ak47')
            wait_until(mpage, "document.querySelector('.world')?.classList.contains('combat-armed')")
            fire = fire_visible(mpage)
            assert fire and fire['display'] != 'none' and fire['w'] >= 88, fire
            assert not fire['clipped'], fire
            mpage.screenshot(path=str(ART / 'r146-mobile-portrait-combatFire.png'))
            mpage.locator('#combatFire').screenshot(path=str(ART / 'r146-mobile-combatFire-closeup.png'))
            box = mpage.locator('#combatFire').bounding_box()
            mpage.mouse.move(box['x'] + box['width']/2, box['y'] + box['height']/2)
            mpage.mouse.down()
            mpage.mouse.move(box['x'] + box['width']/2 + 28, box['y'] + box['height']/2 - 10)
            mpage.wait_for_timeout(200)
            mpage.screenshot(path=str(ART / 'r146-mobile-combatFire-drag-aim.png'))
            mpage.mouse.up()
            mobile.close()

            land, lpage = open_owner(browser, origin, token, 844, 390, True)
            equip(lpage, origin, 'm4a4')
            fire = fire_visible(lpage)
            assert fire and fire['display'] != 'none' and not fire['clipped'], fire
            lpage.screenshot(path=str(ART / 'r146-mobile-landscape-combatFire.png'))
            aim_side(lpage, -1)
            lpage.keyboard.press('Equal')
            lpage.keyboard.press('Equal')
            lpage.wait_for_timeout(200)
            lpage.screenshot(path=str(ART / 'r146-m4a4-aim-left.png'), clip=player_clip(lpage, 140))
            land.close()
            browser.close()
            print(json.dumps({'ok': True, 'overlaps': overlaps, 'desktopFire': fire}, ensure_ascii=False))
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()

if __name__ == '__main__':
    main()
