"""Exercise the native fullscreen grip entry with synthetic inventory only."""

import base64
import os
import sys
from io import BytesIO
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

ORIGIN = os.environ.get("GRIP_ORIGIN", "http://127.0.0.1:8111")
OUTPUT = Path(sys.argv[1])
OUTPUT.mkdir(exist_ok=True, parents=True)
ITEMS = {
    "tea": "绿意补给茶",
    "noodles": "夜读热汤面",
    "soda": "柑橘气泡饮",
    "unsweetened-oolong": "无糖乌龙茶",
}
# Observe the page's actual WAAPI objects at the end of each click dispatch.
# Only pause for the three contact-sheet frames. Other runs use the real clock.
OBSERVER = """() => {
 window.moves=[];
 window.holdFrame=false;
 document.addEventListener('click', e=>{
  if(!e.target.closest('#exp-put-away,#exp-bag-items button')) return;
  const putting=!!e.target.closest('#exp-put-away');
  const target=document.querySelector(putting?'#hand-carrier>img':'#exp-carry-view');
  const animation=target?.getAnimations().find(a=>a.effect.getKeyframes().some(k=>k.translate));
  window.moves.push({
   putting,duration:animation?.effect.getTiming().duration??0,
   cached:!!document.querySelector('#exp-carry-view image[data-grip=tea]')
  });
  if(animation&&window.holdFrame) {
   window.sample=animation;animation.pause();
   animation.currentTime=animation.effect.getTiming().duration*(putting ? .6 : .29);
  }
 });
}"""


def check(browser, mobile):
    prefix = "m" if mobile else "d"
    errors = []
    req = []
    page = browser.new_page(
        viewport={"width": 390 if mobile else 960, "height": 760 if mobile else 640},
        is_mobile=mobile,
        has_touch=mobile,
    )
    page.route(
        "**/api/**",
        lambda route: route.fulfill(
            json={
                "user": {"id": "test"},
                "inventory": [{"id": k, "name": v, "quantity": 2} for k, v in ITEMS.items()],
            }
        ),
    )
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda r: req.append(r.url) if "/assets/grip/" in r.url else None)
    page.goto(ORIGIN + "/explore?peopleAt=1.17")
    assert not page.evaluate("performance.getEntriesByType('resource').some(x=>x.name.includes('.glb'))")

    def activate(selector):
        entry = page.locator(selector)
        if mobile:
            entry.tap()
        else:
            entry.click()

    def take(key, ready=True):
        activate("#exp-bag-open")
        activate('[aria-label="拿出' + ITEMS[key] + '"]')
        if ready:
            return page.wait_for_selector(
                '#exp-carry-view image[data-grip="' + key + '"]', timeout=22000
            )

    def put(wait=True):
        activate("#exp-put-away")
        assert page.locator("#exp-carry-view").is_hidden()
        assert page.locator("#exp-put-away").is_hidden()
        if wait:
            page.wait_for_selector("#hand-carrier>img", state="detached")

    def capture(stage):
        page.screenshot(path=OUTPUT / (prefix + stage + ".png"))

    activate("#enter")
    page.wait_for_function("!!document.fullscreenElement")
    page.wait_for_selector("#inspect-walker", timeout=50000)
    page.evaluate(OBSERVER)
    # Return malformed GLB data once. The public SVG fallback must remain
    # visible, then a later draw must be able to request the file again.
    page.route("**/assets/grip/soda.glb", lambda route: route.fulfill(body="broken glb"), times=1)
    with page.expect_response("**/assets/grip/soda.glb"):
        take("soda", ready=False)
    page.wait_for_timeout(450)
    assert page.locator('#exp-carry-view .exp-carry-pose[data-pose="soda"]').is_visible()
    put()
    # Releasing a slow response after putting it away must not restore it.
    pending = []
    page.route("**/assets/grip/tea.glb", lambda route: pending.append(route), times=1)
    take("tea", ready=False)
    for _ in range(100):
        if pending:
            break
        page.wait_for_timeout(30)
    assert len(pending) == 1
    put()
    with page.expect_response("**/assets/grip/tea.glb"):
        pending[0].continue_()
    page.wait_for_timeout(500)
    assert not page.locator("#exp-carry-view image[data-grip]").count()
    assert page.locator("#exp-carry-view").is_hidden()
    page.evaluate("moves.length=0")
    for key in ITEMS:
        result = take(key)
        data = result.get_attribute("href")
        assert data.startswith("data:image/png;base64,")
        png = base64.b64decode(data.split(",")[1])
        with Image.open(BytesIO(png)) as image:
            assert image.size == ((864, 600) if key == "noodles" else (792, 600))
            left, _, right, _ = image.getchannel("A").getbbox()
            assert 0 < left < right < image.width, f"{key} clipped at the side"
        if not mobile:
            (OUTPUT / ("render-" + key + ".png")).write_bytes(png)
        page.wait_for_timeout(360)
        capture(key)
        put()
        assert not errors, errors

    # A request reopened while parsing can join the previous promise. If
    # cancellation won first, one fresh tea request is necessary.
    assert sum(url.endswith("/soda.glb") for url in req) == 2
    assert sum(url.endswith("/tea.glb") for url in req) in (1, 2)
    loads = len(req)
    assert page.evaluate("moves.every(m=>m.duration>0)")
    # Reopening a decoded portrait must not show one frame of unrelated SVG art.
    page.evaluate("window.holdFrame=true")
    take("tea")
    assert page.evaluate("moves.at(-1).cached")
    capture("lift")
    page.evaluate("sample.finish()")
    capture("held")
    put(wait=False)
    page.wait_for_function("document.querySelector('#hand-carrier>img')?.complete")
    capture("lower")
    page.evaluate("sample.finish();window.holdFrame=false")
    page.wait_for_selector("#hand-carrier>img", state="detached")
    # If another item is picked before lowering ends, no second hand should persist.
    take("noodles")
    page.evaluate("window.holdFrame=true")
    put(wait=False)
    page.evaluate("window.holdFrame=false")
    take("tea")
    assert page.locator("#hand-carrier>img").count() == 0
    put()
    page.emulate_media(reduced_motion="reduce")
    take("soda")
    put()
    assert page.evaluate("moves.slice(-2).every(m=>m.duration===0)")
    assert len(req) == loads
    assert not errors, errors
    activate("#exit")
    page.wait_for_function("!document.fullscreenElement")
    assert not errors, errors
    print(
        prefix,
        "4 assets, failed-load retry, late response, cached draws, interruption, reduced motion and exit OK",
    )
    page.close()


with sync_playwright() as w:
    browser = w.chromium.launch(
        executable_path=os.getenv("CHROME", "/usr/bin/chromium"),
        args=["--no-sandbox", "--enable-unsafe-swiftshader"],
    )
    for mobile in (False, True):
        check(browser, mobile)
    browser.close()
