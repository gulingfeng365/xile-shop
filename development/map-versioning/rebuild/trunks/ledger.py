"""Build an offline, searchable engineering ledger from checked game geometry."""
import json
from sys import argv
from collections import Counter, defaultdict
from pathlib import Path
import xlsxwriter

source, prior, study, target = argv[1:]
registry, history, report = (json.loads(Path(p).read_text()) for p in (source, prior, study))
summary = report["summary"]
assert summary["lines"] == registry["totals"] and summary["archive"] == history["totals"]
area = {v["id"]: v for v in report["areas"]}
lines = registry["rows"]
former = history["archive"]
bids = sorted(report["bids"], key=lambda b: (not b["efficient"], -b["kmH"]))
works = {l["id"]: l for l in lines}
stats = defaultdict(Counter)
for l in lines:
    s = stats[l["district"]]
    s["lines"] += 1
    s["two"] += l["stops"] == 2
    s["fleet"] += l["fleet"]
    s["rail"] += sum(q["measure"] for q in l["sections"])/1000
for l in former:
    s = stats[l["district"]]
    s["former"] += 1
    s["history"] += l["trackM"]/1000
    s["review"] += bool(l["fixtures"] or l["reviewM"])
for b in bids:
    stats[b["district"]]["options"] += 1
book = xlsxwriter.Workbook(target, {"strings_to_urls": False, "strings_to_formulas": False})
base = {"font_name": "Microsoft YaHei", "font_size": 10, "valign": "vcenter", "font_color": "#173E3D"}
def fmt(**kw):
    return book.add_format({**base, **kw})

title = fmt(bold=True, font_size=17, font_color="white", bg_color="#123E41", indent=1)
sub = fmt(font_size=10, bg_color="#E3F1EC", font_color="#184B4B", indent=1, text_wrap=True)
th = fmt(bold=True, font_color="#FFFFFF", bg_color="#17695E", align="center")
number = fmt(font_size=21, bold=True, font_color="#11655B", bg_color="#E8F4ED", align="center")
amber = fmt(font_size=21, bold=True, font_color="#92441E", bg_color="#FEEDD0", align="center")
cap = fmt(font_color="#245B54", bold=True, align="center")
link = fmt(font_color="#0D5E55", bold=True, underline=True, bg_color="#EFF5EF", align="center")
band = fmt(bg_color="#DCEDE7", bold=True, indent=1)
notes = fmt(indent=1, text_wrap=True)
units = {"#": "#,##0", "m": "#,##0.000", "%": "0.0%", "+": "+#,##0.0;-#,##0.0;0.0"}
cells = {(row, t): fmt(bg_color=["#FFFFFF", "#F3F8F5"][row], indent=1,
                        num_format=units.get(t, "General"), align="right" if t else "left")
         for row in (0, 1) for t in ("", *units)}
front = book.add_worksheet("读表")
prefix = [("城市", 14), ("区", 14)]
def geo(x):
    a = area[x["district"]]
    return [a["cityName"], a["name"]]

def table(name, headline, hint, spec, data, freeze=2):
    sheet = book.add_worksheet(name)
    sheet.set_tab_color("#237367")
    sheet.hide_gridlines(2)
    sheet.freeze_panes(4, freeze)
    sheet.set_zoom(85)
    sheet.set_landscape()
    sheet.repeat_rows(0, 3)
    sheet.fit_to_pages(1, 0)
    sheet.set_row(0, 36)
    sheet.set_row(1, 34)
    sheet.set_row(3, 27)
    wide = 0
    for i, (h, w, *_) in enumerate(spec):
        sheet.set_column(i, i, w)
        if wide < 146:
            right = i
            wide += w
        sheet.write(3, i, h, th)
    sheet.merge_range(0, 0, 0, right, headline, title)
    sheet.merge_range(1, 0, 1, right, hint, sub)
    sheet.write_url("A3", "internal:读表!A1", link, "‹ 读表")
    for k, row in enumerate(data, 4):
        assert len(row) == len(spec)
        sheet.set_row(k, 22)
        for i, v in enumerate(row):
            typ = spec[i][2] if len(spec[i]) == 3 else ""
            sheet.write(k, i, v, cells[k % 2, typ])
    sheet.autofilter(3, 0, k, len(spec)-1)
    sheet.set_footer("&L喜乐 · 市内轨道交通&R&P / &N")

table("分区", "296 区  /  运营及历史设施",
      "两站线包含枢纽和乡村接驳。旧线长度只代表历史测绘，不能与现役长度相加当成可用里程。", prefix + [
      ("在营线路", 14, "#"), ("两站线", 12, "#"), ("列车", 12, "#"), ("在营轨道 km", 18, "m"),
      ("旧区段", 13, "#"), ("旧轨道 km", 17, "m"), ("需查重叠", 14, "#"), ("贯通备选", 14, "#"),
      ("州", 15), ("区代码", 26)],
      ([a["cityName"], a["name"]] + [stats[k][field] for field in
        ("lines", "two", "fleet", "rail", "former", "history", "review", "options")] +
       [a["stateName"], k] for k, a in area.items()))

table("现役区段", "7,672 段  /  正线轨道",
      "区段按相邻停靠点拆分。单线折返计一股轨道，回程栏留空。署名可改，站间编号与几何摘要用来核对历史。", prefix + [
      ("线路", 44), ("起站", 28), ("终站", 28), ("埋深 m", 13, "#"), ("去程 m", 16, "m"),
      ("回程 m", 16, "m"), ("轨道合计 m", 17, "m"), ("全线列车", 13, "#"), ("班距 秒", 15, "m"),
      ("线路 ID", 52), ("站间编号", 86), ("几何摘要", 72)],
      (geo(l) + [l["name"], q["fromName"], q["toName"], q["depthM"], q["outboundM"], q["returnM"] or None,
       q["measure"], l["fleet"], l["headwayMs"]/1000, l["id"], q["id"], q["signature"]]
       for l in lines for q in l["sections"]))


def former_row(r):
    fixtures = {"shaft": "升降井", "yard": "场站", "gallery": "通廊"}
    flags = (["正线"] if r["reviewM"] else []) + [fixtures[k] for k in r["fixtures"]]
    return geo(r) + [r["name"], "原站口并入新线" if r["successor"] else "客运退出",
        "先划清共用区" if flags else "封存候选", "、".join(flags) or "未发现", r["depthM"],
        r["trackM"], r["reviewM"], r["successorName"] or "原接驳已调整", r["origin"], r["section"], r["signature"]]

table("旧区段", "2,239 段  /  历史轨迹与建议",
      "正线筛查按同层及邻近轨道 10 米范围取整段，其余设施单列。相邻竖井可能仍在服务。旧轨迹不等于已确认完好的闲置洞体。", prefix + [
      ("原线路", 44), ("客运变更", 21), ("处置建议", 19), ("邻近设施", 29), ("埋深 m", 12, "#"),
      ("原轨道 m", 16, "m"), ("正线邻近段 m", 19, "m"), ("现由哪条线服务", 52),
      ("原线路 ID", 54), ("站间编号", 86), ("原几何摘要", 72)], map(former_row, former))

table("原线贯通", "23 组  /  两端之间只补联络段",
      "保留率按建成后正线长度计算。节约为正、增加为负。时间差为步行、升降、平均候车、行车的合计差。全表均为测算，未更改运营图。", prefix + [
      ("新线拟名", 48), ("初筛", 21), ("站数", 10, "#"), ("换乘站", 11, "#"), ("保留 km", 14, "m"),
      ("新增 km", 14, "m"), ("保留率", 13, "%"), ("少配列车", 13, "#"), ("节约列车公里/时", 21, "+"),
      ("平均增加 秒", 17, "+"), ("最差增加 秒", 17, "+"), ("班距 秒", 15, "m"), ("原线一", 46),
      ("原线二", 46), ("拟线 ID", 53)],
      (geo(b)+[b["name"], "省运力，待核价" if b["efficient"] else "暂缓", b["stops"], b["changes"],
        b["keepM"]/1000, b["addM"]/1000, b["retained"], b["fleet"], b["kmH"], b["mean"],
        b["worst"], b["headway"]/1000, *b["prior"], b["line"]] for b in bids))
table("场站", "5,492 处  /  车辆停放与检修",
      "共用场站按场地计一次，服务线路全部列出。轨道和场站占地分别统计。", prefix + [
      ("类型", 18), ("埋深 m", 14, "#"), ("停放位", 14, "#"), ("检修位", 14, "#"),
      ("服务线路", 74), ("场站 ID", 65)],
      (geo(y)+["车辆段" if y["type"] == "depot" else "停车检修库", y["depthM"], y["capacity"], y["inspection"],
       "、".join(works[i]["name"] for i in y["members"]), y["id"]] for y in registry["depots"]))

front.hide_gridlines(2)
front.set_column(0, 11, 11)
front.set_zoom(88)
front.set_tab_color("#B78233")
front.set_landscape()
front.fit_to_pages(1, 1)
front.set_row(0, 52)
front.merge_range("A1:L1", "喜乐全国地铁    /    既有隧道与线路调整", title)
front.set_row(1, 38)
front.merge_range("A2:L2", "本表对照两版已发布游戏地图。先看原轨道、车站与场站，再看停用建议和贯通成本。单位为米或公里，24 游戏单位等于 1 米。", sub)
for i, (value, label) in enumerate([(5500, "现役线路"), ("30,785.73", "现役轨道公里"), ("2,239", "待辨认旧区段"), (558, "未见设施重叠")]):
    front.merge_range(3, 3*i, 4, 3*i+2, value, number if i < 2 else amber)
    front.merge_range(5, 3*i, 5, 3*i+2, label, cap)
for i, sheet in enumerate(("分区", "现役区段", "旧区段", "原线贯通", "场站")):
    front.merge_range(7, i*2, 7, i*2+1, "", link)
    front.write_url(7, i*2, "internal:"+sheet+"!A1", link, sheet+"  ›")
front.set_row(7, 29)
for i, (h, note) in enumerate([
    ("01    哪些设施仍在使用", "当前正线按去程累计 15,404.74 公里。双向轨道各计一股，单线折返只计一股。此处不计车辆段股道，也不把共用站口算作独立车站。"),
    ("02    旧隧道如何处理", "2,158 条旧线的站口已并入新线。另有 81 条退出客运。按深度、轨迹、竖井、通廊及场站范围筛查，1,681 段需要先划清现役边界。另 558 段可做封存评估，暂不开放通行。"),
    ("03    何时考虑复用", "优先保留能服务正线、调车和应急的设施。其余旧段保留原坐标和编号。待完成结构、排水、通风、疏散及检修成本核定，再决定复运、改造或继续封存。"),
    ("04    哪些线值得接长", "23 组连通方案保留整段原轨道。14 组能减少列车公里且不增配车，需新增 64.85 公里轨道。仍须比较建设和维护费用、实际客流、乘客时间与地面接驳。"),
    ("05    数据边界", "未将住宅人口折算为售票记录。未核定的工程不产生游戏支出。轨迹完全重合才算沿用，近距离轨道只作为复查线索。现役地图 05f56dbbb7a3b6f9ac5af2f9，上版 abaac880d253f4eb34be3271。")]):
    j = 9+i*3
    front.set_row(j, 22)
    front.set_row(j+1, 40)
    front.merge_range(j, 0, j, 11, h, band)
    front.merge_range(j+1, 0, j+1, 11, note, notes)
book.close()
