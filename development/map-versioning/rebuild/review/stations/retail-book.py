"""Reconcile national store addresses, facility plans and residential routes."""
import json
import sys
import zipfile
from collections import Counter, defaultdict
from pathlib import Path

import openpyxl
import xlsxwriter

source, dest = map(Path, sys.argv[1:])
if dest.exists() or not __debug__:
    raise RuntimeError("Use a new file and run with assertions enabled")
report = json.loads(source.read_text(encoding="utf8"))
rows, total = report["rows"], report["total"]
labels = [r["label"] for r in sorted(report["totals"].values(), key=lambda t: -t["stores"])]
assert len(labels) == 5 and len(rows) == total["stores"] == len({r[7] for r in rows})
assert report["matchingAddresses"] and report["pin"]["unitsPerMetre"] == 24
assert all(r[11] == sum(r[12:15]) and ((r[10] > 0) ^ (r[17] > 0)) for r in rows)


def counts(group):
    c = Counter(r[5] for r in group)
    return [len(group), *(c[k] for k in labels), sum(bool(r[11]) for r in group),
            *(sum(r[i] for r in group) for i in (11, 12, 13, 14, 10, 17))]


def groups(n):
    grouped = defaultdict(list)
    for row in rows:
        grouped[tuple(row[:n])].append(row)
    return [[*k, *counts(group)] for k, group in sorted(grouped.items(), key=lambda q: (-len(q[1]), q[0]))]


areas = ["州", "市", "区", "区 ID"]
measures = ["零售建筑", *labels, "有住宅选用", "选用住宅栋数", "全程步行", "地铁直达", "地铁换乘", "顾客位", "市场摊位"]
entries = [areas + ["聚落", "用途", "门牌名称", "永久建筑 ID", "层数", "可用㎡", "顾客位", "选用住宅栋数", "全程步行",
                     "地铁直达", "地铁换乘", "入口 X", "入口 Y", "市场摊位"],
           [14, 15, 16, 24, 24, 17, 42, 46, 10, 13, 11, 17, 12, 12, 12, 16, 16, 13],
           sorted(rows, key=lambda r: (r[:4], r[5], -r[11], r[7]))]
tables = {}
for title, n in [("分州", 1), ("分市", 2), ("分区", 4)]:
    tables[title] = [areas[:n] + measures, entries[1][:n] + [14, 14, 12, 12, 16, 12, 16, 17, 14, 14, 14, 13, 13], groups(n)]
    assert all(sum(r[n+i] for r in tables[title][2]) == k for i, k in enumerate(counts(rows)))
tables["门牌"] = entries
assert [len(data) for _, _, data in tables.values()] == [12, 63, 296, total["stores"]]
book = xlsxwriter.Workbook(dest, {"constant_memory": True, "strings_to_urls": False, "strings_to_formulas": False})
book.set_properties({"title": "原耽国零售建筑与住宅购物去向", "author": "喜乐世界"})
novel = book.add_worksheet("全国")


def fmt(bg, ink="#173e38", size=11, bold=False, **extra):
    return book.add_format({"font_name": "Microsoft YaHei", "font_size": size, "valign": "vcenter",
                            "bg_color": bg, "font_color": ink, "bold": bold, **extra})


head = fmt("#0C3E38", "#FFFFFF", 16, True, indent=1)
subtitle = fmt("#E8F2EC", indent=1)
note = fmt("#FFF0DD", "#88421A", indent=1)
header = fmt("#176859", "#FFFFFF", 10, True, align="center")
cells = [{mask: fmt(color, num_format=mask, indent=1) for mask in ["General", "#,##0", "#,##0.00"]}
         for color in ["#FFFFFF", "#F0F6F2"]]
bold = fmt("#E6F1EB", "#0C473D", 11, True, num_format="#,##0", indent=1)
novel.hide_gridlines(2)
novel.set_tab_color("#EB782F")
novel.set_column(0, 0, 20)
novel.set_column(1, 8, 17)
novel.set_row(0, 45)
novel.merge_range(0, 0, 0, 8, "全国购物地点    /    {:,} 处零售建筑".format(total["stores"]), head)
novel.set_row(1, 30)
novel.merge_range(1, 0, 1, 8, "12 州   ·   63 市   ·   296 区      每个永久建筑 ID 只计一次。商场按栋计，市场按处计。", subtitle)
novel.set_row(3, 26)
novel.write_row(3, 0, ["类别", "零售建筑", "顾客位", "市场摊位", "有住宅选用", "选用住宅栋数", "全程步行", "地铁直达", "地铁换乘"], header)
for i, label in enumerate(labels + ["合计"], 4):
    q = total if label == "合计" else next(k for k in report["totals"].values() if k["label"] == label)
    novel.set_row(i, 25)
    novel.write_row(i, 0, [label, q["stores"], q["places"], q["stalls"], q["assigned"],
                           q["walk"] + q["direct"] + q["change"], q["walk"], q["direct"], q["change"]],
                    bold if label == "合计" else cells[i % 2]["#,##0"])
notes = [
    "在「分州」「分市」「分区」按地域查数量。在「门牌」复制永久建筑 ID，可在同版离线地图中定位入口。",
    "购物路径按每栋住宅选一个目的地汇总。乘车统计包含从家步行到车站和出站后步行到店的路程。",
    "有住宅选用表示至少一栋住宅的规划购物路线终到此处。未分配住宅的店也可能服务其他客群。",
    "顾客位和市场摊位是设计容量。商场内部独立店数、开业状态、实际客流及利润均未统计。",
    "新旧地图上的门牌、用途、入口坐标和容量已逐一比对。入口坐标使用游戏单位，每米 24 单位。",
    "地图修订    " + report["pin"]["revision"],
    "清单校验    " + report["pin"]["manifestDigest"],
]
for i, line in enumerate(notes, 11):
    novel.set_row(i, 28)
    novel.merge_range(i, 0, i, 8, line, note if i == 14 else subtitle)
novel.set_landscape()
novel.fit_to_pages(1, 1)
for name, (columns, widths, data) in tables.items():
    assert len(columns) == len(widths)
    page = book.add_worksheet(name)
    page.set_tab_color("#146D59")
    page.hide_gridlines(2)
    page.set_landscape()
    page.fit_to_pages(1, 0)
    page.repeat_rows(0, 2)
    page.freeze_panes(3, 3 if name == "门牌" else (1 if name == "分州" else 2))
    page.set_zoom(85)
    page.set_row(0, 36)
    page.merge_range(0, 0, 0, len(columns)-1, f"全国购物地点    /    {name}    ·    {len(data):,} 条", head)
    page.set_row(1, 25)
    page.merge_range(1, 0, 1, len(columns)-1, notes[0] if name == "门牌" else notes[1], subtitle)
    for i, width in enumerate(widths):
        page.set_column(i, i, width)
    page.set_row(2, 26)
    page.write_row(2, 0, columns, header)
    for j, row in enumerate(data, 3):
        assert len(row) == len(columns)
        page.set_row(j, 20)
        for i, value in enumerate(row):
            mask = "General" if isinstance(value, str) else "#,##0.00" if columns[i] in ("可用㎡", "入口 X", "入口 Y") else "#,##0"
            page.write(j, i, value, cells[j % 2][mask])
    page.autofilter(2, 0, len(data)+2, len(columns)-1)
book.close()

with zipfile.ZipFile(dest) as zf:
    assert zf.testzip() is None and not any("externalLinks" in k for k in zf.namelist())
file = openpyxl.load_workbook(dest, read_only=True, data_only=True)
assert file.sheetnames == ["全国", *tables.keys()]
assert file["全国"]["B10"].value == total["stores"]
for name, (cols, widths, data) in tables.items():
    seq = file[name].iter_rows(min_row=3, values_only=True)
    assert list(next(seq)) == cols
    for actual, expected in zip(seq, data, strict=True):
        assert list(actual) == expected
file.close()
print(json.dumps({"pin": report["pin"], "tables": len(tables) + 1, "stores": total["stores"],
                  "assigned": total["assigned"], "matched": True, "bytes": dest.stat().st_size}))
