"""Isolated DOM replay of the actual current reviewed-scene frame prefix.

Run with Chromium installed: python world63-reviewed-law-hud-browser.py
Optionally set CHROMIUM_EXECUTABLE to an existing Chromium executable.
No network connection, live account, case action or service data is used.
"""
from pathlib import Path
import json
import os
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
folder = Path(__file__).parent
m = json.loads((folder / "world63-reviewed-law-hud-current.json").read_text())
current = (ROOT / "site/city2d.js").read_text()
empty_role = json.loads((folder / "world63-reviewed-law-empty-role-current.json").read_text())
for old, new in reversed(empty_role["cityPatches"]):
    assert current.count(new) == 1
    current = current.replace(new, old)
original = current
for old, new in reversed(m["cityPatches"]):
    assert original.count(new) == 1
    original = original.replace(new, old)
law = (ROOT / "site/city2d-law.js").read_text()
law = law[law.index("export function createReviewedLawHud"):].replace("export function", "function", 1)
game = (ROOT / "site/city2d-rebuild-game.js").read_text()
game = game[game.index("function frame(options)"):game.index("  function hit(", game.index("function frame(options)"))]
test = (folder / "world63-reviewed-law-hud.test.mjs").read_text()
harness = test[test.index("const hostPrefix="):test.index("test('real current")]
with sync_playwright() as p:
    executable = os.environ.get("CHROMIUM_EXECUTABLE")
    browser = p.chromium.launch(**({"executable_path": executable} if executable else {}), headless=True)
    page = browser.new_page(viewport={"width": 320, "height": 568})
    page.route("**/*", lambda route: route.abort())
    page.set_content('<div hidden id="wantedHud" aria-label="通缉星级"></div><output hidden id="orderStatus"></output>')
    data = page.evaluate(
        r"""({current,original,law,game,harness})=>{
          const run=new Function('current','original','ownerFrame',law+'\n'+harness+`
            const realNodes={wantedHud:document.getElementById('wantedHud'),orderStatus:document.getElementById('orderStatus')};
            const a=newFixture(realNodes);a.snapshot=overview(caseFile('dispatch',3));
            host(original,a)(16);
            const old=hud(a);
            const f=host(current,a);f(32);const active=hud(a);
            a.read='transient';a.snapshot=null;f(48);const unknown=hud(a);
            a.read='confirmed';a.snapshot=overview(undefined);f(56);const stillUnknown=hud(a);
            a.snapshot=overview(caseFile('dispatch',3));f(64);const restored=hud(a);
            a.snapshot=overview({});f(80);const complete=hud(a);
            a.snapshot=overview(caseFile('dispatch',4));f(96);
            a.scope=roleB;a.expected=roleB;a.snapshot=overview(undefined,roleB,'isolated-person-B');f(112);const fresh=hud(a);
            const visible=(id)=>!document.getElementById(id).hidden&&getComputedStyle(document.getElementById(id)).display!=='none';
            return {old,active,unknown,stillUnknown,restored,complete,fresh,finalVisible:[visible('wantedHud'),visible('orderStatus')],floorFrames:a.floorFrames,legacyUpdates:a.legacyUpdates};
          `);
          return run(current,original,game);
        }""",
        {"current": current, "original": original, "law": law, "game": game, "harness": harness},
    )
    assert data["old"] == [True, "", True, ""]
    assert data["active"] == [False, "★★★☆☆", False, "游戏内通缉 3 星 · 已登记"]
    assert data["unknown"] == [True, "", False, "本人案件状态待核验"]
    assert data["stillUnknown"] == data["unknown"]
    assert data["restored"] == data["active"]
    assert data["complete"] == [True, "", False, "本人当前无在办通缉，既有记录保留"]
    assert data["fresh"] == [True, "", True, ""]
    assert data["finalVisible"] == [False, False]
    assert data["legacyUpdates"] == 0 and data["floorFrames"] == 7
    print(json.dumps({"chromium": browser.version, "viewport": [320, 568], **data}, ensure_ascii=False))
    browser.close()
