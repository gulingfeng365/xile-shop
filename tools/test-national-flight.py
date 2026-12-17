"""Use an isolated preview started with CITY_NATIONAL=1 TRIAL_DB=:memory:."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

root = os.environ["CITY_URL"]
out = Path(os.environ.get("LIFE_DIR", "/tmp/flight"))
out.mkdir(exist_ok=True, parents=True)
mobile = bool(os.getenv("MOBILE"))
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    p = browser.new_page(viewport={"width": 390 if mobile else 1280, "height": 844},
                         has_touch=mobile, is_mobile=mobile)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    if mobile:
        p.goto(root + "/open-world")
    else:
        p.goto(root + "/")
        p.click('[href="/open-world"]')
    p.wait_for_selector("#pocket")
    assert p.locator('html[data-nation="63"]').count()
    p.click("#trip")
    assert p.locator("#lines [data-city]").count() == 63
    p.keyboard.press("Escape")
    assert p.locator("#airportLink").count() == 0
    p.locator('#places [data-place="bus"]').click()
    p.wait_for_function('game.dataset.near==="bus"&&game.dataset.route==="idle"')
    p.click("#mobility")
    p.locator('[aria-label="查找车站"]').fill("喜乐银杏机场")
    p.select_option("[aria-label=目的站]", label="喜乐银杏机场")
    p.get_by_role("button", name="上车出发", exact=True).click()
    p.wait_for_selector("#game[data-near^=stop]", timeout=30000)
    assert p.locator("#flightHud").count() == 0
    def walk(loc):
        target = loc.get_attribute("data-place")
        loc.click()
        p.wait_for_function('k=>game.dataset.near===k&&game.dataset.route==="idle"', arg=target)
        p.click("#action")
    walk(p.locator('#places [data-place^="metro-"]').first)
    walk(p.locator("#places [data-place=service]"))
    p.wait_for_timeout(1400)
    p.select_option("[aria-label=飞行器]", "3")
    p.get_by_text("申请起飞", exact=True).click()
    p.locator("#transport").get_by_text("请先在所属部门报到值勤", exact=True).first.wait_for()
    if not mobile:
        assert p.evaluate("""async()=>{
          const send=async a=>await (await fetch('/api/world/society',{method:'POST',
            headers:{'Content-Type':'application/json'},body:JSON.stringify({...a,request:crypto.randomUUID()})})).json();
          const a=await send({type:'enlist',city:0,branch:1,role:2});
          const b=await send({type:'reportIn'});
          return a.me?.unit?.branch===1&&!!b.me?.assignment
        }""")
    else:
        p.select_option("[aria-label=飞行器]", "0")
    p.get_by_text("申请起飞", exact=True).click()
    p.wait_for_selector(".flightControls")
    assert not p.locator("#transport").is_visible()
    if mobile:
        p.get_by_text("悬停 / 巡航 H", exact=True).tap()
        p.wait_for_selector("#game[data-flight-ground]")
        p.get_by_text("右转 L", exact=True).tap()
    else:
        p.keyboard.press("j")
    p.wait_for_timeout(850)
    assert "手动" in p.inner_text("#flightHud")
    if mobile:
        p.wait_for_function("document.querySelector('#flightHud p').innerText.includes('悬停')")
    p.screenshot(path=out / ("heli.png" if mobile else "jet.png"))
    if mobile:
        p.get_by_text("加速 I",exact=True).tap()
        p.wait_for_function("document.querySelector('#flightHud').innerText.includes('低速巡视')")
        p.wait_for_timeout(1700)
        p.get_by_text("机内活动",exact=True).tap()
        p.get_by_text("跟随飞行",exact=True).tap()
    p.get_by_text("自动返航线 P", exact=True).click()
    p.wait_for_function("!game.dataset.passenger", timeout=65000)
    assert "登机口" in p.inner_text("#places")
    assert not errors, errors
    print("Flight passed", p.url, p.viewport_size)
    browser.close()
