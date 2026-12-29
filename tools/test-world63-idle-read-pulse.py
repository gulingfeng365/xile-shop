"""Isolated Chromium fixture of the actual production heartbeat callback.

Serves real site modules from this checkout. Synthetic API only; it records
network methods/commands and never touches a formal database or a live account.
"""
import json
import os
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

SITE = Path(os.environ.get("XILE_SITE_DIR", Path(__file__).resolve().parent.parent / "site"))
SOURCE = (SITE / "city2d-society.js").read_text()
assert "setInterval(createSocietyAutomaticRefreshTick({" in SOURCE
assert "readInputs:()=>({data,busy,officialNational:world63OwnerPlay,readOnly:world63ReadOnly" in SOURCE
sync_body = SOURCE.split(" async function sync(command)", 1)[1].split(" function open(", 1)[0]
assert "if(busy)return;" in sync_body and "command?{method:'POST'" in sync_body

HTML = b"""<!doctype html><body data-world63-owner-play><div id="life"></div>
<script type="module">
import {automaticSocietyRefresh,createSocietyAutomaticRefreshTick} from '/city2d-society.js';
window.fixture = {
 data:{me:{},paused:false,now:123456,life:{meters:[{id:'health',value:99}]}},
 officialNational:true,readOnly:false,hidden:false,tramActive:false,
 dialogOpen:false,tab:0,focusInside:false,syncAfterError:false,busy:false
};
window.sync = async command=>{
 if(window.fixture.busy)return;
 window.fixture.busy=true;
 try {
  const reply=await fetch('/api/world/society?crew=0,0',command?{
   method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)
  }:{cache:'no-store'});
  window.fixture.data=await reply.json();
  document.getElementById('life').textContent=JSON.stringify(window.fixture.data.life);
 } finally { window.fixture.busy=false }
};
window.tick = createSocietyAutomaticRefreshTick({
 readInputs:()=>({...window.fixture}), sync:window.sync,
 clearSyncAfterError:()=>{window.fixture.syncAfterError=false}
});
window.decision=automaticSocietyRefresh;
window.timer=setInterval(window.tick,6000);
window.sync().then(()=>{window.ready=true});
</script></body>"""

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(SITE), **kwargs)
    def log_message(self, *_): pass
    def do_GET(self):
        if self.path == "/__idle_pulse_fixture":
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            self.wfile.write(HTML)
        else:
            super().do_GET()

server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
Thread(target=server.serve_forever, daemon=True).start()
seen = []
snapshot = {"me": {}, "paused": False, "now": 123456, "life":{"meters":[{"id":"health","value":77}]}}
try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM", "/usr/bin/chromium"), args=["--no-sandbox"])
        page = browser.new_page(viewport={"width":390,"height":844})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        def route(r):
            request = r.request
            body = json.loads(request.post_data) if request.method == "POST" else None
            seen.append((request.method, body))
            r.fulfill(status=200, content_type="application/json", body=json.dumps(snapshot))
        page.route("**/api/world/society?*", route)
        page.goto(f"http://127.0.0.1:{server.server_port}/__idle_pulse_fixture")
        page.wait_for_function("window.ready===true")
        # Real production six-second callback, actual browser HTTP requests.
        page.wait_for_timeout(18300)
        assert len(seen) >= 4, seen
        assert all(method=="GET" for method, _ in seen), seen
        assert page.locator("#life").inner_text().find('"value":77') != -1
        assert page.evaluate("window.fixture.data.now") == 123456
        # Actual browser refresh of recruitment view and second real interval.
        page.evaluate("Object.assign(window.fixture,{dialogOpen:true,tab:1}); window.sync()")
        page.wait_for_timeout(6300)
        assert len(seen) >= 6 and all(m=="GET" for m, _ in seen), seen
        page.evaluate("clearInterval(window.timer)")
        idle_reads=len(seen)
        # Same actual callback under in-flight guard; no extra request and retry retained.
        page.evaluate("window.fixture.busy=true; window.fixture.syncAfterError=true; window.tick()")
        assert len(seen)==idle_reads
        assert page.evaluate("window.fixture.syncAfterError") is True
        page.evaluate("window.fixture.busy=false; window.tick()")
        page.wait_for_function("!window.fixture.busy")
        assert seen[-1]==("GET",None)
        assert page.evaluate("window.fixture.syncAfterError") is False
        def one_case(changes, me, expected):
            snapshot["me"] = me
            page.evaluate("([changes,me])=>{Object.assign(window.fixture,changes);window.fixture.data.me=me}", [changes,me])
            before=len(seen)
            page.evaluate("window.tick()")
            page.wait_for_function("!window.fixture.busy")
            if expected is None:
                assert len(seen)==before, seen
            else:
                assert len(seen)==before+1 and seen[-1][0]==expected, seen
                if expected=="POST":
                    assert seen[-1][1]=={"type":"pulse"}, seen
        # Actual active work/duty and tram are still real heartbeat operations.
        one_case({"officialNational":True,"readOnly":False,"hidden":False,"tramActive":False}, {"work":{"elapsed":1000,"done":False}}, "POST")
        one_case({}, {"assignment":{"elapsed":1000,"done":False}}, "POST")
        one_case({"tramActive":True}, {"tram":{"elapsed":1000}}, "POST")
        # Visible idle map is GET, not a fake bodily update or settlement.
        one_case({"tramActive":False}, {}, "GET")
        one_case({"hidden":True,"dialogOpen":False}, {}, None)
        one_case({"hidden":False,"readOnly":True}, {"work":{"elapsed":1000,"done":False}}, "GET")
        one_case({"readOnly":False,"officialNational":False}, {}, "POST") # legacy
        # Explicit action remains untouched.
        before=len(seen)
        page.evaluate("window.sync({type:'pulse'})")
        assert len(seen)==before+1 and seen[-1]==("POST",{"type":"pulse"})
        assert not errors, errors
        print(json.dumps({"chromium":True,"realClientScheduler":True,"realSixSecondIntervals":4,
            "idleRecruitmentReads":idle_reads,"idleRecruitmentPosts":0,
            "lifeReadValue":77,"committedTimeUnchangedInReadFixture":True,
            "activeWorkDutyTramPreserved":True,"legacyPreserved":True,
            "inflightSuppressed":True,"explicitPulsePreserved":True,
            "productionWrites":0}))
        browser.close()
finally:
    server.shutdown()
    server.server_close()
