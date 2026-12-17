"""Desktop and touch test, using actual in-process identity, billing and SMS handlers."""
import argparse
import json
import os
import subprocess
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

args = argparse.ArgumentParser()
args.add_argument("--chromium", default="/usr/bin/chromium")
opt = args.parse_args()
tools = Path(__file__).resolve().parent
p = subprocess.Popen(["node", str(tools/"telecom-secondary-preview.mjs")], stdout=subprocess.PIPE, text=True)
try:
    state = json.loads(p.stdout.readline())
    base = "http://127.0.0.1:" + str(state["port"])
    shots = Path(os.getenv("LIFE_DIR","/tmp/xile-secondary-sms-shots")); shots.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=opt.chromium, args=["--no-sandbox"])
        try:
            def open_as(who, touch):
                ctx = browser.new_context(viewport={"width":390 if touch else 1240,"height":844}, has_touch=touch, is_mobile=touch)
                ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base+"/") else r.abort())
                ctx.add_cookies([{"name":"xile_synthetic","value":who,"url":base}])
                page = ctx.new_page()
                page.goto(base+"/telecom.html", wait_until="domcontentloaded")
                return page
            writer = open_as("west", False)
            reader = open_as("east", True)
            for page,key in ((writer,"fromId"),(reader,"toId")):
                pick=page.get_by_label("查看已登记 SIM")
                expect(pick).to_be_visible()
                pick.select_option(state[key])
            status=writer.locator("#telecom-secondary-status")
            check=writer.get_by_role("button",name="查询所选副卡短信服务")
            check.click()
            expect(status).to_contain_text("余额 200 分")
            send=writer.get_by_role("button",name="使用这张副卡发送")
            expect(send).to_be_disabled()
            writer.get_by_label("副卡短信收件号码").fill(state["to"])
            writer.get_by_label("副卡短信正文").fill("给另一张游戏卡的消息")
            writer.get_by_role("checkbox",name="我确认从",exact=False).check()
            expect(send).to_be_enabled()
            send.click()
            expect(status).to_contain_text("回执暂未确认")
            send.click()
            expect(status).to_contain_text("已从 "+state["from"]+" 发送")
            check.click()
            expect(status).to_contain_text("余额 190 分")
            expect(writer.get_by_label("所选副卡的站内短信").get_by_role("listitem")).to_have_count(1)
            writer.screenshot(path=shots/"desktop-secondary-sent.png")
            reader.get_by_role("button",name="查询所选副卡短信服务").tap()
            inbox=reader.get_by_label("所选副卡的站内短信")
            expect(inbox.get_by_text("收到自 "+state["from"]+"：给另一张游戏卡的消息")).to_be_visible()
            expect(inbox.get_by_role("listitem")).to_have_count(1)
            expect(reader.locator("#telecom-secondary-send")).to_be_hidden()
            expect(reader.get_by_role("button",name="发送站内短信",exact=True)).to_be_visible()
            reader.screenshot(path=shots/"touch-secondary-received.png")
            print("desktop sent from a real isolated secondary SIM once; touch received on its selected secondary")
        finally:
            browser.close()
finally:
    p.terminate()
    try:p.wait(timeout=5)
    except subprocess.TimeoutExpired:
        p.kill()
        p.wait()
