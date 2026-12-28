#!/usr/bin/env python3
"""Headless Playwright verification for vehicle boarding, NPC rides, and R145 UX."""
import json, os, subprocess, sys, time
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
for (const migration of ['nutrition', 'practice-rounds']) {
  env.db.exec((await import('node:fs')).readFileSync('./database/migrations/' + migration + '.sql', 'utf8'));
}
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
        "document.body?.hasAttribute('data-world63-owner-play') && !document.body.hasAttribute('data-world63-map-loading') && document.querySelector('#game')?.dataset.x",
        timeout=45000,
    )

def close_dialogs(page):
    page.evaluate("""() => {
      for (const d of document.querySelectorAll('dialog[open]')) d.close();
    }""")
    page.wait_for_timeout(150)

def snap(page):
    return page.evaluate("""() => ({
      x:+document.querySelector('#game').dataset.x,
      y:+document.querySelector('#game').dataset.y,
      car: document.querySelector('#game').dataset.car,
      hijacked: document.querySelector('#game').dataset.hijacked,
      passenger: document.querySelector('#game').dataset.passenger || '',
      npcCarBoard: document.querySelector('#game').dataset.npcCarBoard,
      npcCarAlight: document.querySelector('#game').dataset.npcCarAlight,
      npcCarDrive: document.querySelector('#game').dataset.npcCarDrive,
      npcTransitWait: document.querySelector('#game').dataset.npcTransitWait,
      npcTransitBoard: document.querySelector('#game').dataset.npcTransitBoard,
      npcTransitAlight: document.querySelector('#game').dataset.npcTransitAlight,
      status: document.querySelector('#status')?.textContent || '',
      boardHidden: document.querySelector('#streetBoard')?.hidden,
    })""")

def hold(page, key, ms=220):
    page.evaluate("document.querySelector('#game')?.focus()")
    page.keyboard.down(key)
    page.wait_for_timeout(ms)
    page.keyboard.up(key)

def walk_toward_road(page):
    for _ in range(18):
        hold(page, 'ArrowDown', 180)
        hold(page, 'ArrowRight', 120)
    return snap(page)

def try_carjack(page):
    page.evaluate("document.querySelector('#everyday')?.click()")
    page.locator('#placeNote').wait_for(state='visible', timeout=10000)
    page.get_by_role('button', name='违法犯罪').click()
    jack = page.get_by_role('button', name='抢车')
    jack.wait_for(timeout=8000)
    jack.click()
    confirm = page.get_by_role('button', name='确认抢车')
    if confirm.count():
        confirm.click()
    page.wait_for_timeout(400)
    page.evaluate("document.querySelector('#placeNote')?.close?.(); document.querySelector('dialog[open]')?.close?.()")
    return snap(page)

def run_viewport(browser, origin, token, width, height, tag):
    context = browser.new_context(
        viewport={'width': width, 'height': height},
        device_scale_factor=1,
        is_mobile=width <= 844 and height <= 844,
        has_touch=width <= 844,
    )
    page = context.new_page()
    client = context.new_cdp_session(page)
    client.send('Network.setCookie', {
        'name': '__Host-xile_session', 'value': token, 'url': origin + '/',
        'secure': True, 'httpOnly': True, 'sameSite': 'Lax', 'path': '/',
    })
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.goto(origin + '/open-world', wait_until='domcontentloaded')
    wait_map(page)
    page.wait_for_timeout(800)
    page.screenshot(path=str(ART / f'r145-{tag}-map.png'), full_page=False)

    nutrition = page.request.get(origin + '/api/nutrition')
    assert nutrition.status == 200, nutrition.status
    payload = nutrition.json()
    assert 'status' in payload and 'rules' in payload, payload

    # Landscape / portrait layout checks
    map_box = page.locator('.world').bounding_box()
    assert map_box, 'map missing'
    if tag == 'portrait':
        page.evaluate("document.querySelector('#viewToolsToggle')?.click()")
        page.wait_for_timeout(200)
        fade = page.locator('#facadeFade')
        if fade.count() and fade.is_visible():
            box = fade.bounding_box()
            text = fade.inner_text()
            assert box and box['height'] <= 52, (box, text)
            page.screenshot(path=str(ART / f'r145-{tag}-facade.png'))
        page.evaluate("document.querySelector('#viewToolsToggle')?.click()")

    if tag == 'landscape':
        assert map_box['height'] >= 260, map_box
        close_dialogs(page)
        page.evaluate("document.querySelector('#trip')?.click()")
        page.locator('#travel').wait_for(state='visible', timeout=8000)
        search = page.locator('#destinationSearch input')
        search.wait_for(state='visible', timeout=8000)
        box = search.bounding_box()
        assert box and box['y'] + box['height'] <= height + 2, box
        page.screenshot(path=str(ART / f'r145-{tag}-finder.png'))
        page.evaluate("document.querySelector('#travel')?.close()")
        pin = page.locator('.pin').bounding_box()
        tools = page.locator('#viewToolsToggle').bounding_box()
        if pin and tools:
            overlap = not (pin['x'] + pin['width'] <= tools['x'] or tools['x'] + tools['width'] <= pin['x']
                           or pin['y'] + pin['height'] <= tools['y'] or tools['y'] + tools['height'] <= pin['y'])
            assert not overlap, (pin, tools)

    # Keys panel on compact/touch viewports
    keys_toggle = page.locator('#mapKeysToggle')
    if keys_toggle.count() and keys_toggle.is_visible():
        keys_toggle.click()
        keys = page.locator('#keys').inner_text()
        if tag != 'desktop':
            assert '摇杆' in keys or '点地图' in keys, keys
        page.screenshot(path=str(ART / f'r145-{tag}-keys.png'))
        keys_toggle.click()

    # 公共工程 close button
    page.evaluate("document.querySelector('#publicWorks')?.click()")
    page.locator('#worksDialog').wait_for(state='visible', timeout=8000)
    close_btn = page.locator('#worksDialog button[aria-label="关闭"]')
    close_btn.wait_for(state='visible', timeout=5000)
    box = close_btn.bounding_box()
    assert box and box['y'] >= 0 and box['y'] + box['height'] <= height, box
    assert close_btn.is_visible()
    page.screenshot(path=str(ART / f'r145-{tag}-works.png'))
    close_btn.click()
    page.locator('#worksDialog').wait_for(state='hidden', timeout=5000)

    # Currency labels: open finder nearby list should not show 券 as money
    close_dialogs(page)
    page.evaluate("document.querySelector('#trip')?.click()")
    page.locator('#travel').wait_for(state='visible', timeout=8000)
    finder_text = page.locator('#travel').inner_text()
    assert '买花 · 5 券' not in finder_text
    try:
        page.locator('#destinationShortcuts button').first.wait_for(timeout=15000)
    except Exception:
        page.wait_for_timeout(1200)
    names = page.locator('#destinationShortcuts button').all_inner_texts()
    bases = [n.split('\n')[0].strip() for n in names if n.strip()]
    assert len(bases) == len(set(bases)), bases
    page.screenshot(path=str(ART / f'r145-{tag}-currency-finder.png'))
    page.evaluate("document.querySelector('#travel')?.close()")

    # NPC boarding / alighting over a street cycle
    seen = {'board': False, 'alight': False, 'drive': False, 'wait': False, 'tboard': False, 'talight': False}
    deadline = time.time() + 32
    while time.time() < deadline:
        s = snap(page)
        if s.get('npcCarBoard') not in (None, '0'):
            seen['board'] = True
            page.screenshot(path=str(ART / f'r145-{tag}-npc-car-board.png'))
        if s.get('npcCarAlight') not in (None, '0'):
            seen['alight'] = True
            page.screenshot(path=str(ART / f'r145-{tag}-npc-car-alight.png'))
        if s.get('npcCarDrive') not in (None, '0'):
            seen['drive'] = True
        if s.get('npcTransitWait') not in (None, '0'):
            seen['wait'] = True
        if s.get('npcTransitBoard') not in (None, '0'):
            seen['tboard'] = True
            page.screenshot(path=str(ART / f'r145-{tag}-npc-transit-board.png'))
        if s.get('npcTransitAlight') not in (None, '0'):
            seen['talight'] = True
            page.screenshot(path=str(ART / f'r145-{tag}-npc-transit-alight.png'))
        if all(seen.values()):
            break
        page.wait_for_timeout(400)
    page.screenshot(path=str(ART / f'r145-{tag}-npc-mobility.png'))
    assert seen['board'] or seen['drive'] or seen['alight'], (tag, seen, snap(page))
    assert seen['wait'] or seen['tboard'] or seen['talight'], (tag, seen, snap(page))

    # Private / combat car boarding before any wanted pursuit
    issued = page.request.post(
        origin + '/api/world/world63/society',
        headers={'X-Xile-Map-Mode': 'national-63', 'Content-Type': 'application/json', 'Origin': origin},
        data=json.dumps({'type': 'armory', 'op': 'issue', 'model': 'pl-01', 'request': 'r145-' + os.urandom(4).hex()}),
    )
    private_boarded = False
    if issued.status == 200:
        page.reload(wait_until='domcontentloaded')
        wait_map(page)
        close_dialogs(page)
        page.evaluate("document.querySelector('#game')?.focus()")
        try:
            wait_until(page, "document.querySelector('#game')?.dataset.combatBay?.includes('pl-01')", timeout=15000)
            bay = json.loads(page.evaluate("document.querySelector('#game').dataset.combatBay"))
            tank = next(item for item in bay if item['id'] == 'pl-01')
            close_dialogs(page)
            page.evaluate("document.querySelector('#game')?.focus(); document.querySelector('#resumeWalk')?.click()")
            recovered = {'at': 0}
            def walk_to(tx, ty, steps=90):
                for _ in range(steps):
                    status = snap(page).get('status') or ''
                    if ('倒地' in status or '重伤' in status or '轻伤' in status) and time.time() - recovered['at'] > 11:
                        page.wait_for_timeout(10500)
                        recovered['at'] = time.time()
                    pos = snap(page)
                    dx, dy = tx - pos['x'], ty - pos['y']
                    if abs(dx) < 12 and abs(dy) < 12:
                        return pos
                    before = (pos['x'], pos['y'])
                    if abs(dx) > 6:
                        hold(page, 'ArrowRight' if dx > 0 else 'ArrowLeft', 160)
                    if abs(dy) > 6:
                        hold(page, 'ArrowDown' if dy > 0 else 'ArrowUp', 160)
                    after = snap(page)
                    if (after['x'], after['y']) == before:
                        hold(page, 'ArrowRight', 180)
                return snap(page)
            bay = json.loads(page.evaluate("document.querySelector('#game').dataset.combatBay"))
            tank = next(item for item in bay if item['id'] == 'pl-01')
            door_x = tank.get('doorX') if tank.get('doorX') is not None else tank['x']
            door_y = tank.get('doorY') if tank.get('doorY') is not None else tank['y'] + 32
            walk_to(tank['x'] + 280, tank['y'] - 180)
            walk_to(tank['x'] + 280, door_y + 16)
            walk_to(door_x, door_y)
            close_dialogs(page)
            page.evaluate("document.querySelector('#streetBoard')?.click()")
            page.wait_for_timeout(400)
            private_boarded = snap(page).get('car') == 'true'
            if not private_boarded:
                page.evaluate("document.querySelector('#vehicle')?.click()")
                page.wait_for_timeout(300)
                close_dialogs(page)
                private_boarded = snap(page).get('car') == 'true'
            page.screenshot(path=str(ART / f'r145-{tag}-private-car.png'))
            if private_boarded:
                hold(page, 'ArrowRight', 400)
                page.screenshot(path=str(ART / f'r145-{tag}-private-drive.png'))
                page.evaluate("document.querySelector('#streetBoard')?.click()")
                page.wait_for_timeout(300)
        except Exception as exc:
            page.screenshot(path=str(ART / f'r145-{tag}-private-car-miss.png'))
            errors.append('private-car:' + str(exc))
    assert private_boarded, snap(page)

    # Public transit before hijack
    close_dialogs(page)
    page.evaluate("document.querySelector('#trip')?.click()")
    try:
        page.locator('#destinationShortcuts button').first.wait_for(timeout=15000)
    except Exception:
        page.wait_for_timeout(1500)
    stop = page.locator('#destinationShortcuts button[data-bus-side]').first
    boarded_bus = False
    if not stop.count():
        page.locator('#destinationSearch input').fill('银杏路站')
        page.wait_for_timeout(800)
        hit = page.get_by_role('button', name='银杏路站')
        if hit.count():
            hit.first.click()
            page.wait_for_timeout(600)
    confirm = page.get_by_role('button', name='确认并开始')
    if stop.count() or confirm.count() or page.locator('#autoTripApproval[open]').count():
        if confirm.count():
            confirm.click()
        page.wait_for_timeout(10000)
        page.screenshot(path=str(ART / f'r145-{tag}-bus-wait.png'))
        deadline = time.time() + 45
        while time.time() < deadline:
            page.evaluate("""() => {
              const board = document.querySelector('#streetBoard');
              if (board && !board.hidden) board.click();
              for (const b of document.querySelectorAll('#silverBusHud button')) {
                if ((b.textContent||'').includes('上车')) b.click();
              }
            }""")
            if snap(page).get('passenger') == '公交':
                boarded_bus = True
                break
            page.wait_for_timeout(700)
        page.screenshot(path=str(ART / f'r145-{tag}-bus-ride.png'))
        if boarded_bus:
            page.wait_for_timeout(2500)
            page.evaluate("document.querySelector('#streetBoard')?.click()")
            page.screenshot(path=str(ART / f'r145-{tag}-bus-alight.png'))
    else:
        page.evaluate("document.querySelector('#travel')?.close()")
        page.screenshot(path=str(ART / f'r145-{tag}-bus-wait.png'))

    # Human hijack: walk toward a real street car, then 抢车
    close_dialogs(page)
    if snap(page).get('car') == 'true':
        page.evaluate("document.querySelector('#streetBoard')?.click() || document.querySelector('#vehicle')?.click()")
        page.wait_for_timeout(400)
    jacked = False
    for _ in range(20):
        status = snap(page).get('status') or ''
        if '倒地' in status or '重伤' in status:
            page.wait_for_timeout(10500)
        cars = json.loads(page.evaluate("document.querySelector('#game').dataset.nearbyRoad || '[]'"))
        pos = snap(page)
        if cars:
            target = min(cars, key=lambda v: (v['x']-pos['x'])**2 + (v['y']-pos['y'])**2)
            for _step in range(20):
                pos = snap(page)
                dx, dy = target['x'] - pos['x'], target['y'] - pos['y']
                if abs(dx) < 36 and abs(dy) < 36:
                    break
                if abs(dx) > 8:
                    hold(page, 'ArrowRight' if dx > 0 else 'ArrowLeft', 160)
                if abs(dy) > 8:
                    hold(page, 'ArrowDown' if dy > 0 else 'ArrowUp', 160)
        else:
            walk_toward_road(page)
        state = try_carjack(page)
        if state.get('car') == 'true' or state.get('hijacked') == '1':
            jacked = True
            break
    page.screenshot(path=str(ART / f'r145-{tag}-hijack.png'))
    assert jacked, snap(page)
    if jacked:
        hold(page, 'ArrowRight', 500)
        page.screenshot(path=str(ART / f'r145-{tag}-hijack-drive.png'))
        page.evaluate("""() => {
          const board = document.querySelector('#streetBoard');
          if (board && !board.hidden) board.click();
          else document.querySelector('#vehicle')?.click();
        }""")
        page.wait_for_timeout(400)
        after = snap(page)
        assert after.get('car') != 'true', after
        page.screenshot(path=str(ART / f'r145-{tag}-hijack-alight.png'))


    leftover = [e for e in errors if 'favicon' not in e.lower()]
    context.close()
    return {
        'tag': tag, 'map': map_box, 'npc': seen, 'hijacked': jacked,
        'private': private_boarded, 'bus': boarded_bus,
        'nutrition': nutrition.status, 'errors': leftover,
    }

def main():
    build_bundle()
    proc, info = start_server()
    results = []
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True, args=['--no-sandbox', '--disable-dev-shm-usage'])
            for width, height, tag in ((390, 844, 'portrait'), (844, 390, 'landscape'), (1280, 720, 'desktop')):
                if results:
                    proc.terminate()
                    try:
                        proc.wait(timeout=5)
                    except subprocess.TimeoutExpired:
                        proc.kill()
                    proc, info = start_server()
                results.append(run_viewport(browser, info['origin'], info['token'], width, height, tag))
            browser.close()
        print(json.dumps(results, ensure_ascii=False, indent=2))
        (ART / 'r145-results.json').write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding='utf-8')
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()

if __name__ == '__main__':
    main()
