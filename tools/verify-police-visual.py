#!/usr/bin/env python3
"""Isolated Playwright audit for police held weapons and desynchronized poses."""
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
    page.wait_for_timeout(600)
    return context, page, errors


def api(page, origin, payload):
    payload = {**payload, 'request': payload.get('request') or ('police-' + os.urandom(8).hex())}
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


def police_visual(page):
    return page.evaluate("""() => {
      const canvas = document.querySelector('#game');
      try { return JSON.parse(canvas?.dataset.policeVisual || '[]'); }
      catch { return []; }
    }""")


def player_clip(page, pad=160):
    info = page.evaluate("""() => {
      const world = document.querySelector('.world');
      const rect = world.getBoundingClientRect();
      return {left:rect.left, top:rect.top, width:rect.width, height:rect.height};
    }""")
    cx = info['left'] + info['width'] / 2
    cy = info['top'] + info['height'] / 2
    return {
        'x': max(0, cx - pad),
        'y': max(0, cy - pad - 10),
        'width': pad * 2,
        'height': pad * 2 + 20,
    }


def provoke_police(page, origin):
    issued = api(page, origin, {'type': 'armory', 'op': 'issue', 'model': 'ak47'})
    if issued['status'] != 200:
        equipped = api(page, origin, {'type': 'armory', 'op': 'equip', 'model': 'ak47'})
        assert equipped['status'] == 200, equipped
    page.reload(wait_until='domcontentloaded')
    wait_map(page)
    close_dialogs(page)
    wait_until(page, "!document.querySelector('#combatFire')?.hidden", timeout=15000)
    fired = api(page, origin, {'type': 'armory', 'op': 'fire', 'model': 'ak47', 'dx': 48, 'dy': 8})
    if fired['status'] != 200:
        page.locator('#combatFire').click()
        page.wait_for_timeout(250)
        fired = api(page, origin, {'type': 'armory', 'op': 'fire', 'model': 'ak47', 'dx': 36, 'dy': 4})
    assault = api(page, origin, {'type': 'armory', 'op': 'streetCrime', 'kind': 'shooting', 'message': '隔离预览：呼叫武装警员'})
    return {'issued': issued, 'fired': fired, 'assault': assault}


def wait_officers(page, minimum=2, timeout=25000):
    deadline = time.time() + timeout / 1000
    last = []
    while time.time() < deadline:
        last = police_visual(page)
        armed = [row for row in last if row.get('weapon')]
        if len(last) >= minimum and len(armed) >= minimum:
            return last
        page.wait_for_timeout(180)
    raise TimeoutError(f'police visual not ready: {last}')


def assert_desynced(rows):
    phases = [round(float(row.get('phase') or 0), 3) for row in rows]
    strides = [round(float(row.get('stride') or 0), 3) for row in rows]
    weapons = [row.get('weapon') for row in rows if row.get('weapon')]
    states = [row.get('state') for row in rows]
    assert len(rows) >= 2, rows
    assert len(weapons) >= 2, rows
    assert len(set(phases)) >= 2, rows
    return {'count': len(rows), 'weapons': weapons, 'phases': phases, 'strides': strides, 'states': states}


def audit_viewport(browser, origin, token, width, height, mobile, tag):
    context, page, errors = open_owner(browser, origin, token, width, height, mobile)
    page.keyboard.press('ArrowUp')
    page.wait_for_timeout(250)
    provoked = provoke_police(page, origin)
    wait_until(page, "document.querySelector('#game')?.dataset.policeVisual && document.querySelector('#game').dataset.policeVisual !== '[]'", timeout=20000)
    page.locator('#game').click()
    page.keyboard.down('ArrowLeft')
    page.wait_for_timeout(700)
    page.keyboard.up('ArrowLeft')
    pursuit = wait_officers(page, 2, 22000)
    page.screenshot(path=str(ART / f'police-{tag}-pursuit-full.png'))
    page.screenshot(path=str(ART / f'police-{tag}-pursuit-close.png'), clip=player_clip(page, 170 if not mobile else 120))
    page.wait_for_timeout(3200)
    standoff = wait_officers(page, 2, 12000)
    page.screenshot(path=str(ART / f'police-{tag}-standoff-full.png'))
    page.screenshot(path=str(ART / f'police-{tag}-standoff-close.png'), clip=player_clip(page, 170 if not mobile else 120))
    report = {
        'provoked': {k: {'status': v.get('status'), 'error': (v.get('body') or {}).get('error')} for k, v in provoked.items()},
        'pursuit': assert_desynced(pursuit),
        'standoff': assert_desynced(standoff),
        'errors': errors[:8],
        'shots': [
            f'police-{tag}-pursuit-full.png',
            f'police-{tag}-pursuit-close.png',
            f'police-{tag}-standoff-full.png',
            f'police-{tag}-standoff-close.png',
        ],
    }
    context.close()
    return report


def main():
    build_bundle()
    proc, info = start_server()
    origin, token = info['origin'], info['token']
    chrome = os.getenv('CHROMIUM_PATH') or os.getenv('CHROMIUM_BIN') or '/usr/bin/google-chrome'
    report = {}
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=chrome, args=['--no-sandbox', '--disable-dev-shm-usage'])
            report['desktop'] = audit_viewport(browser, origin, token, 1280, 860, False, 'desktop')
            report['mobile'] = audit_viewport(browser, origin, token, 390, 844, True, 'mobile')
            browser.close()
        Path(ART / 'police-visual-audit.json').write_text(json.dumps(report, ensure_ascii=False, indent=2))
        print(json.dumps({'ok': True, **report}, ensure_ascii=False))
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()


if __name__ == '__main__':
    main()
