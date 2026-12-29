"""Read back the exported full workbook against the independent national receipts."""
import json
import sys
import zipfile
from collections import Counter
from math import isclose
from pathlib import Path

import openpyxl

evidence = Path(sys.argv[2]) if len(sys.argv)>2 else Path(__file__).with_name("evidence")
pin = json.loads((evidence / "pin.json").read_text(encoding="utf8"))


def report(key):
    doc = json.loads((evidence / (key + ".json")).read_text(encoding="utf8"))
    if "pin" in doc:
        assert doc["pin"] == pin, key
    else:
        assert doc["revision"] == pin["revision"], key
    return doc


def close(x, y):
    assert isclose(x, y, rel_tol=1e-10, abs_tol=1e-8), (x, y)


def counts(rows, keys):
    return [rows[k] for k in keys.split()]


if not __debug__:
    raise RuntimeError("the workbook check requires enabled assertions")
path = Path(sys.argv[1])
with zipfile.ZipFile(path) as z:
    assert z.testzip() is None
    assert not any("externalLinks" in n for n in z.namelist())
workbook = openpyxl.load_workbook(path, read_only=True, data_only=True)
geo = report("geometry")
homes = report("housing")
runtime = report("metro")["stats"]
rail = report("services-national")
changes = report("interchanges")
district_ids = [d["id"] for d in rail["districts"]]
assert len(set(district_ids)) == 296
sheets = ["全国总览", "分区住宅", "分区设施", "土地与路网", "家庭分组", "购物接驳", "住宅户型",
          "设施类型", "地铁线路", "地铁站口", "换乘明细"]
assert workbook.sheetnames == sheets
overview = {x for row in workbook.worksheets[0].values for x in row if isinstance(x, str)}
assert any(pin["manifestDigest"] in x for x in overview)
assert all(any(title in t for t in overview) for title in sheets[1:])
verified = {}
timing, gates = {}, {}
for sheet in workbook.worksheets[1:]:
    name = sheet.title
    rows = list(sheet.values)
    values, summary = rows[4:], rows[2]
    assert values and all(len(row) == len(rows[3]) for row in values)
    totals = [(i, n) for i, n in enumerate(summary) if isinstance(n, (int, float))]
    for i, n in totals:
        close(sum(q[i] or 0 for q in values), n)
    if name in ("分区住宅", "分区设施", "土地与路网", "购物接驳"):
        assert [r[3] for r in values] == district_ids
    if name == "分区住宅":
        h = homes["paired"]
        assert summary[4:9] == (h["people"], h["households"], h["units"], geo["housing"]["bedPlaces"], h["buildings"])
        assert all(r[5] + r[9] + r[10] == r[6] and sum(r[12:]) == r[8] for r in values)
    elif name == "分区设施":
        key = "buildings schoolSeats hospitalBeds factoryStations mallCustomerPlaces officeWorkstations"
        assert [summary[i] for i in (4, 5, 6, 9, 11, 13)] == counts(geo["services"], key)
    elif name == "土地与路网":
        assert list(summary[4:8]) == counts(geo, "settlements blocks parcels parking")
        for i, key in enumerate(("streetBlocks", "footprints", "gross", "usable", "walkable"), 8):
            close(summary[i] * 1e6, geo["areaM2"][key])
        close(summary[16] * 1000, runtime["trackM"])
        assert list(summary[13:16]) == counts(runtime, "lines physicalStations vehicles")
        assert list(summary[17:22]) == counts(geo["streets"], "settlementRoads settlementBridges passages extraBlocks extraBuildings")
    elif name == "家庭分组":
        assert Counter(q[3] for q in values) == Counter({k: 12 for k in district_ids})
        assert all(sum(q[6:10]) == q[10] and sum(n * k for k, n in enumerate(q[6:10], 1)) == q[11] for q in values)
        for key, area in [("urban", "城镇"), ("rural", "乡村")]:
            for rank, grade in enumerate(["低收入", "中低收入", "中等收入", "中高收入", "高收入", "极高收入"]):
                groups = [r for r in values if r[4] == area and r[5] == grade]
                assert [sum(r[i] for r in groups) for i in range(6, 10)] == homes["byIncomeAndSize"][key][rank]
    elif name == "购物接驳":
        keys = "homes units walk rail transfer passage pending"
        assert list(summary[4:11]) == counts(rail["stats"], keys)
        for row, ref in zip(values, rail["districts"], strict=True):
            assert list(row[4:11]) == counts(ref["total"], keys)
            for pos, k in enumerate(["maxWalkM", "maxEntryM", "maxExitM", "maxChangeM"], 11):
                close(row[pos] or 0, ref["total"][k])
    elif name == "住宅户型":
        assert all(r[6] * r[5] == r[7] for r in values)
        assert sum(r[7] for r in values) == homes["paired"]["units"]
    elif name == "设施类型":
        assert all(r[2] * r[3] == r[4] for r in values)
        assert sum(r[3] for r in values) == geo["services"]["buildings"]
    elif name == "地铁线路":
        timing = {r[6]: r for r in values}
        assert len(timing) == len(values) == runtime["lines"]
        assert all(r[19] > 0 and r[20] > 0 and r[15] > r[19] + r[20] for r in values)
        close(max(max(r[19:21]) for r in values) * 1000, runtime["maxRideMs"])
        close(min(r[14] for r in values) * 1000, runtime["minHeadwayMs"])
        close(max(r[14] for r in values) * 1000, runtime["maxHeadwayMs"])
        assert sum(r[17] == "共轨" for r in values) == runtime["singleTracks"]
        assert sum(r[18] == "海底" for r in values) == runtime["undersea"]
    elif name == "地铁站口":
        assert set(r[4] for r in values) == set(timing)
        assert len(set(r[9] for r in values)) == runtime["stations"]
        assert len(set(r[8] for r in values)) == runtime["physicalStations"]
        assert len(set(r[11] for r in values)) == runtime["publicEntrances"]
        gates = {(r[4], r[19]): r for r in values}
        assert len(gates) == len(values) == runtime["entrances"]
        assert all(r[18] for r in values)
    elif name == "换乘明细":
        trips = {q["id"]: q for q in changes["journeys"]}
        assert len(values) == changes["directions"]
        assert Counter((r[5], r[4]) for r in values) == Counter((k, x) for k in trips for x in ("去程", "回程"))
        assert sum(r[11].endswith("跨地块") for r in values) == changes["alternatePlots"] * 2
        assert sum(r[11].startswith("站内通道") for r in values) == changes.get("internalDirections", 0)
        for r in values:
            witness = trips[r[5]]
            q = witness["out" if r[4] == "去程" else "back"]
            assert witness["target"] == r[6] and witness["district"] == r[3]
            assert list(r[12:15]) == q["metres"]
            calls = [gates[line, k] for line, a, b in q["legs"] for k in (a, b)]
            assert [c[18] for c in calls] == list(r[7:11])
            assert (calls[1][12] != calls[2][12]) == r[11].endswith("跨地块")
            assert q.get("internal", False) == r[11].startswith("站内通道")
            for i, (line, a, b) in enumerate(q["legs"]):
                assert r[17+i] == line
                if "rideMs" in q:
                    close(r[15+i], q["rideMs"][i] / 1000)
                if timing[line][9] == 2:
                    close(r[15+i], timing[line][19 if gates[line, a][6] == 1 else 20])
        close(max(r[13] for r in values), changes["maxChangeM"])
    verified[name] = {"rows": len(values), "subtotals": len(totals)}
workbook.close()
print(json.dumps({"pin": pin, "sheets": len(sheets), "detail": verified}, ensure_ascii=False, indent=2))
