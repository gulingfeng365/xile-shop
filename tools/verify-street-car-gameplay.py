#!/usr/bin/env python3
"""Playwright audit for varied street cars, carjack HUD, and stolen-car driving."""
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
    raise TimeoutError(f'timed out waiting for {expression!r}: {last} snap={snap(page) if page else None}')

def wait_map(page):
    wait_until(
        page,
        "document.body?.hasAttribute('data-world63-owner-play') && document.querySelector('#game')?.dataset.x",
        timeout=45000,
    )

def close_dialogs(page):
    page.evaluate("() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); }")

def open_owner(browser, origin, token, width, height, mobile=False):
    context = browser.new_context(
        viewport={'width': width, 'height': height},
        device_scale_factor=1,
        is_mobile=mobile,
        has_touch=mobile,
    )
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    client = context.new_cdp_session(page)
    client.send('Network.setCookie', {
        'name': '__Host-xile_session', 'value': token, 'url': origin + '/',
        'secure': True, 'httpOnly': True, 'sameSite': 'Lax', 'path': '/',
    })
    page.goto(origin + '/open-world', wait_until='domcontentloaded')
    wait_map(page)
    close_dialogs(page)
    page.wait_for_timeout(800)
    return context, page, errors

def snap(page):
    return page.evaluate("""() => {
      const canvas = document.querySelector('#game');
      const board = document.querySelector('#streetBoard');
      const host = document.querySelector('#streetActions');
      return {
        x: +canvas.dataset.x, y: +canvas.dataset.y,
        car: canvas.dataset.car, hijacked: canvas.dataset.hijacked || '',
        shape: canvas.dataset.hijackedShape || canvas.dataset.model || '',
        color: canvas.dataset.hijackedColor || '',
        board: board && !board.hidden ? board.textContent : '',
        hostHidden: !host || host.hidden,
        npcCars: JSON.parse(canvas.dataset.npcCars || '[]'),
        nearby: JSON.parse(canvas.dataset.nearbyRoad || '[]'),
        jack: canvas.dataset.carjackTarget || '',
        status: document.querySelector('#status')?.textContent || document.querySelector('output')?.textContent || ''
      };
    }""")

def hold(page, key, ms):
    page.keyboard.down(key)
    page.wait_for_timeout(ms)
    page.keyboard.up(key)

def walk_to(page, tx, ty, steps=48, car_id=None):
    page.locator('#game').click()
    for _ in range(steps):
        pos = snap(page)
        if car_id:
            live = next((c for c in pos['npcCars'] if c.get('id')==car_id), None)
            if live:
                tx, ty = live['x'], live['y']
        dx, dy = tx - pos['x'], ty - pos['y']
        if (dx*dx + dy*dy) ** 0.5 <= 36:
            return pos
        if abs(dx) >= abs(dy) and abs(dx) > 6:
            hold(page, 'ArrowRight' if dx > 0 else 'ArrowLeft', 160)
        elif abs(dy) > 6:
            hold(page, 'ArrowDown' if dy > 0 else 'ArrowUp', 160)
        page.wait_for_timeout(80)
    return snap(page)

def nearest_npc(page, parked=None):
    state = snap(page)
    cars = state['npcCars']
    if parked is True:
        cars = [c for c in cars if c.get('parked')]
    elif parked is False:
        cars = [c for c in cars if not c.get('parked')]
    if not cars:
        return None
    return min(cars, key=lambda c: (c['x']-state['x'])**2 + (c['y']-state['y'])**2)

def fire_visible(page):
    return page.evaluate("""() => {
      const fire = document.querySelector('#combatFire');
      if (!fire || fire.hidden) return null;
      const style = getComputedStyle(fire);
      const box = fire.getBoundingClientRect();
      return {display: style.display, w: box.width, h: box.height, clipped: box.bottom > innerHeight+1 || box.right > innerWidth+1};
    }""")

def api(page, origin, payload):
    payload = {**payload, 'request': payload.get('request') or ('street-' + os.urandom(8).hex())}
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

def main():
    build_bundle()
    proc, info = start_server()
    origin, token = info['origin'], info['token']
    chrome = os.getenv('CHROMIUM_PATH') or os.getenv('CHROMIUM_BIN') or '/usr/bin/google-chrome'
    report = {'console': [], 'shots': []}
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=chrome, args=['--no-sandbox'])
            context, page, errors = open_owner(browser, origin, token, 1280, 860, False)
            page.keyboard.press('ArrowUp')
            page.wait_for_timeout(300)
            page.screenshot(path=str(ART / 'street-cars-varied-desktop.png'))
            report['shots'].append('street-cars-varied-desktop.png')
            state = snap(page)
            shapes = sorted({c.get('shape') for c in state['npcCars'] if c.get('shape')})
            colors = sorted({c.get('color') for c in state['npcCars'] if c.get('color')})
            report['desktopVariety'] = {'cars': state['npcCars'], 'shapes': shapes, 'colors': colors}

            issued = api(page, origin, {'type': 'armory', 'op': 'issue', 'model': 'ak47'})
            if issued['status'] != 200:
                api(page, origin, {'type': 'armory', 'op': 'equip', 'model': 'ak47'})
            page.reload(wait_until='domcontentloaded')
            wait_map(page)
            close_dialogs(page)
            wait_until(page, "document.querySelector('#game')?.dataset.heldWeapon==='ak47'", timeout=12000)
            wait_until(page, "!document.querySelector('#combatFire')?.hidden", timeout=12000)
            fire = fire_visible(page)
            page.screenshot(path=str(ART / 'street-held-ak47-desktop.png'))
            report['desktopFire'] = fire
            report['heldWeapon'] = page.evaluate("document.querySelector('#game')?.dataset.heldWeapon || ''")
            report['shots'].append('street-held-ak47-desktop.png')
            box = page.locator('#game').bounding_box()
            page.screenshot(path=str(ART / 'street-held-ak47-desktop-close.png'), clip={'x': box['x']+box['width']/2-80, 'y': box['y']+box['height']/2-90, 'width': 160, 'height': 180})
            report['shots'].append('street-held-ak47-desktop-close.png')

            parked = nearest_npc(page, True) or nearest_npc(page)
            assert parked, state
            walk_to(page, parked['x'], parked['y'] + 18, car_id=parked.get('id'), steps=72)
            page.wait_for_timeout(400)
            if snap(page)['board'] != '抢车':
                for candidate in sorted(snap(page)['npcCars'], key=lambda c: (c['x']-snap(page)['x'])**2 + (c['y']-snap(page)['y'])**2)[:4]:
                    walk_to(page, candidate['x'], candidate['y'] + 12, car_id=candidate.get('id'), steps=72)
                    page.wait_for_timeout(250)
                    if snap(page)['board'] == '抢车':
                        break
            wait_until(page, "document.querySelector('#streetBoard')?.textContent==='抢车' && !document.querySelector('#streetBoard').hidden", timeout=12000)
            after_walk = snap(page)
            page.screenshot(path=str(ART / 'street-carjack-prompt-parked.png'))
            report['parkedPrompt'] = after_walk['board']
            report['shots'].append('street-carjack-prompt-parked.png')

            if after_walk['board'] == '抢车':
                page.locator('#streetBoard').click()
            else:
                page.evaluate("document.querySelector('#everyday')?.click()")
                page.locator('#placeNote').wait_for(state='visible', timeout=10000)
                page.get_by_role('button', name='违法犯罪').click()
                page.get_by_role('button', name='抢车').click()
                confirm = page.get_by_role('button', name='确认抢车')
                if confirm.count():
                    confirm.click()
                close_dialogs(page)
            page.wait_for_timeout(500)
            jacked = snap(page)
            page.screenshot(path=str(ART / 'street-carjack-driving-desktop.png'))
            report['shots'].append('street-carjack-driving-desktop.png')
            report['parkedJack'] = jacked
            page.locator('#game').click()
            hold(page, 'ArrowUp', 1400)
            page.screenshot(path=str(ART / 'street-stolen-drive-desktop.png'))
            report['shots'].append('street-stolen-drive-desktop.png')
            wait_until(page, "document.querySelector('#game')?.dataset.car==='true'", timeout=8000)
            page.locator('#streetBoard').click()
            page.wait_for_timeout(400)
            exited = snap(page)
            page.screenshot(path=str(ART / 'street-stolen-exit-desktop.png'))
            report['shots'].append('street-stolen-exit-desktop.png')
            report['afterExit'] = {'car': exited['car'], 'board': exited['board'], 'npcCars': exited['npcCars']}

            driving = nearest_npc(page, False)
            if driving:
                walk_to(page, driving['x'], driving['y'] + 18, car_id=driving.get('id'))
                page.wait_for_timeout(300)
                if snap(page)['board'] != '抢车':
                    live = nearest_npc(page, False) or driving
                    walk_to(page, live['x'], live['y'], car_id=live.get('id'))
                drive_prompt = snap(page)
                page.screenshot(path=str(ART / 'street-carjack-prompt-driving.png'))
                report['drivingPrompt'] = drive_prompt['board']
                report['shots'].append('street-carjack-prompt-driving.png')

            page.wait_for_timeout(1200)
            fired = api(page, origin, {'type': 'armory', 'op': 'fire', 'model': 'ak47', 'dx': 10, 'dy': 42})
            report['desktopFireOp'] = {'status': fired['status'], 'error': fired['body'].get('error')}
            page.wait_for_timeout(6500)
            page.screenshot(path=str(ART / 'street-police-standoff-desktop.png'))
            report['shots'].append('street-police-standoff-desktop.png')
            report['desktopSurrenderVisible'] = page.evaluate("!document.querySelector('#surrender')?.hidden")
            if report['desktopSurrenderVisible']:
                page.locator('#surrender').click()
                page.wait_for_timeout(800)
                report['desktopSurrender'] = page.evaluate("document.querySelector('#status')?.textContent || document.querySelector('#orderStatus')?.textContent || ''")
                page.screenshot(path=str(ART / 'street-surrender-desktop.png'))
                report['shots'].append('street-surrender-desktop.png')

            report['console'].extend(errors)
            context.close()

            proc_m, info_m = start_server()
            origin_m, token_m = info_m['origin'], info_m['token']
            mobile, mpage, merrors = open_owner(browser, origin_m, token_m, 390, 844, True)
            mpage.screenshot(path=str(ART / 'street-cars-varied-mobile.png'))
            report['shots'].append('street-cars-varied-mobile.png')
            issued_m = api(mpage, origin_m, {'type': 'armory', 'op': 'issue', 'model': 'ak47'})
            if issued_m['status'] != 200:
                api(mpage, origin_m, {'type': 'armory', 'op': 'equip', 'model': 'ak47'})
            mpage.reload(wait_until='domcontentloaded')
            wait_map(mpage)
            close_dialogs(mpage)
            wait_until(mpage, "document.querySelector('#game')?.dataset.heldWeapon==='ak47'", timeout=12000)
            mpage.screenshot(path=str(ART / 'street-held-ak47-mobile.png'))
            report['mobileHeld'] = mpage.evaluate("document.querySelector('#game')?.dataset.heldWeapon || ''")
            report['shots'].append('street-held-ak47-mobile.png')
            mbox = mpage.locator('#game').bounding_box()
            mpage.screenshot(path=str(ART / 'street-held-ak47-mobile-close.png'), clip={'x': mbox['x']+mbox['width']/2-70, 'y': mbox['y']+mbox['height']/2-80, 'width': 140, 'height': 160})
            report['shots'].append('street-held-ak47-mobile-close.png')
            mparked = nearest_npc(mpage, True) or nearest_npc(mpage)
            if mparked:
                walk_to(mpage, mparked['x'], mparked['y'] + 18, car_id=mparked.get('id'), steps=80)
                mpage.wait_for_timeout(400)
                if snap(mpage)['board'] != '抢车':
                    for candidate in sorted(snap(mpage)['npcCars'], key=lambda c: (c['x']-snap(mpage)['x'])**2 + (c['y']-snap(mpage)['y'])**2)[:5]:
                        walk_to(mpage, candidate['x'], candidate['y'] + 10, car_id=candidate.get('id'), steps=80)
                        mpage.wait_for_timeout(250)
                        if snap(mpage)['board'] == '抢车':
                            break
                mpage.screenshot(path=str(ART / 'street-carjack-prompt-mobile.png'))
                report['mobilePrompt'] = snap(mpage)['board']
                report['shots'].append('street-carjack-prompt-mobile.png')
                if snap(mpage)['board'] == '抢车':
                    mpage.locator('#streetBoard').click()
                    mpage.wait_for_timeout(500)
                    mpage.screenshot(path=str(ART / 'street-carjack-driving-mobile.png'))
                    report['mobileJack'] = {'car': snap(mpage)['car'], 'shape': snap(mpage)['shape']}
                    report['shots'].append('street-carjack-driving-mobile.png')
                    mpage.locator('#game').click()
                    hold(mpage, 'ArrowUp', 700)
                    mpage.locator('#streetBoard').click()
                    mpage.wait_for_timeout(400)
            mpage.wait_for_timeout(1200)
            fired_m = api(mpage, origin_m, {'type': 'armory', 'op': 'fire', 'model': 'ak47', 'dx': 8, 'dy': 40})
            report['mobileFire'] = {'status': fired_m['status'], 'error': fired_m['body'].get('error')}
            mpage.wait_for_timeout(6500)
            surrender = mpage.locator('#surrender')
            try:
                wait_until(mpage, "!document.querySelector('#surrender')?.hidden", timeout=12000)
            except TimeoutError:
                report['mobileSurrenderHidden'] = {'board': snap(mpage)['board'], 'status': snap(mpage)['status']}
            mpage.screenshot(path=str(ART / 'street-police-standoff-mobile.png'))
            report['shots'].append('street-police-standoff-mobile.png')
            if surrender.count() and not surrender.is_hidden():
                surrender.click()
                mpage.wait_for_timeout(800)
                report['mobileSurrender'] = mpage.evaluate("document.querySelector('#status')?.textContent || document.querySelector('#orderStatus')?.textContent || ''")
                report['mobileSurrenderCase'] = mpage.evaluate("document.querySelector('#orderStatus')?.textContent || ''")
                mpage.screenshot(path=str(ART / 'street-surrender-mobile.png'))
                report['shots'].append('street-surrender-mobile.png')
            report['console'].extend(merrors)
            mobile.close()
            proc_m.terminate()
            try:
                proc_m.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc_m.kill()
            browser.close()
            Path(ART / 'street-car-audit.json').write_text(json.dumps(report, ensure_ascii=False, indent=2))
            print(json.dumps({
                'ok': True,
                'shapes': shapes,
                'colors': colors,
                'parkedPrompt': report.get('parkedPrompt'),
                'parkedJackCar': report.get('parkedJack', {}).get('car'),
                'drivingPrompt': report.get('drivingPrompt'),
                'mobilePrompt': report.get('mobilePrompt'),
                'heldWeapon': report.get('heldWeapon'),
                'mobileHeld': report.get('mobileHeld'),
                'mobileSurrender': report.get('mobileSurrender'),
                'console': report['console'][:12],
            }, ensure_ascii=False))
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()
        if 'proc_m' in locals():
            proc_m.terminate()
            try:
                proc_m.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc_m.kill()

if __name__ == '__main__':
    main()
