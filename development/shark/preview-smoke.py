"""Isolated two-viewport entry smoke and render-cadence sample (not a load test)."""
import json
import os
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

url = os.environ["CITY_URL"]
assert urlparse(url).hostname == "127.0.0.1", "local preview only"
out = Path(os.environ["SHARK_EVIDENCE"])
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("SHARK_CHROMIUM", "/usr/bin/chromium"), args=["--no-sandbox"])
    for name, width, height in [("desktop",1280,860),("mobile",390,844)]:
        for mode in ("ginkgo","nation"):
            mobile = name == "mobile"
            page = browser.new_page(viewport={"width":width,"height":height}, is_mobile=mobile,has_touch=mobile)
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            assert page.goto(url+("/life" if mode=="ginkgo" else "/open-world")).ok
            if mode == "ginkgo":
                page.locator('[href="/city2d"]').first.click()
            page.wait_for_selector("#pocket",timeout=20000)
            page.wait_for_function("Number.isFinite(Number(document.querySelector('#game')?.dataset.x))",timeout=15000)
            page.wait_for_timeout(1800)
            page.locator("#turnRight").click()
            page.wait_for_function("document.querySelector('#game').dataset.yaw === '1'",timeout=15000)
            metrics = page.evaluate("""() => new Promise(resolve => {
                const map=document.querySelector('#game'), frames=[], start=performance.now();
                let last=map.dataset.railPhase, prev=start;
                function measure(now) {
                    if(map.dataset.railPhase!==last) {
                        frames.push(now-prev); last=map.dataset.railPhase; prev=now;
                    }
                    if(now-start<3000) return requestAnimationFrame(measure);
                    frames.sort((a,b)=>a-b);
                    resolve({activityFrames:frames.length,
                        activityFps:+(1000*frames.length/(now-start)).toFixed(1),
                        p95Ms:frames.length?+frames[Math.min(frames.length-1, Math.floor(.95*frames.length))].toFixed(1):null});
                }
                requestAnimationFrame(measure);
            })""")
            assert metrics["activityFrames"] > 0, (mode,name,metrics)
            assert not errors, (mode,name,errors)
            result = dict(mode=mode, viewport=name, width=width,height=height, **metrics)
            print(json.dumps(result), flush=True)
            page.screenshot(path=out / (mode+"-"+name+".png"))
            page.close()
    browser.close()
