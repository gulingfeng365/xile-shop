"""Use the original map's Find Place, street route, door and indoor controls."""
import json
import os
import re
import subprocess
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
CLINIC = "/api/world/society/g07-clinic"
SCHOOL = "/api/world/society/g07-school"


def enter_facility(page, name, plot_id):
    page.wait_for_selector("body:not([data-world63-map-loading]) #game")
    toggle = page.locator("#mapToolsToggle")
    if toggle.is_visible() and toggle.get_attribute("aria-expanded") != "true":
        toggle.tap()
    page.locator("#trip").tap()
    page.locator("#travel").get_by_text("只步行", exact=True).tap()
    page.locator("#findMapDestination").fill(name)
    choice = page.locator("#destinationSearchResults button").filter(has_text=name).first
    choice.tap()
    page.wait_for_function(
        "id => game.dataset.near === id && game.dataset.route === 'idle'", arg=plot_id
    )
    assert page.locator("#game").get_attribute("data-location") == "street"
    page.locator("#action").tap()
    page.wait_for_selector(f'#game[data-location="{plot_id}"][data-floor="1"]')
    page.locator("#places [data-place=service]").tap()
    page.wait_for_function("game.dataset.near === 'service' && game.dataset.route === 'idle'")
    # Wait for the normal authenticated walking heartbeat at the service desk.
    page.wait_for_event(
        "response", predicate=lambda response: response.url.endswith("/society/presence")
        and response.ok and (response.request.post_data_json or {}).get("room") == plot_id + ":1"
        and (response.request.post_data_json or {}).get("y", 1000) <= 270,
    )


def open_nearby(context, url, admitted, x, y):
    scope = admitted["visualReturnScope"]
    assert re.fullmatch(r"[a-f0-9]{64}", scope)
    page = context.new_page()
    page.set_default_timeout(35000)
    problems = []
    page.on("pageerror", lambda error: problems.append(str(error)))
    # Start on the audited sidewalk, 160 map units from the entrance approach.
    # Navigation, crossing the door and approaching the counter use map input.
    key = "xile.world63.visual-return.v1:" + scope
    pose = {"mode": "national-63", "version": 1, "scene": "street", "x": x, "y": y}
    page.add_init_script(f"if (!localStorage.getItem({json.dumps(key)})) "
                         f"localStorage.setItem({json.dumps(key)}, {json.dumps(json.dumps(pose))});")
    page.goto(url + "/open-world", wait_until="domcontentloaded")
    return page, problems


def check_clinic(browser, url):
    context = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    request = context.request
    assert request.get(url + CLINIC).status == 401
    assert request.get(url + "/open-world").ok
    admitted = request.get(url + "/api/world/society").json()
    stock = request.get(url + CLINIC).json()["view"]["capacity"]["treatmentStock"]
    remote = request.post(url + CLINIC, headers={"Origin": url}, data={
        "action": "register", "requestId": "remote-request",
    })
    assert remote.json()["reason"] == "registration-desk-required"
    page, problems = open_nearby(context, url, admitted, 7893528, 8350760)
    enter_facility(page, "喜乐城中心医院", "district-0-4")
    print("Chromium 390×844 到达喜乐城中心医院一楼导诊台", flush=True)
    page.get_by_role("button", name="门诊挂号与候诊", exact=True).tap()
    panel = page.get_by_role("dialog", name="门诊挂号与候诊")

    def action(label, expected):
        panel.get_by_role("button", name=label, exact=True).tap()
        panel.get_by_text(expected, exact=False).wait_for()

    action("挂号", "1 号 · 候诊中")
    action("确认叫号", "1 号 · 已叫号")
    result = request.get(url + CLINIC).json()["view"]
    remaining = result["own"]["readyAt"] - result["now"]
    page.wait_for_timeout(max(0, remaining / 50) + 150)
    with page.expect_response(lambda r: r.url.endswith(CLINIC) and r.request.method == "POST") as saved:
        action("确认接诊完成", "接诊回执 · 等待")
    response = saved.value
    assert response.ok, response.text()
    posted = response.request.post_data_json
    repeat = request.post(url + CLINIC, headers={"Origin": url}, data=posted)
    assert repeat.json()["replayed"] is True
    panel.get_by_role("button", name="关闭", exact=True).tap()
    page.reload(wait_until="domcontentloaded")
    page.wait_for_selector('#game[data-location="district-0-4"][data-floor="1"]')
    page.get_by_role("button", name="门诊挂号与候诊", exact=True).tap()
    panel.get_by_text("健康 50 → 85 · 体力 40 → 80", exact=False).wait_for()
    end = request.get(url + CLINIC).json()["view"]
    assert (end["activity"]["completed"], end["capacity"]["treatmentStock"]) == (1, stock - 1)
    assert request.get(url + "/api/world/society").json()["account"]["deposit"] == admitted["account"]["deposit"]
    assert not problems, problems
    print("医院挂号、候诊、叫号、接诊、同请求重试及刷新回执通过，隔离库存只减 1", flush=True)
    context.close()


def check_school(browser, url):
    name, plot = "喜乐城·杏花旧坊小学", "road-964043736"
    title = "小学入学与课堂"
    for index in range(2):
        context = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
        request = context.request
        assert request.get(url + SCHOOL).status == 401
        assert request.get(url + "/open-world").ok
        admission = request.get(url + "/api/world/society").json()
        page, problems = open_nearby(context, url, admission, 7899377, 8330760)
        enter_facility(page, name, plot)
        page.get_by_role("button", name=title, exact=True).tap()
        panel = page.get_by_role("dialog", name=title)
        panel.get_by_role("button", name="登记入学", exact=True).tap()
        if index == 0:
            panel.get_by_text("掌握度 10 / 100 · 已上课 0 次", exact=True).wait_for()
            panel.get_by_role("button", name="开始课堂", exact=True).tap()
            panel.get_by_text("授课中", exact=False).wait_for()
            view = request.get(url + SCHOOL).json()["view"]
            page.wait_for_timeout(max(0, (view["own"]["lessonEndsAt"] - view["now"]) / 50) + 150)
            panel.get_by_role("button", name="确认授课完成", exact=True).tap()
            panel.get_by_text("掌握度 39 / 100 · 已上课 1 次", exact=True).wait_for()
            panel.get_by_role("button", name="关闭", exact=True).tap()
            page.reload(wait_until="domcontentloaded")
            page.wait_for_selector(f'#game[data-location="{plot}"][data-floor="1"]')
            page.get_by_role("button", name=title, exact=True).tap()
            panel.get_by_text("掌握度 39 / 100 · 已上课 1 次", exact=True).wait_for()
            print("小学入学、授课和刷新学业回读通过，掌握度 10→39", flush=True)
        else:
            panel.get_by_text("已记录申请", exact=False).wait_for()
            view = request.get(url + SCHOOL).json()["view"]
            assert view["own"] is None
            assert view["activity"] == {"enrolled": 1, "waitlisted": 1}
            print("第二名隔离学生从原校门到教务台申请，学位满额并记录待学位", flush=True)
        assert not problems, problems
        context.close()


def check_infill(browser, url):
    places = [
        ("云埠市社区幼儿园", "road-890980559", 8940090, 7699664, "座位 8"),
        ("云埠市社会福利服务站", "road-891063874", 8939300, 7700384, "座位 4"),
        ("澄岭市职业学校", "road-1057518358", 6653660, 9138784, "实训位 4"),
        ("澄岭市社区医院", "road-1057435038", 6652810, 9138064, "床位 2"),
        ("澄岭市养老院", "road-1057601662", 6651140, 9139504, "床位 4"),
        ("澄岭市社区诊所", "road-1057518350", 6651990, 9138784, "设备 1"),
        ("明渠市急救站", "road-1094185650", 8386570, 9455584, "设备 2"),
        ("明渠市社区养老中心", "road-1094102339", 8388210, 9454864, "座位 6"),
        ("明渠市公共安全服务中心", "road-1094268971", 8388210, 9456304, "座位 2"),
    ]
    for name, plot, x, y, capacity in places:
        context = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
        request = context.request
        assert request.get(url + "/open-world").ok
        admission = request.get(url + "/api/world/society").json()
        page, problems = open_nearby(context, url, admission, x, y)
        enter_facility(page, name, plot)
        assert page.locator("#game").get_attribute("data-g07-infill") == plot
        assert page.locator('#places [data-place="stairs"]').count() == 0
        page.locator("#action").tap()
        panel = page.get_by_role("dialog", name="公共设施信息")
        panel.get_by_role("heading", name=name).wait_for()
        panel.get_by_text(capacity, exact=False).wait_for()
        panel.get_by_role("button", name="关闭", exact=True).tap()
        if name == "澄岭市养老院":
            page.reload(wait_until="domcontentloaded")
            page.wait_for_selector(f'#game[data-location="{plot}"][data-floor="1"]')
            assert page.locator("#game").get_attribute("data-near") == "service"
        page.locator('#places [data-place="exit"]').tap()
        page.wait_for_function("game.dataset.near === 'exit' && game.dataset.route === 'idle'")
        page.locator("#action").tap()
        page.wait_for_selector('#game[data-location="street"]:not([data-floor])')
        assert not problems, problems
        print(name + "：原地图步行、进门、查看设施和退出通过", flush=True)
        context.close()


def main():
    env = {**os.environ, "CITY_NATIONAL": "1", "PORT": "0", "BIND_HOST": "127.0.0.1"}
    with subprocess.Popen(
        ["node", "tools/world63-g07-public-preview.mjs"],
        cwd=ROOT, env=env, stdout=subprocess.PIPE, text=True,
    ) as server:
        try:
            match = re.fullmatch(r"第 07 组隔离预检端口 (\d+)\n", server.stdout.readline())
            assert match, "隔离预检未启动"
            url = "http://127.0.0.1:" + match.group(1)
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(
                    executable_path=os.environ.get("CHROMIUM_PATH", "/usr/bin/chromium"),
                    args=["--no-sandbox"],
                )
                try:
                    if os.environ.get("G07_BROWSER_CASE") != "infill":
                        check_clinic(browser, url)
                        check_school(browser, url)
                    check_infill(browser, url)
                finally:
                    browser.close()
        finally:
            server.terminate()
            server.wait(timeout=10)


if __name__ == "__main__":
    main()
