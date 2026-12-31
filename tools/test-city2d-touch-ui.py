"""Exercise the real /life -> /city2d entry at desktop and touch viewports."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright


CITY_URL = os.environ['CITY_URL']
OUT = Path(os.getenv('LIFE_DIR', '/workspace/scratch/visual-touch'))
OUT.mkdir(parents=True, exist_ok=True)

VIEWPORTS = [
    ('desktop-1280x860', 1280, 860, False),
    ('touch-390x844', 390, 844, True),
    ('touch-landscape-844x390', 844, 390, True),
]
CONTROLS = [
    '#stick', '#thumb #run', '#thumb #jump', '#thumb #quick',
    '#zoomOut', '#zoomReset', '#zoomIn', '#turnLeft', '#north', '#turnRight'
]


def box(page, selector):
    locator = page.locator(selector)
    if locator.count() == 0 or not locator.is_visible():
        return None
    rect = locator.bounding_box()
    return {key: round(value, 2) for key, value in rect.items()}


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    results = []
    for name, width, height, touch in VIEWPORTS:
        page = browser.new_page(
            viewport={'width': width, 'height': height},
            is_mobile=touch,
            has_touch=touch
        )
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.set_default_timeout(24000)
        page.goto(CITY_URL + '/life')
        page.click('[href="/city2d"]')
        page.wait_for_selector('#pocket')
        page.wait_for_function("document.getElementById('game')?.dataset.x !== undefined")
        page.wait_for_timeout(350)

        world = page.locator('.world').bounding_box()
        visible = {selector: box(page, selector) for selector in CONTROLS}
        for selector, rect in visible.items():
            if rect is None:
                continue
            assert rect['x'] >= world['x'] - 1, f'{name}: {selector} escapes left edge: {rect}'
            assert rect['y'] >= world['y'] - 1, f'{name}: {selector} escapes top edge: {rect}'
            assert rect['x'] + rect['width'] <= world['x'] + world['width'] + 1, \
                f'{name}: {selector} escapes right edge: {rect}'
            assert rect['y'] + rect['height'] <= world['y'] + world['height'] + 1, \
                f'{name}: {selector} escapes bottom edge: {rect}'
            assert rect['y'] + rect['height'] <= height + 1, \
                f'{name}: {selector} is below the visible viewport: {rect}'

        if touch:
            for selector in CONTROLS[1:]:
                rect = visible[selector]
                if rect is not None:
                    assert min(rect['width'], rect['height']) >= 44, \
                        f'{name}: {selector} touch target is smaller than 44px: {rect}'
            before = page.locator('#game').get_attribute('data-yaw')
            page.locator('#turnRight').tap()
            page.wait_for_function("document.getElementById('game')?.dataset.yaw === '1'")
            rotated = page.locator('#game').get_attribute('data-yaw')
            page.screenshot(path=OUT / f'{name}-rotated.png', full_page=True)
            page.locator('#north').tap()
            page.wait_for_function("document.getElementById('game')?.dataset.yaw === '0'")

            player = page.locator('#game')
            start = {
                'x': int(player.get_attribute('data-x')),
                'y': int(player.get_attribute('data-y'))
            }
            stick = visible['#stick']
            center_x = stick['x'] + stick['width'] / 2
            center_y = stick['y'] + stick['height'] / 2
            cdp = page.context.new_cdp_session(page)
            await_points = lambda x, y: [{'x': x, 'y': y, 'id': 1}]
            cdp.send('Input.dispatchTouchEvent', {
                'type': 'touchStart', 'touchPoints': await_points(center_x, center_y)
            })
            cdp.send('Input.dispatchTouchEvent', {
                'type': 'touchMove', 'touchPoints': await_points(center_x + 34, center_y)
            })
            page.wait_for_timeout(450)
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
            page.wait_for_function(
                "([x, y]) => Math.abs(Number(document.getElementById('game').dataset.x) - x) > 2 || "
                "Math.abs(Number(document.getElementById('game').dataset.y) - y) > 2",
                arg=[start['x'], start['y']]
            )
            end = {
                'x': int(player.get_attribute('data-x')),
                'y': int(player.get_attribute('data-y'))
            }
            page.screenshot(path=OUT / f'{name}-joystick.png', full_page=True)
            action = {'rotatedFrom': before, 'rotatedTo': rotated, 'joystickStart': start, 'joystickEnd': end}
        else:
            page.locator('#turnRight').click()
            page.wait_for_function("document.getElementById('game')?.dataset.yaw === '1'")
            action = {'desktopRotationTo': page.locator('#game').get_attribute('data-yaw')}
            page.screenshot(path=OUT / f'{name}-rotated.png', full_page=True)

        assert not errors, errors
        result = {
            'viewport': name,
            'userAgent': page.evaluate('navigator.userAgent'),
            'devicePixelRatio': page.evaluate('devicePixelRatio'),
            'touch': touch,
            'world': {key: round(value, 2) for key, value in world.items()},
            'controls': visible,
            'action': action,
            'pageErrors': errors
        }
        results.append(result)
        print(json.dumps(result, ensure_ascii=False), flush=True)
        page.close()

    browser.close()
    report = OUT / 'touch-ui-report.json'
    report.write_text(json.dumps(results, ensure_ascii=False, indent=2) + '\n')
    print(f'TOUCH_UI_REPORT={report}', flush=True)
