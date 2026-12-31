"""Run against a fresh preview via tools/with-society-preview.mjs.
Set BUILD_TOUCH=1 for two landscape touch contexts instead of desktop.
"""
import os
import re
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

url = os.environ["CITY_URL"]
assert urlsplit(url).hostname == "127.0.0.1"
touch = os.getenv("BUILD_TOUCH") == "1"
mode = "touch" if touch else "desktop"
out = Path(os.getenv("LIFE_DIR", "/tmp/build-sync"))
out.mkdir(exist_ok=True, parents=True)


def press(page, label):
    button = (page.locator(label) if label.startswith("#") else
              page.locator("#atelier").get_by_role("button", name=label, exact=True))
    button.tap() if touch else button.click()


def point(page, x, y):
    box = page.locator("#buildCanvas").bounding_box()
    device = page.touchscreen if touch else page.mouse
    click = device.tap if touch else device.click
    click(box["x"] + x*box["width"]/840, box["y"] + y*box["height"]/560)


def synced(page, revision, unit=101):
    page.wait_for_selector(
        f'#game[data-unit="home:1:{unit}"][data-revision="{revision}"]',
        timeout=10000)


def enter(page, unit=101):
    page.wait_for_selector('#game[data-near="home"]')
    press(page, "#action")
    press(page, "#enterHome" if unit == 101 else "#enterSecond")
    synced(page, 0, unit)


def read(page, unit=101):
    result = page.evaluate("""async unit => {
        const r = await fetch('/api/world/build?unit=home:1:' + unit, {cache:'no-store'});
        if (!r.ok) throw Error(await r.text());
        return r.json()
    }""", unit)
    assert result["unit"] == f"home:1:{unit}"
    return result


def submit(page, revision, unit=101, replay=False, conflict=False):
    with page.expect_response(lambda r: urlsplit(r.url).path == "/api/world/build"
                              and r.request.method == "POST") as pending:
        press(page, "确认装修")
    response = pending.value
    if conflict:
        assert response.status == 409, response.status
        expect(page.locator("#atelier output")).to_have_text(re.compile("冲突|已更新|版本已变化"))
        expect(page.locator("#atelier")).to_be_visible()
        return response.request.post_data_json["plan"]
    assert response.ok, response.text()
    page.locator("#atelier").wait_for(state="hidden")
    synced(page, revision, unit)
    saved = response.json()
    assert saved["revision"] == revision
    if replay:
        # Replay the browser's exact event ID and bytes, as after a lost receipt.
        again = page.evaluate("""async ([endpoint, body]) => {
            const r = await fetch(endpoint, {method:'POST', body,
                headers:{'Content-Type':'application/json'}});
            if (!r.ok) throw Error(await r.text());
            return r.json()
        }""", [response.url, response.request.post_data])
        assert again == saved
    assert read(page, unit) == saved
    return saved


def exercise(a, b):
    for page in (a, b):
        page.goto(url + "/city2d")
        enter(page)
    initial = read(a)
    other_balance = read(b)["balance"]
    press(a, "#decorate")
    press(a, "地板")
    first = submit(a, 1)
    synced(b, 1)
    assert first["plan"]["floor"] == 1
    press(b, "#decorate")
    expect(b.locator("#atelier").get_by_role("button", name="地板", exact=True)).to_contain_text("胡桃木")
    press(b, "天花板")
    press(a, "#decorate")
    press(a, "墙纸")
    current = submit(a, 2)
    assert current["plan"]["paper"] == 1 and current["plan"]["ceiling"] == 0
    stale = submit(b, 1, conflict=True)
    assert stale["ceiling"] == 1 and stale["paper"] == 0
    b.screenshot(path=out / f"build-sync-{mode}-conflict.png")
    press(b, "退出")
    synced(b, 2)
    drafts = b.evaluate("""() => Object.keys(localStorage)
        .filter(k=>k.startsWith('xile.build.home:1:101.'))
        .map(k=>JSON.parse(localStorage.getItem(k)))""")
    assert stale in drafts, "Stale edits must survive closing the editor"
    assert read(b)["plan"] == current["plan"]
    press(b, "#decorate")
    press(b, "合并冲突草稿")
    for material, value in [("墙纸","薄荷"),("天花板","象牙")]:
        expect(b.locator("#atelier").get_by_role("button", name=material, exact=True)).to_contain_text(value)
    press(b, "存为图纸")
    press(b, "退出")
    press(b, "#action")
    enter(b, 102)
    press(b, "#decorate")
    press(b, "套用图纸")
    second = submit(b, 1, unit=102)
    assert second["plan"]["ceiling"] == 1 and second["plan"]["paper"] == 1
    assert read(a) == current
    synced(a, 2)

    balance = initial["balance"]
    press(a, "#decorate")
    press(a, "落地灯")
    point(a, 500, 350)
    bought = submit(a, 3, replay=True)
    assert bought["balance"] == balance - 120
    lamp_id, = bought["owned"]
    lamp = next(i for i in bought["plan"]["items"] if i["id"] == lamp_id)
    assert lamp["kind"] == "lamp" and not lamp["stored"]
    press(a, "#decorate")
    point(a, lamp["x"] + 8, lamp["y"] + 8)
    press(a, "收纳")
    stored = submit(a, 4, replay=True)
    assert stored["balance"] == bought["balance"]
    assert any(i["id"] == lamp_id and i["stored"] for i in stored["plan"]["items"])
    press(a, "#decorate")
    press(a, "出售 ¥60")
    sold = submit(a, 5, replay=True)
    assert sold["balance"] == balance - 60 and not sold["owned"]
    assert sold["plan"] == current["plan"]
    synced(b, 1, 102)
    assert read(b, 102) == second and second["balance"] == other_balance
    print(mode, "101 revisions 0–5, 102 revision 1, stale draft retained, balances",
          [s["balance"] for s in (initial, bought, stored, sold)], flush=True)


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    pages, errors = [], []
    try:
        for name in ("A", "B"):
            page = browser.new_page(
                viewport=dict(width=844, height=390) if touch else dict(width=1366, height=820),
                is_mobile=touch, has_touch=touch)
            pages.append(page)
            page.set_default_timeout(12000)
            page.on("pageerror", lambda e, who=name: errors.append((who, str(e))))
        exercise(*pages)
        assert not errors, errors
    except Exception:
        print(mode, errors, flush=True)
        for name, page in zip(("A", "B"), pages):
            page.screenshot(path=out / f"build-sync-{mode}-{name}-error.png")
        raise
    finally:
        browser.close()
