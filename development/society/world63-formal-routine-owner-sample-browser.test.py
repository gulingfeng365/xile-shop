import sys,os,json
from playwright.sync_api import sync_playwright,expect
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH","/tmp/chromium"),headless=True,args=["--no-sandbox","--disable-dev-shm-usage"])
 page=b.new_page(viewport={"width":390,"height":844});errors=[];posts=[]
 page.on("pageerror",lambda e:errors.append(str(e)));page.on("request",lambda r:posts.append(r.method) if r.method=="POST" else None)
 response=page.goto(sys.argv[1]);assert response.status==200 and 'text/html' in response.headers['content-type']
 expect(page.locator("#status")).to_contain_text("当前锚点已核对",timeout=60000)
 page.click("#step");expect(page.locator("#status")).to_contain_text("已核对实际移动回执",timeout=60000)
 result=json.loads(page.locator("#result").inner_text());assert result["actualMovementCommitted"] is True;assert result["seq"]==1
 page.reload();expect(page.locator("#status")).to_contain_text("当前锚点已核对",timeout=60000);status=json.loads(page.locator("#result").inner_text());assert status["position"]==result["position"] and status["lastMotionReceipt"]==result["receiptId"] and status["stepReady"] is False
 expect(page.locator("#step")).to_be_disabled();assert len(posts)==1 and not errors
 print(json.dumps(dict(realChromium=True,mobileViewport="390x844",sameOriginPost=True,actualMotionReceipt=result["receiptId"],position=result["position"],refreshRetained=True,secondStepDisabled=True,pageErrors=errors)))
 b.close()
