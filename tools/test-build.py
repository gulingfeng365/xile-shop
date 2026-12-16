"""Run via node tools/with-society-preview.mjs python tools/test-build.py.
Set BUILD_PERF=1 for a separate sample of RAF cadence and JS heap.
"""
import os
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

url = os.environ["CITY_URL"]
assert urlsplit(url).hostname == "127.0.0.1"
out = Path(os.getenv("LIFE_DIR", "/tmp/build"))
out.mkdir(exist_ok=True, parents=True)
perf = os.getenv("BUILD_PERF") == "1"


def exercise(browser, touch, shared):
    mode = "touch" if touch else "desktop"
    width, height = (844, 390) if touch else (1366, 820)
    context = browser.new_context(viewport=dict(width=width, height=height),
                                  is_mobile=touch, has_touch=touch)
    p = context.new_page()
    p.set_default_timeout(12000)
    errors = []
    resources = []
    p.on("request", lambda r: resources.append(r.url))
    p.on("pageerror", lambda e: errors.append(str(e)))
    cdp = context.new_cdp_session(p)
    canvas = p.locator("#buildCanvas")

    def shot(name):
        p.screenshot(path=out / f"build-{mode}-{name}.png")

    def press(target):
        if target.startswith("#"):
            button = p.locator(target)
        else:
            button = p.get_by_role("button", name=target, exact=True)
        button.tap() if touch else button.click()

    def gesture(x, y, dx=0, dy=0):
        box = canvas.bounding_box()
        def point(i):
            return (box["x"] + (x + dx*i/10)*box["width"]/840,
                    box["y"] + (y + dy*i/10)*box["height"]/560)

        def event(phase, i):
            a, b = point(i)
            assert 0 <= a < width and 0 <= b < height, (box, a, b)
            if touch:
                cdp.send("Input.dispatchTouchEvent", {
                    "type": "touch" + phase,
                    "touchPoints": [] if phase == "End" else [dict(x=a, y=b)]
                })
            else:
                if phase != "End":
                    p.mouse.move(a, b)
                if phase == "Start":
                    p.mouse.down()
                if phase == "End":
                    p.mouse.up()
        event("Start", 0)
        if dx or dy:
            for i in range(1, 11):
                event("Move", i)
        event("End", 10)

    def enter():
        p.wait_for_selector('#game[data-near="home"]')
        press("#action")
        p.locator("#enterHome").wait_for()
        shot("entry")
        press("进入住宅")
        p.locator("#decorate").wait_for()

    def read():
        return p.evaluate("""async () => {
            const r = await fetch('/api/world/build');
            if (!r.ok) throw Error(await r.text());
            return r.json()
        }""")

    def measure(name):
        p.wait_for_timeout(800)
        cdp.send("Performance.enable")
        def metrics():
            return {m["name"]:m["value"] for m in cdp.send("Performance.getMetrics")["metrics"]}
        start = metrics()
        result = p.evaluate("""()=>new Promise(resolve=>{
            const intervals=[], start=performance.now();
            let previous=start;
            function tick(){
                const now=performance.now();
                intervals.push(now-previous);
                previous=now;
                if(now-start<4000) return requestAnimationFrame(tick);
                intervals.sort((a,b)=>a-b);
                resolve({rafHz:+(intervals.length*1000/(now-start)).toFixed(1),
                    p95Ms:+intervals[Math.floor(intervals.length*.95)].toFixed(1)});
            }
            requestAnimationFrame(tick)
        })""")
        end = metrics()
        result["mainTaskPct"] = round(100*(end["TaskDuration"]-start["TaskDuration"]) /
                                     (end["Timestamp"]-start["Timestamp"]),1)
        result["scenePeople"] = p.get_attribute("#game","data-people")
        result["furniture"] = len(read()["plan"]["items"])
        result["heapMiB"] = round(cdp.send("Runtime.getHeapUsage")["usedSize"]/2**20, 1)
        print(mode, name, result, flush=True)

    try:
        p.goto(url + "/city2d")
        p.wait_for_selector('#game[data-near="home"]')
        assert not any('/api/world/build' in r or 'build-model.js' in r for r in resources)
        enter()
        p.wait_for_function("Number(game.dataset.people)>0")
        if perf:
            measure("inside")
            press("#decorate")
            canvas.wait_for()
            measure("editor")
            assert not errors, errors
            return
        initial = read()
        if shared:
            assert initial["unit"] == shared["unit"]
            assert initial["revision"] == shared["revision"]
            assert initial["plan"] == shared["plan"]
            assert initial["balance"] > shared["balance"]
            shot("shared")
        press("#decorate")
        canvas.wait_for()
        shot("before")
        if touch:
            gesture(418, 288, 42, 0)
        else:
            gesture(396, 186)
            press("收纳")
            press("放回沙发")
            gesture(396, 184)
            gesture(396, 184, 42, 84)
            press("旋转")
            press("地板")
            press("墙纸")
            press("天花板")
            press("撤销")
            press("重做")
            press("隔墙")
            gesture(582, 90, 0, 435)
            assert p.locator("#atelier .shelf select[aria-label^=房间]").count() == 4
            press("封门")
            p.locator("#atelier output.error").wait_for()
            press("开门")
            gesture(586, 330)
            p.get_by_label("房间用途 30_90", exact=True).select_option("书房")
            press("椅子")
            gesture(490, 350)
        shot("edited")
        press("存草稿")
        press("退出")
        canvas.wait_for(state="hidden")
        assert read() == initial
        press("#decorate")
        press("恢复自动保存" if touch else "读草稿")
        assert "已恢复" in p.locator("#atelier output").inner_text()
        shot("restored")
        with p.expect_response(lambda r: r.url.endswith("/api/world/build")
                               and r.request.method == "POST") as response:
            press("确认装修")
        assert response.value.ok, response.value.text()
        canvas.wait_for(state="hidden")
        saved = read()
        assert saved["revision"] == initial["revision"] + 1
        plan = saved["plan"]
        sofa = next(item for item in plan["items"] if item["kind"] == "sofa")
        print(mode, saved["revision"], saved["balance"], sofa, flush=True)
        assert sofa["r"] and sofa["x"] == (444 if touch else 402) and sofa["y"] == 252
        if touch:
            assert saved["balance"] == initial["balance"]
        else:
            assert initial["balance"] - saved["balance"] == 80
            assert plan["paper"] == plan["floor"] == plan["ceiling"] == 1
            assert plan["labels"]["30_90"] == "书房"
            assert len(plan["items"]) == len(initial["plan"]["items"]) + 1
            assert any(w["x"] == 582 and abs(w["door"] - 240) <= 1 for w in plan["walls"]), plan["walls"]
        shot("confirmed")
        p.evaluate("""() => {
            const g=document.querySelector('#game');
            window.crossings=[];
            new MutationObserver(()=> {
                const {x,y}=g.dataset;
                if (+x>=574 && +x<=598) crossings.push([+x,+y]);
            }).observe(g,{attributes:true,attributeFilter:['data-x','data-y']});
        }""")
        for place in ["furn-table", "furn-sofa", "exit"]:
            press(f'#places [data-place="{place}"]')
            p.wait_for_selector(f'#game[data-near="{place}"][data-route="idle"]')
            if place == "furn-sofa":
                press("#action")
                p.wait_for_function("document.querySelector('#status').textContent.includes('坐下')")
                shot("sofa")
        trace = p.evaluate("crossings")
        assert trace and all(300 < y < 360 for x,y in trace), trace
        press("#action")
        enter()
        assert p.get_attribute("#game", "data-revision") == str(saved["revision"])
        p.reload()
        enter()
        assert read() == saved
        shot("reload")
        press("#action")
        p.wait_for_selector('#game[data-near="home"]')
        press("#action")
        press("进入 102 室")
        p.wait_for_selector('#game[data-unit="home:1:102"][data-revision="0"]')
        press("#decorate")
        press("读草稿")
        assert "暂无" in p.locator("#atelier output").inner_text()
        press("退出")
        assert read() == saved
        assert not errors, errors
        return saved
    except Exception:
        print(mode, errors, p.locator("body").inner_text()[-800:], flush=True)
        shot("error")
        raise
    finally:
        context.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    try:
        state = exercise(browser, False, None)
        exercise(browser, True, state)
    finally:
        browser.close()
