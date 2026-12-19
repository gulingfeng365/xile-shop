#!/usr/bin/env python3
"""Build the isolated rail candidate from the exact R141 Worker, not a Git approximation."""
import base64
import gzip
import hashlib
import json
import pathlib
import re
import sys

root = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else __file__).resolve()
if root.is_file():
    root = root.parent
src = (root / "r141.worker.mjs").read_bytes()
p = json.loads((root / "overlay-input.json").read_text(encoding="utf-8"))
digest = lambda b: hashlib.sha256(b).hexdigest()
assert (len(src), digest(src)) == (p["baselineBytes"], p["baselineSha256"]), "R141 worker digest mismatch"
assert p["source"] == "31f316386cc834a0fe6352cd0f367b819a1ad9f9"
text = src.decode("utf-8")
start = text.index('{"' + '/open-world.html":"H4sI')
assets, count = json.JSONDecoder().raw_decode(text[start:])
server, tail = text[:start], text[start + count:]
dump = lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":"))
assert server + dump(assets) + tail == text, "R141 serialization changed; byte preservation not proven"
assert tail == ",UM=Ga(Ha(qu));export{UM as default};\n"
old_server, old_assets = server, assets.copy()
log = []

def patch(data, old, new, desc):
    assert data.count(old) == 1, f"not one exact preimage: {desc}"
    assert data.count(new) == 0, f"follow-up already present: {desc}"
    log.append((old, new, desc))
    return data.replace(old, new, 1)

helpers = p["sourceHelpers"]
assert 'function i8(e,t,n){return!t||' in server
assert r'A5=n2.filter(e=>e.mode==="\u9AD8\u94C1"||e.mode==="\u666E\u901A\u94C1\u8DEF")' in server
assert 'async function e3(e,t,n,r)' in server
assert 'visualReturnScope:y' in server and 'ordinaryIndoorReturn:b' in server
assert "xileR141RailContinuation" not in server
shim = (
    "const xileR141RailContinuation=(()=>{\n"
    "const natural=v=>Number.isSafeInteger(v)&&v>=0,trains=A5,railwayPassage=i8;\n"
    + helpers["roles"] + "\n" + helpers["fresh"] + "\n"
    "async function bindFresh(db,user,role,previous,action){\n"
    " const worldScope=await e3(db,user,role);\n"
    " const binding=freshOfficialRailJourneyBinding({formal:true,role,previous,action,worldScope});\n"
    " if(binding)Object.assign(role.railJourney,binding);\n"
    "}\nreturn {hasRailwayRoleBinding,sameRailwayRole,bindFresh};\n})();\n"
)
old_complete = (
    "function Ko(e,t){let n=e.railJourney,{line:r,from:o,to:i,until:s,departedAt:a}=n,"
    "c={line:r,from:o,to:i,arrivedAt:n.motionProtocol?t:s};"
    "n.motionProtocol&&Object.assign(c,{id:n.id,generation:n.generation}),"
    "Number.isSafeInteger(a)&&(c.departedAt=a),e.railHistory=[c,...e.railHistory??[]].slice(0,12),delete e.railJourney}"
)
new_complete = (
    "function Ko(e,t,xileR141Motion){let n=e.railJourney,{line:r,from:o,to:i,until:s,departedAt:a}=n,"
    "c={line:r,from:o,to:i,arrivedAt:n.motionProtocol?t:s};"
    "if(n.motionProtocol){Object.assign(c,{id:n.id,generation:n.generation});"
    "if(xileR141RailContinuation.hasRailwayRoleBinding(n))Object.assign(c,{cid:n.cid,worldScope:n.worldScope,confirmedMotion:xileR141Motion})}"
    "Number.isSafeInteger(a)&&(c.departedAt=a),e.railHistory=[c,...e.railHistory??[]].slice(0,12),delete e.railJourney}"
)
server = patch(server, old_complete, shim + new_complete, "append identity/motion only to bound arrival receipt")
old_call = r'r(!a5(c,e.now,i),"\u5217\u8F66\u5C1A\u672A\u5230\u7AD9"),Ko(t,e.now),[0,'
new_call = old_call.replace("Ko(t,e.now)", "Ko(t,e.now,i?.motionMs)")
server = patch(server, old_call, new_call, "pass the certified motion clock for arrival only")
act = 'if(G=k6(h,t,n,(q,I0,P2)=>{B={actor:q,amount:I0,offer:P2}},R,U,i,d,Y0,e[i2]===!0),n0&&'
before_act = (
    'const xileR141RailCommand=n.type==="railLife"&&!["lighter","matches","stock"].includes(n.op);\n'
    'const xileR141FormalRail=xileR141RailCommand&&e[i2]===!0;\n'
    'const xileR141RailRole=xileR141RailCommand?h.people[t]:null;\n'
    'const xileR141RailBefore=xileR141RailRole?.railJourney??null;\n'
    'if(xileR141RailContinuation.hasRailwayRoleBinding(xileR141RailBefore)&&'
    '(!xileR141FormalRail||!xileR141RailContinuation.sameRailwayRole('
    'xileR141RailBefore,xileR141RailRole,await e3(e.XILE_DB,t,xileR141RailRole))))'
    'throw new u0("当前角色或正式世界与原高铁行程不符。");\n'
)
after_act = 'xileR141FormalRail&&n.op==="board"&&await xileR141RailContinuation.bindFresh(e.XILE_DB,t,h.people[t],xileR141RailBefore,n),n0&&'
server = patch(server, act, before_act + act.replace('n0&&', after_act), "scope certified board/arrival inside original CAS and receipt flow")
reversed_server = server
for old, new, label in reversed(log):
    assert reversed_server.count(new) == 1, label
    reversed_server = reversed_server.replace(new, old, 1)
assert reversed_server == old_server, "backend reverse mismatch; other code changed"

changed = {}
old_tag, new_tag = p["cacheOld"], p["cacheNew"]
changed_code = {"/city2d.js", "/city2d-rail-resume.js", "/city2d-transit.js", "/city2d-online.js"}
consume = re.compile(r"((?:/)?city2d(?:-rail-resume|-transit|-online)?\.js\?v=)" + re.escape(old_tag) + r"(?![\w-])")
for name, encoded in old_assets.items():
    old_raw = gzip.decompress(base64.b64decode(encoded, validate=True))
    text = old_raw.decode("utf-8")
    if name in p["assetPatches"]:
        lines = text.split("\n")
        for offset, count, replacement in reversed(p["assetPatches"][name]):
            assert 0 <= offset <= offset + count <= len(lines)
            lines[offset:offset+count] = replacement
        updated = "\n".join(lines)
    else:
        updated = text
    if name == "/city2d-online.js":
        pre = "   onTraffic?.(result);"
        assert updated.count(pre) == 1 and '/api/world/world63/society/presence' in updated
        updated = updated.replace(pre, "   onTraffic?.(result,sample);", 1)
    updated = consume.sub(lambda m: m.group(1) + new_tag, updated)
    new_raw = updated.encode("utf-8")
    if old_raw == new_raw:
        continue
    if name not in changed_code:
        assert new_raw.decode("utf-8").replace(new_tag, old_tag) == text, name + " changed beyond import stamp"
    if name == "/city2d.js":
        for fn in ["restoreOrdinaryIndoorHall", "resolveSafeDestination", "unreachableDestinationCaption"]:
            assert fn in updated
    if name in changed_code or name.endswith(".html") or name.endswith(".js"):
        for m in re.finditer(r"""['"](?:\./|/world63-assets/)(city2d[\w-]*\.(?:m?js))(?:\?v=[a-z0-9-]+)?['"]""", updated):
            assert "/"+m.group(1) in old_assets, f"asset closure fails on {name}: {m.group(1)}"
    assets[name] = base64.b64encode(gzip.compress(new_raw, compresslevel=9, mtime=0)).decode("ascii")
    changed[name] = {"beforeSha256": digest(old_raw), "candidateSha256": digest(new_raw), "beforeGzipExact":encoded==old_assets[name]}
expected = changed_code | {"/open-world.html", "/city2d-terminal.js", "/city2d-g102-cabin.js"}
assert set(changed) == expected, (set(changed), expected)
assert all(assets[k]==old_assets[k] for k in assets if k not in changed)
candidate = (server + dump(assets) + tail).encode("utf-8")
assert digest(candidate) == p["expectedCandidateSha256"], "reproduction digest mismatch; check gzip runtime"
reverse_assets = dict(assets)
for k in changed:
    reverse_assets[k]=old_assets[k]
assert (reversed_server + dump(reverse_assets) + tail).encode("utf-8") == src, "whole R141 reverse not exact"
manifest = {
   "baseline": {"sha256":digest(src),"bytes":len(src),"version":p["baselineVersion"],"deployment":p["baselineDeployment"]},
   "candidate": {"sha256":digest(candidate),"bytes":len(candidate),"source":p["source"],"cache":new_tag},
   "backendHunks":[label for _,_,label in log],
   "unmodifiedPackedAssets":len(assets)-len(changed),
   "changedAssets":changed,
   "exactWholeWorkerReversal":True,
   "gzipImplementation":__import__("zlib").ZLIB_RUNTIME_VERSION,
   "officialBrowserAcceptance":False,
   "deployed":False}
out = root / "r141-rail31f3163.candidate.mjs"
out.write_bytes(candidate)
(root / "manifest.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
print(json.dumps(manifest,ensure_ascii=False,indent=2))
