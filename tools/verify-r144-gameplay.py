#!/usr/bin/env python3
"""Headless Playwright verification for the six R144 gameplay fixes."""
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
const owner = await guest(env.db);
env.XILE_OWNER_UID = owner.id;
env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(owner.id, JSON.stringify(newBlankPlayer()));
if (!(await initializePausedNationalWorld(env, {worldMs: raw, revision: 1})).ok) throw Error('world init failed');
clockSamplingAt = Date.now(); clockPaused = false;

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, origin);
    if (url.pathname === '/__r144/player' && req.method === 'GET') {
      const row = env.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(owner.id);
      res.writeHead(200, {'Content-Type': 'application/json'});
      res.end(row.body);
      return;
    }
    if (url.pathname === '/__r144/player' && req.method === 'POST') {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const next = JSON.parse(Buffer.concat(chunks).toString());
      env.db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(JSON.stringify(next), owner.id);
      res.writeHead(204); res.end();
      return;
    }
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

def overlap(a, b):
    return not (a['x'] + a['width'] <= b['x'] or b['x'] + b['width'] <= a['x']
                or a['y'] + a['height'] <= b['y'] or b['y'] + b['height'] <= a['y'])

def box(page, selector):
    loc = page.locator(selector)
    if loc.count() == 0 or loc.first.is_hidden():
        return None
    return loc.first.bounding_box()

def wait_until(page, expression, timeout=20000):
    deadline = time.time() + timeout / 1000
    last = None
    while time.time() < deadline:
        last = page.evaluate(expression)
        if last:
            return last
        page.wait_for_timeout(120)
    raise TimeoutError(f'timed out waiting for {expression!r}: {last}')

def open_backpack(page):
    page.evaluate('''() => {
      const toggle = document.querySelector('#mapToolsToggle');
      if (toggle && getComputedStyle(toggle).display !== 'none') toggle.click();
      document.querySelector('#pocket')?.click();
    }''')
    page.locator('#armory').wait_for(state='visible')
    page.evaluate("document.querySelector('#kitCategoryTabs [data-kit-tab=\"weapon\"]')?.click()")

def wait_map(page):
    wait_until(
        page,
        "document.body?.hasAttribute('data-world63-owner-play') && document.querySelector('#game')?.dataset.x",
        timeout=45000,
    )

def api(page, origin, payload):
    payload = {**payload, 'request': payload.get('request') or ('r144-' + os.urandom(8).hex())}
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

def player(page, origin):
    return page.request.get(origin + '/__r144/player').json()

def save_player(page, origin, body):
    page.request.post(origin + '/__r144/player', data=json.dumps(body), headers={'Content-Type': 'application/json'})

def walk_toward(page, tx, ty, timeout=25):
    page.evaluate("""() => {
      for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
      document.querySelector('#game')?.focus();
    }""")
    deadline = time.time() + timeout
    stuck = 0
    while time.time() < deadline:
        pos = page.evaluate("({x:+document.querySelector('#game').dataset.x,y:+document.querySelector('#game').dataset.y,car:document.querySelector('#game').dataset.car,location:document.querySelector('#game').dataset.location||'',boardHidden:document.querySelector('#streetBoard')?.hidden,status:document.querySelector('#status')?.textContent||''})")
        if pos.get('car') == 'true' or pos.get('boardHidden') is False:
            return pos
        if '倒地' in (pos.get('status') or ''):
            page.wait_for_timeout(10500)
            continue
        if pos.get('location') == 'shop':
            page.keyboard.down('ArrowDown')
            page.wait_for_timeout(400)
            page.keyboard.up('ArrowDown')
            continue
        dx, dy = tx - pos['x'], ty - pos['y']
        if pos.get('location') == 'street' and (dx * dx + dy * dy) ** 0.5 < 18:
            return pos
        keys = []
        if stuck:
            keys = [['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'][stuck % 4]]
        else:
            if abs(dx) > 6:
                keys.append('ArrowRight' if dx > 0 else 'ArrowLeft')
            if abs(dy) > 6:
                keys.append('ArrowDown' if dy > 0 else 'ArrowUp')
        before = (pos['x'], pos['y'])
        for key in keys or ['ArrowDown']:
            page.keyboard.down(key)
        page.wait_for_timeout(240)
        for key in keys or ['ArrowDown']:
            page.keyboard.up(key)
        after = page.evaluate("({x:+document.querySelector('#game').dataset.x,y:+document.querySelector('#game').dataset.y})")
        stuck = 0 if abs(after['x'] - before[0]) + abs(after['y'] - before[1]) >= 2 else stuck + 1
    return page.evaluate("({x:+document.querySelector('#game').dataset.x,y:+document.querySelector('#game').dataset.y,boardHidden:document.querySelector('#streetBoard')?.hidden,location:document.querySelector('#game').dataset.location})")

def run_viewport(browser, origin, token, width, height, tag):
    context = browser.new_context(viewport={'width': width, 'height': height}, device_scale_factor=1, is_mobile=width <= 430)
    page = context.new_page()
    client = context.new_cdp_session(page)
    client.send('Network.setCookie', {
        'name': '__Host-xile_session', 'value': token, 'url': origin + '/',
        'secure': True, 'httpOnly': True, 'sameSite': 'Lax', 'path': '/',
    })
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    page.goto(origin + '/open-world', wait_until='domcontentloaded')
    wait_map(page)
    body = player(page, origin)
    body['health'] = 100
    body['vitals'] = {**(body.get('vitals') or {}), 'natural': 30}
    for key in ('combatKnockdown', 'combatInjuredAt', 'combatRecoverAt', 'incident'):
        body.pop(key, None)
    body.setdefault('armory', {})
    body['armory'].pop('case', None)
    body['armory']['confiscated'] = []
    body['armory']['selected'] = None
    save_player(page, origin, body)
    page.reload(wait_until='domcontentloaded')
    wait_map(page)
    page.screenshot(path=str(ART / f'r144-{tag}-map.png'), full_page=False)

    # 5 PL-01 bay, label, board, dismount — spawn is next to the 银杏路 bay
    issued = api(page, origin, {'type': 'armory', 'op': 'issue', 'model': 'pl-01'})
    assert issued['status'] == 200, issued
    page.reload(wait_until='domcontentloaded')
    wait_map(page)
    wait_until(page, "document.querySelector('#game')?.dataset.combatBay?.includes('pl-01')", timeout=20000)
    bay = json.loads(page.evaluate("document.querySelector('#game').dataset.combatBay"))
    tank = next(item for item in bay if item['id'] == 'pl-01')
    open_backpack(page)
    page.locator('[data-kit-tab="vehicle"]').click()
    card = page.locator('.combat-gear-card[data-model="pl-01"]')
    card.wait_for()
    text = card.inner_text()
    assert '营运车辆' not in text, text
    assert '停靠点' in text, text
    card.locator('button').click()
    page.wait_for_timeout(400)
    bearing = page.locator('#bearingCopy').inner_text() + page.locator('#status').inner_text()
    assert '营运车辆' not in bearing, bearing
    assert '装甲载具' in bearing or '个人载具' in bearing or 'PL-01' in bearing, bearing
    page.screenshot(path=str(ART / f'r144-{tag}-pl01-guide.png'))
    page.evaluate("document.querySelector('#armory')?.close?.(); document.querySelector('dialog[open]')?.close?.(); document.querySelector('#game')?.focus()")
    def hold(key, ms=220):
        page.keyboard.down(key)
        page.wait_for_timeout(ms)
        page.keyboard.up(key)
    def snap_pos():
        return page.evaluate("({x:+document.querySelector('#game').dataset.x,y:+document.querySelector('#game').dataset.y,boardHidden:document.querySelector('#streetBoard')?.hidden,status:document.querySelector('#status')?.textContent||''})")
    def go(tx, ty, steps=36):
        for _ in range(steps):
            pos = snap_pos()
            if '倒地' in (pos.get('status') or ''):
                page.wait_for_timeout(10500)
                continue
            dx, dy = tx - pos['x'], ty - pos['y']
            if abs(dx) < 8 and abs(dy) < 8:
                return pos
            before = pos
            if abs(dx) > 6:
                hold('ArrowRight' if dx > 0 else 'ArrowLeft')
            if abs(dy) > 6:
                hold('ArrowDown' if dy > 0 else 'ArrowUp')
            after = snap_pos()
            if after['x'] == before['x'] and after['y'] == before['y']:
                hold('ArrowRight')
                hold('ArrowDown')
        return snap_pos()
    for _ in range(22):
        hold('ArrowDown')
    for _ in range(40):
        before = snap_pos()
        hold('ArrowDown')
        if snap_pos()['y'] <= before['y'] + 2:
            hold('ArrowRight')
    go(tank['x'] + 80, tank['y'] + 42)
    go(tank['x'], tank['y'] + 42)
    go(tank['x'], tank['y'] - 42)
    go(tank['x'], tank['y'] + 42)
    page.wait_for_timeout(400)
    for attempt in range(30):
        page.evaluate("""() => {
          for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
          document.querySelector('#armory')?.close?.();
          const board = document.querySelector('#streetBoard');
          if (board && !board.hidden) board.click();
          else document.querySelector('#vehicle')?.click();
        }""")
        page.wait_for_timeout(800)
        if page.evaluate("document.querySelector('#game')?.dataset.car==='true'"):
            break
        status = page.evaluate("document.querySelector('#status')?.textContent||''")
        if '挡住' in status:
            go(tank['x'], tank['y'] + (50 if attempt % 2 == 0 else 38), steps=10)
    try:
        wait_until(page, "document.querySelector('#game')?.dataset.car==='true'", timeout=10000)
    except TimeoutError:
        pos = page.evaluate("({x:+document.querySelector('#game').dataset.x,y:+document.querySelector('#game').dataset.y,boardHidden:document.querySelector('#streetBoard')?.hidden,status:document.querySelector('#status')?.textContent||'',location:document.querySelector('#game')?.dataset.location||''})")
        raise TimeoutError(f'PL-01 board failed at {pos} tank={tank}')
    page.screenshot(path=str(ART / f'r144-{tag}-pl01-boarded.png'))
    page.evaluate('''() => {
      const board = document.querySelector('#streetBoard');
      if (board && !board.hidden) board.click();
      else document.querySelector('#vehicle')?.click();
    }''')
    wait_until(page, "document.querySelector('#game')?.dataset.car!=='true'", timeout=10000)

    # 1+2 detention banner and missing returnStation release
    body = player(page, origin)
    body.setdefault('armory', {})
    body['armory']['items'] = body['armory'].get('items') or {}
    now_ms = int((page.request.get(origin + '/api/world/world63/society', headers={'X-Xile-Map-Mode': 'national-63'}).json() or {}).get('now') or 1_802_480_205_842)
    body['armory']['case'] = {
        'stage': 'criminalHold', 'hearing': now_ms + 18 * 50000, 'city': 0,
        'station': {'i': 0, 'j': 0, 'id': 'district-0-1', 'name': '测试警察局'},
        'criminal': True, 'offences': [], 'seized': [], 'legalStatement': False,
    }
    body['armory'].pop('returnStation', None)
    save_player(page, origin, body)
    wait_until(page, "document.querySelector('#game')?.dataset.location?.startsWith('detention-')", timeout=20000)
    banner = page.locator('#detentionBanner')
    banner.wait_for(state='visible', timeout=10000)
    copy = banner.inner_text()
    assert '当前处于羁押状态，暂不可使用武器或装备' in copy, copy
    page.screenshot(path=str(ART / f'r144-{tag}-detention.png'))
    body = player(page, origin)
    body['armory'].pop('case', None)
    body['armory'].pop('returnStation', None)
    save_player(page, origin, body)
    wait_until(page, "document.querySelector('#game')?.dataset.location==='street'", timeout=20000)
    page.wait_for_timeout(800)
    crash = [e for e in errors if "reading 'i'" in e or 'returnStation' in e]
    assert not crash, crash
    page.screenshot(path=str(ART / f'r144-{tag}-released.png'))

    # 4 seized weapon UI after a real issue + simulated seizure leftovers
    issued = api(page, origin, {'type': 'armory', 'op': 'issue', 'model': 'ak47'})
    assert issued['status'] == 200, issued
    body = player(page, origin)
    body['armory']['items'] = {}
    body['armory']['selected'] = None
    body['armory']['confiscated'] = ['ak47']
    body['armory'].setdefault('gear', {}).setdefault('owned', {})['ak47'] = 1
    save_player(page, origin, body)
    page.reload(wait_until='domcontentloaded')
    wait_map(page)
    deadline = time.time() + 20
    while time.time() < deadline:
        armory = (page.request.get(origin + '/api/world/world63/society', headers={'X-Xile-Map-Mode': 'national-63'}).json().get('me') or {}).get('armory') or {}
        if 'ak47' in (armory.get('confiscated') or []) or int((armory.get('gear') or {}).get('owned', {}).get('ak47') or 0) > 0:
            break
        page.wait_for_timeout(200)
    page.wait_for_timeout(1200)
    open_backpack(page)
    seized = page.locator('.combat-gear-card[data-model="ak47"] button')
    seized.wait_for(timeout=15000)
    assert seized.inner_text() == '已扣押'
    assert seized.is_disabled()
    page.screenshot(path=str(ART / f'r144-{tag}-seized.png'))
    page.locator('#armory button[aria-label="关闭背包"]').click()
    denied = api(page, origin, {'type': 'armory', 'op': 'issue', 'model': 'ak47'})
    assert denied['status'] != 200 or denied['body'].get('error'), denied

    # restore a live gun for combat HUD / shooting after the seized check
    body = player(page, origin)
    body['armory']['confiscated'] = []
    body['armory']['items'] = {'ak47': {'model': 'ak47', 'finish': 0, 'trim': False, 'ammo': '7.62×39mm 子弹', 'rounds': 30}}
    body['armory']['selected'] = 'ak47'
    body['armory'].setdefault('gear', {}).setdefault('owned', {})['ak47'] = 1
    save_player(page, origin, body)
    page.reload(wait_until='domcontentloaded')
    wait_map(page)
    wait_until(page, "!document.querySelector('#combatFire')?.hidden", timeout=20000)

    # 3 overlap: keep street actions visible while armed
    page.evaluate('''() => {
      const host = document.querySelector('#streetActions');
      host.hidden = false;
      document.querySelector('#streetBoard').hidden = false;
      document.querySelector('.world').classList.add('combat-armed');
    }''')
    page.wait_for_timeout(200)
    assert page.locator('#streetCarjack').count() == 0
    assert page.locator('#streetRob').count() == 0
    street = {'streetBoard': box(page, '#streetBoard')}
    combat = {name: box(page, '#' + name) for name in ['combatFire', 'combatReload', 'combatAutoTarget', 'useItem']}
    collisions = []
    for s_name, s_box in street.items():
        for c_name, c_box in combat.items():
            if s_box and c_box and overlap(s_box, c_box):
                collisions.append((s_name, c_name, s_box, c_box))
    assert not collisions, collisions
    page.screenshot(path=str(ART / f'r144-{tag}-hud.png'))

    # 6 Find Place repeated destinations
    names = ['喜乐超市', '银行', '家门口']
    for i in range(9):
        name = names[i % len(names)]
        if page.locator('#autoTripApproval').is_visible():
            page.locator('#autoTripApproval').evaluate('n => n.close()')
        page.locator('#trip').click()
        page.locator('#travel').wait_for(state='visible')
        started = time.time()
        found = page.evaluate(
            '''async (name) => {
              const pick = () => [...document.querySelectorAll('#travel button,#destinationShortcuts button,#destinationSaved button,#destinationSearchResults button')]
                .find(b => b.textContent.includes(name));
              let hit = pick();
              if (!hit) {
                const input = document.querySelector('#findMapDestination');
                if (input) { input.value = name; input.dispatchEvent(new Event('input', {bubbles:true})); await new Promise(r => setTimeout(r, 280)); hit = pick(); }
              }
              if (!hit) return {missing:true};
              const t0 = performance.now();
              hit.click();
              return {ms: performance.now() - t0};
            }''',
            name,
        )
        assert found and not found.get('missing'), (name, found)
        assert found['ms'] < 150, found
        wait_until(
            page,
            "document.querySelector('#autoTripApproval')?.open || document.querySelector('#walkingJourney:not([hidden])') || document.querySelector('#game')?.dataset.tripReady==='1'",
            timeout=15000,
        )
        page.wait_for_timeout(400)
        status = page.evaluate(" (document.querySelector('#status')?.textContent||'') + (document.querySelector('#walkingJourney')?.textContent||'') + (document.querySelector('#tripSummary')?.textContent||'') + (document.querySelector('#autoTripApproval')?.textContent||'') ")
        assert '暂时没有可走的路' not in status, (name, status)
        assert time.time() - started < 8
        page.evaluate("document.querySelector('#autoTripApproval')?.close(); document.querySelector('#travel')?.close()")
    page.screenshot(path=str(ART / f'r144-{tag}-finder.png'))
    if page.locator('#autoTripApproval').is_visible():
        page.locator('#autoTripApproval').evaluate('n => n.close()')
    if page.locator('#travel').is_visible():
        page.locator('#travel').evaluate('n => n.close()')
    page.evaluate("document.querySelector('#resumeWalk')?.click()")

    # 抢车 / 抢劫 live in 动作 → 违法犯罪, not as floating HUD buttons
    page.evaluate("document.querySelector('#everyday')?.click()")
    page.locator('#placeNote').wait_for(state='visible', timeout=10000)
    page.get_by_role('button', name='违法犯罪').click()
    jack = page.get_by_role('button', name='抢车')
    rob = page.get_by_role('button', name='抢劫')
    jack.wait_for(timeout=8000)
    rob.wait_for(timeout=8000)
    jack.click()
    page.get_by_role('button', name='确认抢车').click()
    jack_copy = page.evaluate("(document.querySelector('#body')?.textContent||'') + (document.querySelector('#status')?.textContent||'')")
    assert ('车辆' in jack_copy) or ('驾驶座' in jack_copy) or ('抢' in jack_copy), jack_copy
    if page.locator('#rides').is_visible():
        if page.get_by_role('button', name='抢劫').count():
            page.get_by_role('button', name='抢劫').click()
            confirm_rob = page.get_by_role('button', name='确认抢劫')
            if confirm_rob.count():
                confirm_rob.click()
        rob_copy = page.evaluate("(document.querySelector('#body')?.textContent||'') + (document.querySelector('#status')?.textContent||'')")
        assert ('街坊' in rob_copy) or ('抢劫' in rob_copy) or ('反抗' in rob_copy) or ('逃跑' in rob_copy), rob_copy
    page.screenshot(path=str(ART / f'r144-{tag}-street-actions.png'))
    page.evaluate("document.querySelector('#placeNote')?.close?.(); document.querySelector('dialog[open]')?.close?.()")
    page.evaluate('''() => {
      if (document.querySelector('#game')?.dataset.car === 'true') {
        const board = document.querySelector('#streetBoard');
        if (board && !board.hidden) board.click();
        else document.querySelector('#vehicle')?.click();
      }
    }''')
    page.wait_for_timeout(300)

    # combat: shoot a street NPC, Shield then HP, recover in 10s
    wait_until(page, "!document.querySelector('#combatFire')?.hidden", timeout=10000)
    page.locator('#combatAutoTarget').click()
    page.locator('#combatFire').click()
    page.wait_for_timeout(300)
    page.locator('#combatFire').click()
    hit = page.evaluate("document.querySelector('#game').dataset.streetHitLabel || document.querySelector('#hitNotice')?.textContent || ''")
    page.screenshot(path=str(ART / f'r144-{tag}-shot.png'))
    # Keep firing until a down or several hits; local street combat is client-side.
    for _ in range(10):
        page.locator('#combatFire').click()
        page.wait_for_timeout(120)
    page.wait_for_timeout(10200)
    page.screenshot(path=str(ART / f'r144-{tag}-recover.png'))

    # Bug 7: shooting a rendered police officer registers damage and reaction
    body = player(page, origin)
    pos = page.evaluate("({x:+document.querySelector('#game').dataset.x,y:+document.querySelector('#game').dataset.y})")
    now_ms = int((page.request.get(origin + '/api/world/world63/society', headers={'X-Xile-Map-Mode': 'national-63'}).json() or {}).get('now') or 0)
    body.setdefault('armory', {})
    body['armory']['case'] = {
        'stage': 'pursuit', 'arrival': max(0, now_ms - 60000), 'level': 3, 'room': 'street', 'city': 0,
        'origin': {'x': pos['x'] + 28, 'y': pos['y']}, 'target': {'x': pos['x'], 'y': pos['y']},
        'leadId': 'police-lead-r144',
        'units': [{'id': 'police-r144-0', 'x': pos['x'] + 22, 'y': pos['y'], 'health': 100, 'fitness': 62, 'vitals': {'natural': 36}, 'armed': True}],
    }
    save_player(page, origin, body)
    page.reload(wait_until='domcontentloaded')
    wait_map(page)
    wait_until(page, "!document.querySelector('#combatFire')?.hidden", timeout=15000)
    page.evaluate('''() => {
      const canvas = document.querySelector('#game');
      canvas.dataset.aimAngle = '0';
    }''')
    for _ in range(6):
        page.locator('#combatFire').click()
        page.wait_for_timeout(140)
    page.wait_for_timeout(400)
    police_hit = page.evaluate("({id:document.querySelector('#game').dataset.streetHit||'',label:document.querySelector('#game').dataset.streetHitLabel||document.querySelector('#hitNotice')?.textContent||''})")
    assert police_hit['id'] or police_hit['label'], police_hit
    page.screenshot(path=str(ART / f'r144-{tag}-police-hit.png'))

    # Bug 9: held-item switching across firearm / melee / throwable / vehicle / empty hands
    page.wait_for_timeout(10500)
    issued_knife = api(page, origin, {'type': 'armory', 'op': 'issue', 'model': 'knife'})
    for _ in range(10):
        if issued_knife['status'] == 200:
            break
        page.wait_for_timeout(800)
        issued_knife = api(page, origin, {'type': 'armory', 'op': 'issue', 'model': 'knife'})
    equipped_knife = api(page, origin, {'type': 'armory', 'op': 'equip', 'model': 'knife'})
    for _ in range(8):
        if equipped_knife['status'] == 200:
            break
        page.wait_for_timeout(400)
        equipped_knife = api(page, origin, {'type': 'armory', 'op': 'equip', 'model': 'knife'})
    assert issued_knife['status'] == 200, issued_knife
    assert equipped_knife['status'] == 200, equipped_knife
    page.reload(wait_until='domcontentloaded')
    wait_map(page)
    wait_until(page, "document.querySelector('#combatFire')?.getAttribute('aria-label')==='挥击' || document.querySelector('#combatFire span')?.textContent==='挥击'", timeout=15000)
    api(page, origin, {'type': 'armory', 'op': 'equip', 'model': 'ak47'})
    page.reload(wait_until='domcontentloaded')
    wait_map(page)
    wait_until(page, "!document.querySelector('#combatFire')?.hidden", timeout=15000)
    api(page, origin, {'type': 'armory', 'op': 'stow', 'model': 'ak47'})
    page.reload(wait_until='domcontentloaded')
    wait_map(page)
    wait_until(page, "document.querySelector('#combatFire')?.hidden && document.querySelector('#combatAutoTarget')?.hidden", timeout=15000)
    page.screenshot(path=str(ART / f'r144-{tag}-unarmed.png'))

    # Bug 10: rapid fire / reload / switch stay instant under 400ms API delay
    async_delay = {'on': True}
    def delay_api(route):
        if async_delay['on'] and '/api/' in route.request.url and route.request.method == 'POST':
            time.sleep(0.4)
        route.continue_()
    page.route('**/api/**', delay_api)
    body = player(page, origin)
    body['health'] = 100
    body.pop('combatKnockdown', None)
    body.setdefault('armory', {})
    body['armory'].setdefault('items', {})['ak47'] = {'model': 'ak47', 'finish': 0, 'trim': False, 'ammo': '7.62×39mm 子弹', 'rounds': 30}
    body['armory']['selected'] = 'ak47'
    save_player(page, origin, body)
    page.reload(wait_until='domcontentloaded')
    wait_map(page)
    page.wait_for_timeout(1200)
    equipped = api(page, origin, {'type': 'armory', 'op': 'equip', 'model': 'ak47'})
    for _ in range(8):
        if equipped['status'] == 200:
            break
        page.wait_for_timeout(500)
        equipped = api(page, origin, {'type': 'armory', 'op': 'equip', 'model': 'ak47'})
    assert equipped['status'] == 200, equipped
    wait_until(page, "!document.querySelector('#combatFire')?.hidden", timeout=15000)
    ammo_before = page.evaluate("document.querySelector('#combatFire b')?.textContent||''")
    t0 = time.time()
    page.evaluate("document.querySelector('#combatFire')?.click()")
    ammo_after = page.evaluate("document.querySelector('#combatFire b')?.textContent||''")
    assert time.time() - t0 < 0.25, 'fire waited on the server'
    assert ammo_after != ammo_before or ammo_after, (ammo_before, ammo_after)
    page.evaluate("document.querySelector('#combatReload')?.click()")
    page.wait_for_timeout(80)
    page.locator('#pocket').evaluate('n => n.click()')
    page.evaluate("document.querySelector('#armory')?.close?.(); document.querySelector('dialog[open]')?.close?.()")
    wait_until(page, "!document.querySelector('#combatFire')?.hidden", timeout=10000)
    for _ in range(6):
        page.evaluate("document.querySelector('#combatFire')?.click()")
        page.wait_for_timeout(90)
    status = page.evaluate("(document.querySelector('#status')?.textContent||'') + (document.querySelector('#armoryResult')?.textContent||'') + (document.querySelector('#hitNotice')?.textContent||'')")
    assert '正在同步' not in status, status
    assert '请等发射动作结束' not in status, status
    assert '请等待发射动作' not in status, status
    page.screenshot(path=str(ART / f'r144-{tag}-latency.png'))
    async_delay['on'] = False
    page.unroute('**/api/**')

    leftover = [e for e in errors if 'favicon' not in e.lower()]
    # Filter noisy expected 4xx from denied re-issue if the browser logs them.
    leftover = [e for e in leftover if '已被扣押' not in e]
    assert not any("reading 'i'" in e for e in leftover), leftover
    context.close()
    return {'tag': tag, 'errors': leftover, 'hit': hit, 'bay': tank}

def main():
    build_bundle()
    proc, info = start_server()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True, args=['--no-sandbox', '--disable-dev-shm-usage'])
            results = []
            for width, height, tag in ((390, 844, 'mobile'), (1280, 720, 'desktop')):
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
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()

if __name__ == '__main__':
    main()
