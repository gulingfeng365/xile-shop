import sys,json,os
from playwright.sync_api import sync_playwright
url=sys.argv[1]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH","/tmp/chromium"),headless=True,args=["--no-sandbox","--disable-dev-shm-usage"])
 page=b.new_page(viewport={"width":390,"height":844})
 errors=[];posts=[]
 page.on("pageerror",lambda e:errors.append(str(e)))
 page.on("request",lambda r: posts.append(r.method) if r.method=="POST" else None)
 resp=page.goto(url); assert resp.status==200 and "text/html" in resp.headers["content-type"]
 page.wait_for_function("document.querySelector('#status').textContent.includes('状态已核实')")
 assert not errors
 page.click("#more")
 page.wait_for_function("document.querySelector('#status').textContent.includes('正在执行')")
 page.click("#stop")
 page.wait_for_function("document.querySelector('#status').textContent.includes('已停止；')")
 assert len(posts)==1,posts
 vals=json.loads(page.locator("#output").inner_text());assert vals["confirmedNewTicks"]==3 and vals["actorsWithMinimumCommittedDuration"]==1535
 assert vals["historicalFirstCycleOnly"] is True
 page.click("#refresh")
 page.wait_for_function("document.querySelector('#status').textContent.includes('状态已核实')")
 page.click("#more")
 page.wait_for_function("document.querySelector('#status').textContent.includes('没有确认的新增回执')")
 assert len(posts)==2,posts
 page.click("#refresh")
 page.wait_for_function("document.querySelector('#status').textContent.includes('状态已核实')")
 page.route("**/api/world/world63/society?feed=*",lambda r:r.abort() if r.request.method=="POST" else r.continue_())
 page.click("#more")
 page.wait_for_function("document.querySelector('#status').textContent.includes('不会自动重发')")
 page.wait_for_timeout(400)
 assert len(posts)==3 and page.locator("#more").is_disabled()
 assert not errors,errors
 assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
 print(json.dumps({"chromium":"real headless,390x844","inlineScriptCompiled":True,"automaticReadStatus":True,"stopAfterCommittedWave":True,"zeroProgressStop":True,"networkFailureNoResubmit":True,"actualBrowserPosts":len(posts),"actualDurableTicks":3,"actualActors":1535,"pageErrors":errors}))
 b.close()
