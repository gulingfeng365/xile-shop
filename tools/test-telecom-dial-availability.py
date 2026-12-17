"""Browser acceptance with a loopback-only fake game account/API; sends no real calls."""
import argparse
import json
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

SITE = Path(__file__).resolve().parents[1] / "site"
BASE = {"uid": "100001", "idCard": "ID-100001", "sim": "G-100001",
        "messages": [], "calls": [], "stateOnlyCalls": True, "iceServers": []}


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(SITE), **kwargs)

    def log_message(self, *_):
        pass

    def do_GET(self):
        if self.path == "/api/telecom":
            return self.reply(self.server.snapshot)
        return super().do_GET()

    def do_POST(self):
        if self.path != "/api/telecom":
            return self.send_error(404)
        form = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        self.server.posts.append(form)
        self.reply({"ok": True, **self.server.snapshot})

    def reply(self, data):
        raw = json.dumps(data).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)


def scenario(browser, server, has_media, state_only, touch):
    server.snapshot = {**BASE, "stateOnlyCalls": state_only}
    server.posts = []
    origin = f"http://127.0.0.1:{server.server_port}"
    ctx = browser.new_context(has_touch=touch, is_mobile=touch,
                              viewport={"width": 390 if touch else 1200, "height": 850})
    try:
        ctx.route("**/*", lambda route:
                  route.continue_() if route.request.url.startswith(origin + "/") else route.abort())
        media = """
          if (navigator.mediaDevices) {
            Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
              configurable:true, value: undefined
            });
          }
          Object.defineProperty(window, 'RTCPeerConnection', {configurable:true, value: undefined});
        """
        if not has_media:
            ctx.add_init_script(media)
        page = ctx.new_page()
        page.goto(origin + "/telecom.html?to=G-100002")
        press = lambda item: item.tap() if touch else item.click()
        number = page.locator("#telecom-dial-to")
        voice = page.locator("#telecom-dial-voice")
        text = page.locator("#telecom-dial-text")
        hint = page.locator("#telecom-voice-availability")
        expect(page.locator("#telecom-number")).to_have_text("G-100001")
        expect(page.locator("#telecom-sms-submit")).to_be_enabled()

        expect(page.locator("#telecom-voice-route")).to_contain_text("真人通话使用 G-100001")
        number.fill("G-H-100002")
        if has_media or state_only:
            press(voice if has_media else text)
            expect(page.locator("#telecom-status")).to_contain_text("尚不支持拨打副卡号码")
        assert not server.posts, server.posts
        number.fill("G-100002")

        if has_media:
            expect(voice).to_be_enabled()
            expect(hint).to_be_hidden()
        else:
            expect(voice).to_be_disabled()
            expect(hint).to_contain_text("当前浏览器无法拨打真人语音")
            number.press("Enter")
            assert not server.posts, server.posts
        if state_only:
            expect(text).to_be_enabled()
            if not has_media:
                expect(hint).to_contain_text("只传呼叫状态")
                with page.expect_response(lambda r:r.url.endswith("/api/telecom") and r.request.method=="POST") as got:
                    press(text)
                assert got.value.ok
                assert len(server.posts) == 1
                assert server.posts[0]["action"] == "dial" and server.posts[0]["to"] == "G-100002"
                assert "offer" not in server.posts[0]
        else:
            expect(text).to_be_hidden()
            if not has_media:
                expect(hint).not_to_contain_text("只传呼叫状态")
                expect(hint).to_contain_text("站内短信")
        before = len(server.posts)
        number.fill("NPC-001")
        expect(voice).to_be_enabled()
        expect(voice).to_contain_text("打电话给 NPC")
        expect(text).to_be_hidden()
        expect(hint).to_be_hidden()
        press(voice)
        expect(page.locator("#telecom-calls-list")).to_contain_text("NPC-001")
        assert len(server.posts) == before, server.posts
    finally:
        ctx.close()


def owned_cards(browser, server, touch):
    server.snapshot = {**BASE}
    server.posts = []
    origin = f"http://127.0.0.1:{server.server_port}"
    primary = "SIM-" + "0" * 32
    secondary = "SIM-" + "1" * 32
    cards = [
        dict(simId=primary, number="G-100001", carrierId="federal",
             state="issued", routable=True, legacy=True),
        dict(simId=secondary, number="G-H-100001", carrierId="huacheng",
             state="issued", routable=False, legacy=False),
        dict(simId="SIM-" + "2"*32, number="G-X-100001", carrierId="xielian",
             state="revoked", routable=False, legacy=False),
        dict(simId=None, number="G-100001", carrierId="federal",
             state="issued", routable=True, legacy=True),
    ]
    ctx = browser.new_context(has_touch=touch, is_mobile=touch,
                              viewport={"width": 390 if touch else 1200, "height": 850})
    try:
        ctx.route("**/*", lambda route:
                  route.continue_() if route.request.url.startswith(origin + "/") else route.abort())
        page = ctx.new_page()
        page.goto(origin + "/telecom.html?to=G-100002")
        number = page.locator("#telecom-number")
        panel = page.locator("#telecom-sim-inventory")
        picker = page.locator("#telecom-sim-card")
        detail = page.locator("#telecom-sim-detail")
        refresh = page.locator("#telecom-refresh")
        expect(number).to_have_text("G-100001")
        expect(panel).to_be_hidden()
        expect(page.locator("#telecom-sms-submit")).to_be_enabled()

        server.snapshot = {**BASE, "simCards": cards}
        refresh.click()
        expect(panel).to_be_visible()
        expect(picker.locator("option")).to_have_text(["联邦通信 · G-100001", "花城电信 · G-H-100001"])
        picker.select_option(secondary)
        expect(page.locator("#telecom-voice-route")).to_contain_text("真人通话使用 G-100001")
        expect(detail).to_contain_text("这张卡与主号码独立")
        page.get_by_role("button",name="查询所选副卡短信服务").click()
        expect(page.locator("#telecom-secondary-status")).to_contain_text("副卡短信暂不可用")
        expect(page.locator("#telecom-secondary-sms")).to_be_hidden()
        expect(number).to_have_text("G-100001")
        refresh.click()
        expect(picker).to_have_value(secondary)
        server.snapshot = {**BASE, "simCards": [cards[0], {**cards[1], "state": "revoked"}]}
        refresh.click()
        expect(picker.locator("option")).to_have_count(1)
        expect(picker).to_have_value(primary)
        expect(detail).to_contain_text("当前站内通信号码")
        server.snapshot = {**BASE, "simCards": [cards[3]]}
        refresh.click()
        expect(panel).to_be_hidden()
        expect(page.locator("#telecom-sms-submit")).to_be_enabled()
        assert not server.posts, server.posts
    finally:
        ctx.close()


def answered_without_local_audio(browser, server):
    """An answered record is not evidence of a connection on this browser."""
    origin = f"http://127.0.0.1:{server.server_port}"
    server.posts = []
    ctx = browser.new_context()
    try:
        ctx.route("**/*", lambda route:
                  route.continue_() if route.request.url.startswith(origin + "/") else route.abort())
        page = ctx.new_page()
        sdp = "v=0\\nm=audio 9 UDP/TLS/RTP/SAVPF 111"
        for direction, offer, answer, expected in (
            ("outgoing", None, None, "这是无语音呼叫"),
            ("outgoing", sdp, None, "对方只接听了呼叫状态"),
            ("incoming", sdp, None, "你选择了无语音接听"),
            ("outgoing", sdp, sdp, "本机没有语音连接"),
        ):
            server.snapshot = {**BASE, "calls": [
                dict(id="fixture-call", state="answered", peer="G-100002",
                     direction=direction, offer=offer, answer=answer)
            ]}
            page.goto(origin + "/telecom.html")
            expect(page.locator("#telecom-call-status")).to_contain_text(expected)
            expect(page.locator("#telecom-audio-play")).to_be_hidden()
            expect(page.locator("#telecom-stop-voice")).to_be_hidden()
        assert not server.posts, server.posts
    finally:
        ctx.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium", required=True)
    options = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=options.chromium)
                try:
                    for args in [(False, True, True), (False, False, False), (True, True, False)]:
                        scenario(browser, server, *args)
                    answered_without_local_audio(browser, server)
                    for touch in (False, True):
                        owned_cards(browser, server, touch)
                finally:
                    browser.close()
        finally:
            server.shutdown()
            thread.join()
    print("PASS: mobile disabled-media state-only call, desktop SMS-only fallback, desktop media controls; NPC remains local; verified SIM inventory, revoked/fallback rows excluded, legacy SMS unaffected")
