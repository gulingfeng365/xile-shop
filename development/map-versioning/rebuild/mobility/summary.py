"""Build and independently re-read the in-game intercity service comparison."""
import sys
import json
from pathlib import Path
from collections import Counter
from hashlib import sha256
from zipfile import ZipFile

import xlsxwriter
from openpyxl import load_workbook

src, dst = map(Path, sys.argv[1:])
data = json.loads(src.read_text())
meta = data["meta"]
w = xlsxwriter.Workbook(dst, {"strings_to_urls": False, "strings_to_formulas": False})
w.set_properties({"title": "原耽国 · 枢纽接驳与城际票价测算", "author": "喜乐交通"})
navy, ink, muted = "#102C40", "#163649", "#4A6776"
teal, gold, blue = "#087874", "#9B5210", "#1C5D9C"
fmt = lambda **kw: w.add_format({"font_name": "Microsoft YaHei", "font_size": 10, "valign": "vcenter", **kw})
banner = fmt(font_size=17, bold=True, font_color="#FFFFFF", bg_color=navy, indent=1)
subtitle = fmt(font_size=10, font_color="#E0F2F4", bg_color="#1E485E", indent=1, text_wrap=True)
caption = fmt(font_color="#FFFFFF", bg_color=teal, bold=True, indent=1)
minor = fmt(bold=True, font_color="#FFFFFF", bg_color="#375975", indent=1)
key = fmt(font_color=teal, bg_color="#E4F3F0", bold=True, indent=1)
headline = fmt(font_size=19, bold=True, font_color=ink, bg_color="#EEF5F8", align="center")
detail = fmt(font_color=ink, align="left", indent=1, text_wrap=True, bg_color="#F3F7F9")
link = fmt(font_color=blue, underline=True, bold=True, indent=1)
rows = {}
for i, bg in enumerate(("#FFFFFF", "#EEF5F8")):
    for name, color, pattern in [("text", ink, None), ("light", muted, None), ("old", muted, "0"),
                                 ("decimal", ink, "#,##0.000"), ("m", ink, "#,##0.00"), ("num", ink, "#,##0"),
                                 ("amt", teal, "0"), ("delta", gold, "+0;-0;0"), ("share", blue, "0.0%")]:
        kwargs = {"num_format": pattern} if pattern else {}
        rows[i, name] = fmt(font_color=color, bg_color=bg, indent=1, bold=name == "amt", **kwargs)
titles = ["总览", "站厅与原站", "双向接驳", "既有线路目录", "规划走廊", "距离敏感性"]
sheets = []
for i, name in enumerate(titles):
    sh = w.add_worksheet(name)
    sh.hide_gridlines(2)
    sh.set_tab_color([navy, teal, teal, blue, blue, gold][i])
    sh.set_landscape()
    sh.set_paper(8)
    sh.fit_to_pages(1, 0)
    sh.set_margins(.28, .28, .45, .45)
    sh.set_footer("&L喜乐交通    •    " + meta["revision"] + "&R&P / &N")
    sh.set_zoom(90)
    sheets.append(sh)
s = sheets[0]
for j in range(8):
    s.set_column(j, j, 15.5)
s.merge_range("A1:H2", "原耽国    /    城际票价与枢纽接驳", banner)
s.merge_range("A3:H3", "全国地图    " + meta["revision"] + "     ·     24 游戏单位 = 1 米     ·     票价为方案测算，尚未启用新扣费", subtitle)
s.set_row(2, 30)
for c, lab, val in [(0, "城市候车厅", "10 座"), (2, "城市候机厅", "20 座"), (4, "步行接驳", "22 组"), (6, "地铁接驳", "8 组")]:
    s.merge_range(4, c, 4, c + 1, lab, key)
    s.merge_range(5, c, 6, c + 1, val, headline)
s.set_row(4, 22)
s.merge_range("A9:H9", "01    /    300 公里单程 · 金额为联邦币", caption)
for j, text in enumerate(["票种", "原测算", "新测算", "涨幅", "月收入占比", "计价方式"]):
    if j == 5:
        s.merge_range(9, j, 9, 7, text, minor)
    else:
        s.write(9, j, text, minor)
s.set_row(9, 23)
for i, item in enumerate([q for q in data["samples"] if q["km"] == 300]):
    j = 10 + i
    s.set_row(j, 31)
    s.write(j, 0, ["高铁二等座", "民航经济舱"][i], key)
    s.write_number(j, 1, item["previous"], rows[i, "old"])
    s.write_number(j, 2, item["proposal"], rows[i, "amt"])
    s.write_formula(j, 3, f"=C{j+1}/B{j+1}-1", rows[i, "share"], item["proposal"]/item["previous"]-1)
    s.write_formula(j, 4, f"=C{j+1}/$B$15", rows[i, "share"], item["proposal"]/528)
    s.merge_range(j, 5, j, 7, ["每公里 0.10，最低 5，向上取整", "基础 40 加每公里 0.15，向上取整"][i], detail)
s.merge_range("A14:H14", "02    /    价格与口径", caption)
s.write("A15", "月收入基准", key)
s.write_number("B15", 528, rows[0, "amt"])
s.merge_range("C15:H15", "每月 44 班的等价家庭可支配收入模型中位值。可以修改 B15 对比负担。", detail)
s.set_row(14, 35)
notes = [
    ("此前测算", "高铁每公里 0.06、最低 5。民航基础 15 加每公里 0.08。两组金额均向上取整。"),
    ("现有运营", "K102 与 G102 共用喜乐西站和松泽湖站，K102 试运行免费。航空目录仅用于核对，通航直升机收费与民航分开。"),
    ("接驳距离", "候车厅或候机厅与原站口分别保留。全部 60 个方向逐段走通，原站口位移为 0，接驳方案中最长实际步行 529.16 米。"),
    ("市内交通卡", "建议公交与电车每次 1，地铁站内合并里程，每 10 公里 1、最高 5。跨方式 60 个运行分钟内减 1 次，每月封顶 36。"),
    ("城际购票", "普通铁路按每公里 0.05、最低 3 的方案另算。高铁、普铁、民航和包机独立购票，不计入市内交通月封顶。"),
]
for j, (label, txt) in enumerate(notes, 15):
    s.merge_range(j, 0, j, 1, label, key)
    s.merge_range(j, 2, j, 7, txt, detail)
    s.set_row(j, 36)
s.merge_range("A22:H22", "03    /    点击查表", caption)
for i, name in enumerate(titles[1:], 22):
    s.merge_range(i, 0, i, 1, "", link)
    s.write_url(i, 0, "internal:'" + name + "'!A1", link, name + "  →")
    s.merge_range(i, 2, i, 7, ["30 个城市厅和原站的位置、门牌及线路代码", "60 个方向的步行、乘车和候时",
       "10 条高铁、1 条普铁和 27 条航空目录记录", "13 条高铁与 11 条航空规划走廊，独立列示", "11 档距离的高铁和飞机费用"][i-22], detail)
    s.set_row(i, 25)
s.print_area("A1:H27")
s.fit_to_pages(1, 1)
def table(index, description, columns, values, fixed=2):
    sh = sheets[index]
    last = len(columns)-1
    sh.merge_range(0, 0, 0, last, "0"+str(index)+"    /    "+titles[index], banner)
    sh.set_row(0, 40)
    sh.merge_range(1, 0, 1, last, description, subtitle)
    sh.set_row(1, 32)
    sh.write_url(2, 0, "internal:'总览'!A1", link, "← 返回总览")
    sh.set_row(2, 22)
    for k, (header, width, field, form) in enumerate(columns):
        sh.write(3, k, header, caption)
        sh.set_column(k, k, width)
    sh.set_row(3, 28)
    for n, q in enumerate(values):
        j = n + 4
        sh.set_row(j, 24)
        for k, (_, _, field, kind) in enumerate(columns):
            value = q[field]
            if kind == "share":
                amt = xlsxwriter.utility.xl_col_to_name(k-2)
                sh.write_formula(j, k, f"={amt}{j+1}/'总览'!$B$15", rows[n%2, kind], value)
            else:
                sh.write(j, k, value if value is not None else "—", rows[n%2, kind])
    sh.freeze_panes(4, fixed)
    sh.autofilter(3, 0, len(values)+3, last)
    sh.repeat_rows(0, 3)
table(1, "两侧坐标均为游戏单位。直线间距只描述位置，实际走法见双向接驳。航空代码只标识目录。",
    [("城市",15,"city","text"),("原站",23,"station","text"),("行政区",14,"district","text"),("用途",21,"mode","text"),
     ("新建城市厅",35,"hall","text"),("接驳",15,"link","text"),("直线间距 m",17,"offset","m"),("去程步行 m",17,"walkingM","m"),
     ("线路目录",38,"services","light"),("城市厅 X",16,"hallX","num"),("城市厅 Y",16,"hallY","num"),
     ("原站 X",16,"stationX","num"),("原站 Y",16,"stationY","num"),("城市厅标识",31,"hallId","light"),("原站标识",32,"stationId","light")],data["hubs"])
table(2, "步行含两端室内。路程含乘车和电梯。站外耗时按同一交通时刻样本计算，未加室内步行时间。",
    [("出发",33,"from","text"),("到达",33,"to","text"),("方向",11,"direction","text"),("若全步行 m",18,"directM","m"),
     ("实际步行 m",17,"walkingM","m"),("其中室内 m",17,"indoorM","m"),("车行 m",16,"rideM","m"),("总路程 m",16,"totalM","m"),
     ("候车秒",15,"wait","m"),("站外秒",16,"seconds","m"),("接驳线标识",24,"line","light")],data["walks"])
for k, collection, note in [(3,"services","既有线路目录单列。K102 实际试运行免费，普铁新测算用于比较，其他票价也未启用。"),
                            (4,"plans","设计走廊与既有目录存在重合，不能相加推算运营条数。规划未授予售票或发车权限。"),
                            (5,"samples","各档单程里程按米换算，整币结算。月收入占比以总览 B15 单元格为基准。")]:
    values = data[collection]
    for q in values:
        q["label"] = {"hsr":"高铁二等座","rail":"普铁","air":"民航经济舱"}[q["mode"]]
        q["fraction"] = q["proposal"]/528
    columns = [("票种",18,"label","text"),("里程 km",16,"km","decimal")]
    if k != 5:
        columns.extend([("代码",15,"code","text"),("出发",24,"from","text"),("到达",24,"to","text")])
    columns.extend([("原测算",15,"previous","old"),("新测算",15,"proposal","amt"),("增加",15,"diff","delta"),("月收入占比",18,"fraction","share")])
    table(k, note, columns, values, fixed=2)
w.close()
with ZipFile(dst) as z:
    assert z.testzip() is None
wb = load_workbook(dst, read_only=True, data_only=True)
assert wb.sheetnames==titles and [sheet.max_row-4 for sheet in list(wb)[1:]]==[30,60,38,24,22]
assert [wb["总览"][key].value for key in ["C11","C12","B15"]]==[30,85,528]
for sheet in list(wb)[3:]:
    for r in list(sheet.values)[4:]:
        assert abs(r[-1]-r[-3]/528)<1e-10
assert Counter(r[2] for r in list(wb["双向接驳"].values)[4:])=={"去程":30,"回程":30}
wb.close()
print(json.dumps({**meta, "sheets":len(titles),"bytes":dst.stat().st_size,"digest":sha256(dst.read_bytes()).hexdigest()}))
