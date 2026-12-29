"""Build the optional, filterable design workbook from review/tables.mjs."""
import json
import sys
from collections import Counter
from pathlib import Path

import xlsxwriter
from xlsxwriter.utility import xl_col_to_name


source, output, *proofs = map(Path, sys.argv[1:])
if len(proofs) > 2:
    raise ValueError("expected TABLES NEW_WORKBOOK [NATIONAL_SERVICES [INTERCHANGES]]")
if output.exists():
    raise FileExistsError(output)
data = json.loads(source.read_text(encoding="utf8"))
totals = data["summary"]
pin = data["pin"]
if pin["world"] != "YD" or pin["unitsPerMetre"] != 24 or totals["districts"] != 296:
    raise ValueError("expected the complete YD candidate")
book = xlsxwriter.Workbook(output, {"strings_to_formulas": False, "strings_to_urls": False})
book.set_properties({"title": "原耽国全国地图 · 分区与地铁", "author": "全国地图组"})
ink, forest, sea, warm = "#173D36", "#105447", "#1C7667", "#A55F16"
mist, pale, white = "#EDF6F1", "#F5F8F7", "#FFFFFF"
integer, area, precise = "#,##0", "#,##0.00", "#,##0.000"


def fmt(**opts):
    return book.add_format(dict(font_name="Microsoft YaHei", font_size=10, font_color=ink,
                                valign="vcenter") | opts)


title = fmt(font_color=white, font_size=16, bold=True, bg_color=ink, indent=1)
subtitle = fmt(font_color=forest, bg_color=mist, indent=1)
labels = fmt(font_color=white, bg_color=forest, bold=True, text_wrap=True, align="center")
home_link = fmt(bg_color="#FFCE76", font_color=ink, bold=True, align="center")
total_text = fmt(bg_color="#FFECC9", font_color=ink, bold=True, align="center")
total_number = {code: fmt(bg_color="#FFECC9", font_color=ink, bold=True, num_format=code)
                for code in (integer, area, precise)}
num_style = {(z, code): fmt(bg_color=z, num_format=code) for z in (pale, white)
             for code in (integer, area, precise)}
text_style = {z: fmt(bg_color=z, indent=1) for z in (pale, white)}
key_style = {z: fmt(bg_color=z, font_name="Consolas", font_color=sea) for z in (pale, white)}
note_style = fmt(font_color="#405D55", bg_color=pale, text_wrap=True, indent=1)
sheet_link = fmt(bg_color=mist, font_color=forest, bold=True, indent=1, underline=True)
score = fmt(font_size=16, font_color=forest, bold=True, num_format=integer, align="center", bg_color=mist)
caption = fmt(font_color=white, bg_color=sea, bold=True, align="center")
overview = book.add_worksheet("全国总览")
entries = []


def sheet(name, note, headings, widths, rows, *, decimal=(), exact=(), sums=(), bars=(), fixed=4):
    """One row per object. SUBTOTAL ignores filtered rows. Preserve numeric values."""
    assert len(headings) == len(widths) and rows
    ws = book.add_worksheet(name)
    entries.append((name, note))
    ws.hide_gridlines(2)
    ws.set_tab_color(sea)
    ws.set_zoom(85)
    ws.set_landscape()
    ws.set_paper(8)
    ws.fit_to_pages(1, 0)
    ws.repeat_rows(0, 3)
    ws.set_footer("&L原耽国 · 全国版　" + name + "&R&P / &N")
    for col, width in enumerate(widths):
        ws.set_column(col, col, width)
    for r, h in enumerate([34, 28, 25, 34]):
        ws.set_row(r, h)
    ws.set_default_row(21)
    ws.write_url(0, 0, "internal:全国总览!A1", home_link, "返回总览")
    last = len(headings) - 1
    ws.merge_range(0, 1, 0, last, name + "     /     全国分区表     ·     " + format(len(rows), ",") + " 行", title)
    ws.merge_range(1, 0, 1, last, note, subtitle)
    ws.write(2, 0, "筛选小计", total_text)
    numeric = [precise if j in exact else area if j in decimal else integer for j in range(last + 1)]
    for j, text in enumerate(headings):
        ws.write(3, j, text, labels)
        if j in sums:
            c = xl_col_to_name(j)
            subtotal = sum(row[j] or 0 for row in rows)
            ws.write_formula(2, j, f"=SUBTOTAL(109,{c}5:{c}{len(rows)+4})", total_number[numeric[j]], subtotal)
        elif j:
            ws.write_blank(2, j, None, total_text)
    for i, row in enumerate(rows, 4):
        assert len(row) == len(widths), (name, row)
        z = pale if i % 2 else white
        for j, value in enumerate(row):
            if isinstance(value, (float, int)):
                ws.write_number(i, j, value, num_style[z, numeric[j]])
            elif value is None:
                ws.write_blank(i, j, None, text_style[z])
            else:
                ws.write_string(i, j, value, (key_style if "ID" in headings[j] else text_style)[z])
    end = len(rows) + 3
    for col in bars:
        ws.conditional_format(4, col, end, col, {"type": "data_bar", "bar_color": "#9AD4C4"})
    ws.autofilter(3, 0, end, last)
    ws.freeze_panes(4, fixed)


regions = ["州", "市", "区", "区 ID"]
size = [14, 15, 16, 22]
population, service, ground = [], [], []
for d in data["districts"]:
    h, s, r = d["h"], d["s"], d["r"]
    row = d["area"]
    population.append(row + [h["people"], h["households"], h["units"], h["bedPlaces"], h["buildings"],
                            h["vacancies"] - h["retainedSurplus"], h["retainedSurplus"], h["legacyNumbers"],
                            h["byType"].get("detached", 0), h["byType"].get("lowrise", 0), h["byType"].get("midrise", 0),
                            h["byType"].get("tower", 0)])
    service.append(row + [s[k] for k in ["buildings", "schoolSeats", "hospitalBeds", "bedDemand", "clinicVisitsDay",
                                         "factoryStations", "manufacturingSlots", "mallCustomerPlaces", "mallDemand",
                                         "officeWorkstations", "officeDemand"]])
    ground.append(row + [d["settlements"], r["blocks"], r["buildings"], r["parking"], r["landM2"]/1e6,
                         (h["footprintM2"]+s["footprintM2"])/1e6, (h["grossM2"]+s["grossM2"])/1e6,
                         (h["usableM2"]+s["usableM2"])/1e6, (h["walkableM2"]+s["walkableM2"])/1e6,
                         r["metroLines"], d["physicalStations"], d["trains"], r["railLengthM"]/1000,
                         r.get("settlementRoads", 0), r.get("settlementBridges", 0), r.get("passages", 0),
                         r["extraBlocks"], r["extraBuildings"], r["extraAreaM2"]/10000, r["shoppingDoors"]])
sheet("分区住宅", "套数等于模型家庭、预留套数和保留余量之和。原房号是保留的历史住宅键，不能据此推断产权。",
      regions + ["模型人口", "家庭数", "住房套数", "床位", "住宅栋数", "预留套数", "保留余量", "原房号", "独立宅", "低层", "多层", "高层"],
      size + [15]*12, population, sums=range(4, 16), bars=[4, 6])
sheet("分区设施", "设计容量按用途分列。生产工位按两班制核算，同一工位可支持两个轮班岗位。经营情况和实际录用人数未知。",
      regions + ["非住宅栋数", "学位", "病床", "病床需求", "诊所人次/日", "生产工位", "两班岗位需求", "商场顾客位",
                 "商场位需求", "办公工位", "办公位需求"],
      size + [16]*11, service, sums=range(4, 15), bars=[5, 6])
sheet("土地与路网", "面积单位为平方公里，外扩占地另以公顷列出。路段与桥按聚落接通工程计。车站按实体去重，铺轨长度含独立回程轨道。",
      regions + ["聚落", "街区", "建筑栋数", "车位", "街区占地", "建筑占地", "总楼面", "房间可用", "角色可走", "地铁线路",
                 "实体车站", "列车", "铺轨 km", "接通路段", "桥及引道", "步行通道", "外扩街区", "外扩楼栋", "外扩 ha", "购物线门牌"],
      size + [15]*20, ground, exact=[8, 9, 10, 11, 12, 16, 22], sums=range(4, 24), bars=[7, 16])
sheet("家庭分组", "每区按城镇和乡村、六档收入及 1 至 4 人家庭分组。各栏为估算户数，合计同时满足 C38 的户数和人数约束。",
      regions + ["区域", "收入组", "1 人户", "2 人户", "3 人户", "4 人户", "合计户数", "对应人数"],
      size + [13, 16] + [15]*6, data["cohorts"], sums=range(6, 12), bars=[10])

if proofs:
    rail = json.loads(proofs[0].read_text(encoding="utf8"))
    if rail["pin"] != pin or rail["scope"] != "all-residential-doors" or not rail["ok"]:
        raise ValueError("incomplete or mismatched shopping audit")
    by_id = {d["id"]: d["total"] for d in rail["districts"]}
    if len(by_id) != len(rail["districts"]) or len(by_id) != totals["districts"]:
        raise ValueError("missing or repeated shopping district")
    coverage = []
    for d in data["districts"]:
        q = by_id[d["area"][3]]
        if (q["homes"] != d["h"]["buildings"] or q["units"] != d["h"]["units"]
                or q["pending"] or q["walk"] + q["rail"] != q["homes"]):
            raise ValueError("inconsistent door count")
        coverage.append(d["area"] + [q[k] for k in ("homes", "units", "walk", "rail", "transfer", "passage", "pending")]
                        + [q[field] if q[kind] else None for field, kind in (
                            ("maxWalkM", "walk"), ("maxEntryM", "rail"), ("maxExitM", "rail"), ("maxChangeM", "transfer"))])
    sheet("购物接驳", "步行和地铁按住宅楼栋计，换乘及通道为其中子集。每段接驳上限 800 米，乘车距离另计。没有对应行程时距离留空。",
          regions + ["住宅门牌", "住房套数", "直接步行", "有地铁接驳", "其中换乘", "经过通道", "待核门牌",
                     "最长步行 m", "最长进站 m", "最长出站 m", "最长换乘 m"],
          size + [16]*11, coverage, exact=range(11, 15), sums=range(4, 11), bars=[6, 7])

types = {"detached": "独立住宅", "lowrise": "低层住宅", "midrise": "多层公寓", "tower": "高层公寓"}
residential, facilities = [], []
for item in data["templates"]:
    p, n = item["spec"], item["buildings"]
    w, depth = p["frontage"]/24, p["depth"]/24
    space = [w, depth, w*depth, p["levels"], p["grossM2"], p["usableM2"], p["freeM2"], p["walkableM2"]]
    if p["kind"] == "housing":
        residential.append([types[p["type"]], data["grades"][p["grade"]], p["householdSize"], p["bedsPerUnit"],
                            p["unitM2"], p["units"], n, n*p["units"]] + space)
    else:
        c = p["capacity"]
        facilities.append([p["label"], c["label"], c["amount"], n, n*c["amount"], p["workstations"], p["beds"],
                           p["programLevels"]] + space)
areas = ["正面宽 m", "进深 m", "占地 ㎡", "楼层", "总楼面 ㎡", "可用 ㎡", "净空 ㎡", "可走 ㎡"]
measures = [8, 9, 10, 12, 13, 14, 15]
sheet("住宅户型", "每行是一种住宅设计。面宽和进深按正门方向计算，面积按单栋计。收入组是设计依据，现有住房可向更大户型匹配。",
      ["住宅类型", "设计收入组", "目标户人数", "户均床位", "套内 ㎡", "每栋套数", "采用栋数", "合计套数"] + areas,
      [17, 16, 15, 15, 15, 15, 15, 15] + [15]*8, sorted(residential), decimal=[4]+measures, sums=[6, 7], bars=[4], fixed=2)
sheet("设施类型", "容量只可在单位相同时相加。本页不混算不同单位。面积与容量、工位和床位按单栋计，空白表示该字段未提供。",
      ["用途", "容量单位", "每栋容量", "采用栋数", "该设计总容量", "工位", "床位", "使用层数"] + areas,
      [26, 18, 16, 15, 18, 12, 12, 13] + [15]*8, sorted(facilities, key=lambda row: (row[0],row[1],row[2],row[8])),
      decimal=measures, sums=[3], fixed=2)
sheet("地铁线路", "复制线路 ID 到离线地图定位。车程按首末站计，进出站和候车另计。运行周期含折返和停站。共轨只计一次铺轨。",
      regions + ["用途", "线路名称", "线路 ID", "起点站", "终点站", "停站数", "去程 km", "回程 km", "铺轨 km", "配车数", "间隔 秒", "运行周期 秒",
                 "埋深 m", "去回程", "海底段", "去程车程 秒", "回程车程 秒"],
      size + [15, 49, 48, 36, 36, 12, 16, 16, 16, 12, 15, 17, 12, 12, 12, 17, 17], data["lines"],
      exact=[10, 11, 12, 14, 15, 19, 20], sums=[9, 10, 11, 12, 13], bars=[10, 19], fixed=3)
sheet("地铁站口", "每行对应一条线路、一个停站及入口。换乘站在各线分别列出，按实体站 ID 和入口 ID 去重。坐标向东、向南为正，每米 24 单位。",
      regions + ["线路 ID", "线路名称", "站序", "站名", "实体站 ID", "线路停站 ID", "站口类型", "入口 ID", "临近地块 ID",
                 "站口 X", "站口 Y", "站台 X", "站台 Y", "埋深 m", "站口名称", "线路入口 ID"],
      size + [48, 48, 11, 36, 46, 48, 14, 48, 42] + [19]*4 + [11, 42, 52], data["entrances"],
      decimal=range(13, 17), fixed=3)
if len(proofs) == 2:
    audit = json.loads(proofs[1].read_text(encoding="utf8"))
    if audit["pin"] != pin or audit["scope"] != "shopping-interchanges" or audit["writes"]:
        raise ValueError("wrong interchange audit")
    lines = {row[6]: row for row in data["lines"]}
    gates = {(row[4], row[19]): row for row in data["entrances"]}
    interchanges = []
    homes = Counter()
    different, secondary = set(), set()
    for trip in audit["journeys"]:
        homes[trip["district"]] += 1
        for key, direction in (("out", "去程"), ("back", "回程")):
            plan = trip[key]
            calls, rides, ids = [], [], []
            for line_id, a, b in plan["legs"]:
                src, dest = gates[line_id, a], gates[line_id, b]
                track = lines[line_id]
                if track[3] != trip["district"] or not (0 < src[6] <= track[9] and 0 < dest[6] <= track[9]) or src[6] == dest[6]:
                    raise ValueError("invalid station pair " + line_id)
                if track[9] != 2 and "rideMs" not in plan:
                    raise ValueError("missing through journey time " + line_id)
                calls.extend([src, dest])
                ids.append(line_id)
                elapsed = plan["rideMs"][len(rides)] / 1000 if "rideMs" in plan else track[19 if src[6] == 1 else 20]
                assert elapsed > 0
                rides.append(elapsed)
            if len(calls) != 4 or any(not 0 <= n <= 800 for n in plan["metres"]):
                raise ValueError("unverified connection")
            cross = calls[1][12] != calls[2][12]
            if cross:
                different.add(trip["id"])
            if any(r[10] == "附加口" for r in calls):
                secondary.add(trip["id"])
            interchanges.append(calls[0][:4] + [direction, trip["id"], trip["target"]] +
                                [r[18] for r in calls] + [("站内通道" if plan.get("internal") else "出站步行") +
                                                          (" · 跨地块" if cross else " · 同地块")] +
                                plan["metres"] + rides + ids)
    assert all(homes[k] == t["transfer"] for k, t in by_id.items())
    assert audit["homes"] == len({q[5] for q in interchanges}) == rail["stats"]["transfer"]
    assert len(interchanges) == audit["directions"] == 2 * audit["homes"]
    assert len(different) == audit["alternatePlots"] and len(secondary) == audit["secondary"]
    sheet("换乘明细", "每个住宅门牌分列去回程。站内换乘的两个交接点沿用所连站口的编号，乘客无需出站。距离含升降和通道，候车另计。",
          regions + ["方向", "住宅门牌 ID", "商店门牌 ID", "第一程进站口", "第一程换乘点", "第二程换乘点", "第二程出站口",
                     "换乘方式及位置", "起点接驳 m", "换乘 m", "终点接驳 m", "第一程 秒", "第二程 秒", "第一程线路 ID", "第二程线路 ID"],
          size + [11, 40, 40] + [39]*4 + [26] + [16]*5 + [42, 42], interchanges,
          exact=range(12, 17), bars=[13], fixed=3)
ws = overview
ws.hide_gridlines(2)
ws.set_tab_color(warm)
ws.set_landscape()
ws.set_paper(9)
ws.fit_to_pages(1, 1)
ws.set_zoom(90)
ws.set_column(0, 7, 17)
ws.set_row(0, 43)
ws.merge_range("A1:H1", "原耽国   /   全国地图     ·     分区与地铁", title)
ws.set_row(1, 30)
ws.merge_range("A2:H2", "全国版 · 离线查阅　　　 12 州   /   63 市   /   296 区　　　 24 游戏单位 = 1 米　　　 " + pin["revision"], subtitle)
for col, (label, value) in enumerate([
        ("住宅需求  /  户", sum(r[5] for r in population)), ("住房供给  /  套", sum(r[6] for r in population)),
        ("全部建筑  /  栋", totals["buildings"]), ("地铁线路  /  条", totals["lines"]),
        ("实体车站  /  座", totals["stations"]), ("公共站口  /  个", totals["gates"]),
        ("列车  /  列", totals["vehicles"]), ("停车位  /  个", sum(r[7] for r in ground))]):
    i, j = (col//4)*3+3, (col%4)*2
    ws.set_row(i, 25)
    ws.set_row(i+1, 31)
    ws.merge_range(i, j, i, j+1, label, caption)
    ws.merge_range(i+1, j, i+1, j+1, value, score)
ws.set_row(9, 25)
ws.merge_range(9, 0, 9, 7, "点左侧表名查看明细　 ·　工作表第 3 行会按筛选结果更新小计　 ·　空白不代表 0", labels)
for i, (name, note) in enumerate(entries, 10):
    ws.set_row(i, 35)
    ws.merge_range(i, 0, i, 1, "", sheet_link)
    ws.write_url(i, 0, f"internal:'{name}'!A1", sheet_link, "  →  " + name)
    ws.merge_range(i, 2, i, 7, note, note_style)
notes_start = 10 + len(entries)
for i, row in enumerate([
        "房间可用面积只累计功能房间。净空扣除墙体和固定家具。可走面积按半径 8 单位的角色中心计算，含可走的公共区域。",
        "模型共 2,500 万人。家庭分组为估算，床位、学位和工位为设计容量。未读取个人收入、产权、租约、车辆或玩家存档。",
        "版本清单 SHA-256    " + pin["manifestDigest"]], notes_start):
    ws.set_row(i, 29)
    ws.merge_range(i, 0, i, 7, row, subtitle if i == notes_start + 2 else note_style)
assert sum(r[6] for r in population) == sum(r[7] for r in residential)
assert sum(r[4] for r in service) == sum(r[3] for r in facilities)
assert sum(r[14] for r in ground) == totals["stations"]
assert sum(r[13] for r in data["lines"]) == totals["vehicles"]
assert len({r[11] for r in data["entrances"]}) == totals["gates"]
assert len(residential) + len(facilities) == totals["designs"]
assert Counter(r[3] for r in data["cohorts"]) == Counter({r[3]: 12 for r in population})
book.close()
print(output.name, output.stat().st_size, "bytes")
