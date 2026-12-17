"""Exercise the generated integrated 63-city package and same-session world.
Only run with the local city2d-release-fixture.mjs, never a deployed website.
"""
import os
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright

base = os.environ["CITY_URL"].rstrip("/")
assert urlparse(base).hostname == "127.0.0.1"
out = Path(os.getenv("LIFE_DIR", "/tmp/xile-national-shared-shots"))
out.mkdir(parents=True, exist_ok=True)
payload = {"type": "shop", "firm": 6, "price": 18, "request": "shared-entry-buy-once"}


def exercise(browser, touch):
    tag = "touch" if touch else "desktop"
    context = browser.new_context(
        viewport={"width": 390, "height": 844} if touch else {"width": 1240, "height": 850},
        has_touch=touch, is_mobile=touch,
    )
    context.route("**/*", lambda route: route.continue_() if route.request.url.startswith(base + "/") else route.abort())
    page = context.new_page()
    context.add_init_script(""" if (!localStorage.getItem('ginkgoTravel')) {
       localStorage.setItem('ginkgoTravel', JSON.stringify({visited:['旧存档地标'],credit:17,garage:{selected:0,parked:{x:160,y:200,heading:0}}}));
    } """)
    errors, missing_assets, package = [], [], set()
    page.on("pageerror", lambda error: errors.append(str(error)))

    def observation(response):
        path = urlparse(response.url).path
        if path.startswith("/city2d-") and path.endswith((".js", ".mjs")):
            if response.status != 200 or response.headers.get("x-city2d-version") != "transit-r78":
                missing_assets.append(response.url)
            else:
                package.add(path)

    page.on("response", observation)
    api = base + "/api/world/society"

    def state():
        status, result = page.evaluate("""async () => {
          const r = await fetch('/api/world/society');
          return [r.status, await r.json()];
        }""")
        assert status == 200, (status, result)
        assert not result["preview"] and not result["paused"]
        return result

    def buy():
        return page.evaluate("""async payload => {
          const r = await fetch('/api/world/society', {method:'POST',
          headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload)});
          return [r.status, await r.json()];
        }""", payload)

    assert context.request.get(base + "/open-world").headers.get("x-fixture-origin") == "existing"
    assert context.request.get(api).status == 401
    page.goto(base + "/life")
    entry = page.locator('[href="/city2d"]').first
    entry.tap() if touch else entry.click()
    expect(page.locator("#game")).to_be_visible(timeout=30000)
    assert page.locator("html").get_attribute("data-nation") is None
    page.wait_for_selector('#game[data-near="home"]', timeout=30000)
    old_save = page.evaluate("JSON.parse(localStorage.getItem('ginkgoTravel'))")
    before = state()
    assert before["account"]["deposit"] == 2000 and not before["me"]["bag"].get("6")
    status, purchase = buy()
    assert status == 200, purchase
    assert purchase["account"]["deposit"] == 1982 and purchase["me"]["bag"]["6"] == 1
    cookie = next(x for x in context.cookies() if x["name"] == "__Host-xile_session")
    assert cookie["httpOnly"] and cookie["secure"] and cookie["path"] == "/"

    packet = page.goto(base + "/open-world")
    assert packet.headers["x-city2d-version"] == "transit-r78"
    assert "no-store" in packet.headers["cache-control"] and packet.headers["vary"] == "Cookie"
    expect(page.locator("#game")).to_be_visible(timeout=30000)
    expect(page.locator("html")).to_have_attribute("data-nation", "63")
    page.wait_for_function("""async () => (await import('/city2d-cities.js?v=r78')).mapCities.length === 63""")
    try:
        page.wait_for_selector('#game[data-near="home"]', timeout=30000)
        civic = page.locator("#civic")
        civic.tap() if touch else civic.click()
        expect(page.locator('#society output')).to_contain_text('原耽银行', timeout=15000)
        dismiss = page.locator("#society form button").first
        dismiss.tap() if touch else dismiss.click()
    except Exception:
        print(tag, "JS failures", errors, "package errors", missing_assets, flush=True)
        page.screenshot(path=out / (tag + "-shared-boot-failure.png"))
        raise
    both = state()
    assert both["account"]["deposit"] == 1982 and both["me"]["bag"]["6"] == 1
    assert both["now"] >= purchase["now"] >= before["now"]
    assert both["avatar"] == purchase["avatar"], (both["avatar"], purchase["avatar"])
    assert next(x for x in context.cookies() if x["name"] == "__Host-xile_session") == cookie
    status, replayed = buy()
    assert status == 200 and replayed["replay"], (status, replayed)
    assert replayed["account"]["deposit"] == 1982 and replayed["me"]["bag"]["6"] == 1
    assert "/city2d-farm-sites.js" in package and "/city2d-farm-visual.js" in package
    assert context.request.get(base + "/city-lab").headers.get("x-fixture-origin") == "existing"
    assert context.request.get(base + "/city-lab-engine.mjs").headers.get("x-fixture-origin") == "existing"
    page.screenshot(path=out / (tag + "-shared-national.png"))

    page.goto(base + "/life")
    entry = page.locator('[href="/city2d"]').first
    entry.tap() if touch else entry.click()
    expect(page.locator("#game")).to_be_visible(timeout=30000)
    assert page.locator("html").get_attribute("data-nation") is None
    saved = page.evaluate("JSON.parse(localStorage.getItem('ginkgoTravel'))")
    assert saved["visited"] == old_save["visited"] and saved["credit"] == old_save["credit"]
    assert saved["garage"]["parked"] == old_save["garage"]["parked"]
    new_save = page.evaluate("JSON.parse(localStorage.getItem('openWorldTravel-v1'))")
    assert "旧存档地标" not in new_save["visited"] and new_save["garage"].get("parked") is None
    final = state()
    assert final["account"]["deposit"] == 1982 and final["me"]["bag"]["6"] == 1 and final["now"] >= both["now"]
    assert next(x for x in context.cookies() if x["name"] == "__Host-xile_session") == cookie
    assert len(package) > 50 and not errors and not missing_assets, (len(package), errors, missing_assets)
    context.close()
    print(tag, "same site session, 63 cities, same role/bank/bag/clock, replay blocked, old save preserved", flush=True)


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH", "/usr/bin/chromium"), args=["--no-sandbox"])
    try:
        exercise(browser, True)
        exercise(browser, False)
    finally:
        browser.close()
