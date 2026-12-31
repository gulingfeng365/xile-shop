"""Render and re-open the public metro register. Input comes from rail-register.mjs."""
import json
import sys
from collections import Counter
from pathlib import Path

import openpyxl
import xlsxwriter

source, target = map(Path, sys.argv[1:])
data = json.loads(source.read_bytes())
pin, totals, tables = (data[k] for k in ('pin', 'totals', 'counts'))
before, after, stats, cuts = (totals[k] for k in ('before', 'after', 's', 'withdrawals'))
if not __debug__:
    raise RuntimeError("Workbook validation requires assertions")
assert pin['unitsPerMetre'] == 24
navy, sea, teal, rust, blue = '#112E40', '#006860', '#15847B', '#A14C23', '#44548B'
paper, alt, ink, stone = '#FFFFFF', '#EFF6F6', '#172F40', '#496273'
area = '州 市 区 区ID '
# The headings and widths are in the exact exported order. The final groups
# contain long identifiers for joins, so human-readable fields stay near the front.
spec = {
    'regions': ('城市', '每市一行。车站和出入口分别去重，轨道里程按线路单程累加。「多换乘线」指至少两个可换乘站的线路。',
        '州 市 区数 原线路 现线路 贯通线 两站线 车站 出入口 换乘对 多换乘线 里程/km 车辆 场站 停车位 最多站数 站数最多的线路 市ID',
        [13,15,10,11,11,11,11,11,11,11,13,14,10,10,11,13,42,18], 2, {11: 3}),
    'lines': ('线路', '按站数降序。「时差」按贯通线服务的规划套数加权，负值表示缩短。首末站运行时间不含进出站和候车。深度为轨道埋深。',
        area+'类别 线路 站数 换乘站 出入口 全长/km 平均站距/m 间隔/s 去程/s 返程/s 车辆 深度/m 原线数 住宅楼 规划套数 时差/s 线路ID 场站ID',
        [13,14,14,20,14,42,10,11,11,14,16,13,13,13,10,12,10,11,13,13,48,51], 2, {9:3,10:1,11:2,12:2,13:2,15:1,19:-2}),
    'stations': ('车站与出入口', '一行对应一个站台的一个地面口。「车站ID」去重得实体站，「出入口ID」去重得地面口。同站里程和站距只计一次。坐标向东、向南为正。',
        area+'线路 序号 车站 里程/km 前站距/m 口序 统计 地块ID 东坐标/m 南坐标/m 深度/m 进站/m 进站/s 可换乘线路 线路ID 车站ID 出入口ID 站台入口ID',
        [13,14,14,20,39,10,34,14,14,10,14,45,17,17,12,13,13,40,48,48,48,48], 2, {7:3,8:1,12:3,13:3,14:1,15:2,16:2}),
    'interchanges': ('换乘通道', '一行对应一对可双向换乘的站台。平距为井间联络路径的长度。换乘时间包含上下层和站内步行，不含候车。',
        area+'甲线 甲站 乙线 乙站 连接方式 平距/m 拐点数 换乘/s 甲线ID 甲站台ID 乙线ID 乙站台ID',
        [13,14,14,20,36,32,36,32,14,14,12,13,48,48,48,48], 2, {9:2,11:2}),
    'samples': ('连续换乘', '每条多换乘线各列一去一回。总时长从进入地面站口至返回地面，包含两次换乘。「上下车」计入上车至发车和到站至开门的时间。',
        '区 中段线路 中段可换乘站数 方向 首段线路 起点 首段下车 中段上车 中段下车 末段上车 末段线路 终点 乘车/s 候车/s 换乘/s 进出站/s 上下车/s 合计/s 中段线路ID 区ID',
        [14,38,20,10,37,30,30,30,30,30,37,30,13,13,13,14,14,14,48,20], 2, {i:3 for i in range(12,18)}),
    'depots': ('车辆段与停车库', '停车位按在册车辆配置，检修位另列。「直达位」无需挪动车辆。「最多腾挪」指到达某一库位前最多需要移开的车辆数。',
        area+'场站ID 场站 类别 使用 接入线路 接轨深度/m 停车位 直达位 检修位 股道数 最多腾挪 地下面积/㎡ 线路ID 工务入口地块ID',
        [13,14,14,20,50,37,16,11,44,16,12,11,11,11,14,16,49,45], 2, {15:2}),
    'crosswalk': ('旧线去向', '按旧线路编号查去向。贯通的多条旧线可以对应同一条新线。若改为步行，则在末列给出购物目的地。',
        area+'原线路ID 原线路 站数 原长/km 处理 现线路ID 现线路 目的地门牌ID',
        [13,14,14,20,45,41,10,14,14,48,43,42], 2, {7:3}),
    'gatebook': ('旧站口去向', '逐个旧站台入口列出新线、站序和口序。共用井按各线分别列出。并站保留原地面坐标。撤线时改列建议的替代进出站口或步行商店。',
        area+'原线路 原站序 原站名 原站台入口ID 处理 现线路 现站序 现站名 现口序 现站台入口ID 原线路ID 现线路ID 目的地门牌ID',
        [13,14,14,20,40,12,32,47,20,40,12,32,12,47,48,48,46], 2, {}),
    'retired': ('撤线与替代', '近距筛查排除地铁口。时差为替代后减去原方案。进站、出站及原站口间接驳列最大值。损失仅累计变慢的行程。',
        area+'原线路ID 原线路 两站直距/m 住宅楼 规划套数 商店 替代方式 原商店ID 现商店ID 替代线路ID 原用时/s 现用时/s 平均时差/s 最大时差/s 进站/m 出站/m 接驳/m 损失/人分',
        [13,14,14,20,45,39,17,11,13,16,16,42,42,46,14,14,15,15,13,13,13,15], 2, {6:2,14:2,15:2,16:-2,17:-2,18:2,19:2,20:2,21:2}),
    'pairs': ('保留两站线', '按轨道长度升序列出保留原因和规划服务量。接驳、换乘和承接替代客流均有价值。多线服务同一住宅时需按门牌去重。',
        area+'线路 类别 轨道长/m 保留原因 换乘数 住宅楼 家庭 人数 规划套数 车辆 间隔/s 去程/s 线路ID',
        [13,14,14,20,42,15,15,26,11,11,11,11,13,10,13,13,48], 2, {6:2,14:2,15:2})
}
assert spec.keys() == tables.keys()
book = xlsxwriter.Workbook(target, {'strings_to_urls': False, 'strings_to_formulas': False})
book.set_properties({'title':'喜乐世界 · 全国地铁线路与场站', 'comments':pin['revision']})
def fmt(**kw):
    return book.add_format(dict({'font_name':'Microsoft YaHei', 'font_size':10, 'font_color':ink,
        'valign':'vcenter', 'align':'left'}, **kw))

title = fmt(font_size=17, bold=True, bg_color=navy, font_color=paper, indent=1)
sub = fmt(font_color=stone, bg_color=alt, indent=1, text_wrap=True)
back = fmt(bold=True, align='center', bg_color=sea, font_color=paper, underline=True)
band = fmt(bold=True, indent=1, bg_color=sea, font_color=paper)
small = fmt(indent=1, bg_color=alt, font_color=sea, bold=True)
kpi = fmt(indent=1, font_size=19, bold=True, font_color=navy, bg_color='#E4F2F0')
note = fmt(indent=1, font_color=stone, bg_color='#F3F7FA', text_wrap=True)
strong = fmt(indent=1, font_size=11, bold=True, font_color=navy, bg_color='#E3ECF0')
goto = fmt(indent=1, bold=True, font_color=sea, underline=True, bg_color=alt)
overview = book.add_worksheet('总览')
overview.hide_gridlines(2)
overview.set_tab_color(navy)
overview.set_column(0, 11, 11.5)
overview.set_zoom(90)
overview.set_default_row(23)
overview.set_row(0, 39)
overview.set_row(1, 26)
overview.merge_range('A1:L1', '全国地铁    /    线路、换乘与车辆场站', title)
overview.merge_range('A2:L2', f"喜乐世界    ·    63 市    /    296 区    ·    24 游戏单位 = 1 米    ·    {pin['revision']}", sub)
for i,(label, value, hint) in enumerate([
        ('运营线路', after['lines'], f"原有 {before['lines']:,} 条"),
        ('实体车站', after['physicalStations'], f"多出入口站 {after['multiple']:,} 座"),
        ('地面出入口', after['publicEntrances'], '共用口只计一次'),
        ('车辆场站', stats['railYards'], f"停车 {stats['yardStorage']:,} 位，检修 {stats['yardInspection']:,} 位")]):
    col = 3*i
    overview.merge_range(3,col,3,col+2,label,small)
    overview.merge_range(4,col,4,col+2,f'{value:,}',kpi)
    overview.merge_range(5,col,5,col+2,hint,small)
overview.set_row(4,36)
overview.merge_range('A8:L8', '01     线路规模与服务变化', band)
lines = tables['lines']
joined = [q for q in lines if q[4] == '贯通线']
assert len(joined)==stats['throughLines']
units = sum(q[18] for q in joined)
delta = sum(q[19]*q[18] for q in joined)/units
top = max(lines, key=lambda q:q[6])
longest = max((q for q in lines if q[6]>=10), key=lambda q:q[9])
for i, (key, desc) in enumerate([
        ('贯通与延长', f"{stats['throughMembers']:,} 条原线接成 {len(joined):,} 条贯通线。另设 {stats['crossTownLines']} 条市内联络线。"),
        ('站数最多', f"{top[1]} · {top[5]}，{top[6]} 站，{top[9]:.2f} 公里，其中 {top[7]} 站可以换乘。"),
        ('十站以上最长线', f"{longest[1]} · {longest[5]}，{longest[6]} 站，{longest[9]:.2f} 公里，其中 {longest[7]} 站可以换乘。"),
        ('多次换乘', f"全网 {stats['connectionPairs']:,} 对站台可换乘。{stats['multiTransferLines']:,} 条线路有多个换乘站，已逐线验证三段乘车和反向返程。"),
        ('行程变化', f"贯通线覆盖 {units:,} 套规划住房，按套数加权，购物单程平均{'缩短' if delta<0 else '增加'} {abs(delta):.2f} 秒。"),
        ('撤线与保留', f"撤下 {cuts['retired']} 条有替代方案的线路，保留 {len(tables['pairs']):,} 条两站线。可在下方两张明细表中核对原因。"),
        ('距离口径', '按实际轨道计算站距。相邻不足一公里的站点逐对筛查，同一站的多个地面口不参加比较。'),
        ('数据口径', '用规划住宅、人口分配和时刻表推算服务变化。当前没有实际刷卡、客流和票款收入数据。')],8):
    overview.merge_range(i,0,i,2,key,strong)
    overview.merge_range(i,3,i,11,desc,note)
    overview.set_row(i,29)
overview.merge_range('A18:L18','02     点击表名打开明细    /    每页均可按城市、名称或永久编号筛选',band)
for i, (key, (name,desc,*_)) in enumerate(spec.items(),18):
    overview.merge_range(i,0,i,2,'',goto)
    overview.write_url(i,0,f"internal:'{name}'!A1",goto,f'{name}   ·   {len(tables[key]):,} 行')
    overview.merge_range(i,3,i,11,desc,note)
    overview.set_row(i,36)
overview.merge_range('A30:L30', '清单 SHA-256    '+pin['manifestDigest'], sub)
overview.set_paper(9)
overview.fit_to_pages(1,1)
overview.print_area('A1:L30')
overview.freeze_panes(2,0)
formats = {}
def body_format(shade, precision=None, numeric=False):
    key=(shade,precision,numeric)
    if key not in formats:
        opts = {'bg_color':alt if shade else paper,'align':'right' if numeric else 'left','indent':1}
        if numeric:
            val = '#,##0' + ('.'+'0'*abs(precision) if precision else '')
            opts['num_format'] = '[Red]+'+val+';[Color10]-'+val+';0' if precision and precision<0 else val
        formats[key] = fmt(**opts)
    return formats[key]

for i,(key,(name,description,header,widths,fixed,decimals)) in enumerate(spec.items()):
    rows = tables[key]
    fields = header.split()
    assert len(widths)==len(fields)==len(set(fields)) and all(len(r)==len(fields) for r in rows), name
    tint = [sea, sea, teal, blue, blue, teal, rust, rust, rust, rust][i]
    sheet = book.add_worksheet(name)
    sheet.set_tab_color(tint)
    sheet.hide_gridlines(2)
    sheet.set_zoom(85)
    sheet.freeze_panes(4, fixed)
    sheet.set_default_row(20)
    sheet.set_row(0,32)
    sheet.set_row(1,36)
    sheet.set_row(2,5)
    sheet.set_row(3,29)
    sheet.merge_range(0,0,0,1,'',back)
    sheet.write_url(0,0,"internal:'总览'!A1",back,'返回总览')
    sheet.merge_range(0,2,0,8,f'{i+1:02d}    {name}     /     {len(rows):,} 行',title)
    sheet.merge_range(1,0,1,8,description,sub)
    topfmt = fmt(bold=True, bg_color=tint, font_color=paper, indent=1)
    for col, (label,w) in enumerate(zip(fields,widths)):
        sheet.set_column(col,col,w)
        sheet.write(3,col,label,topfmt)
    for idx,row in enumerate(rows,4):
        for col,v in enumerate(row):
            sheet.write(idx,col,v,body_format(idx%2,decimals.get(col),isinstance(v,(int,float))))
    sheet.autofilter(3,0,3+len(rows),len(fields)-1)
    sheet.set_landscape()
    sheet.set_paper(8)
    sheet.repeat_rows(0,3)
    sheet.fit_to_pages(1,0)
    sheet.set_footer('&L'+pin['revision']+'&R&P / &N')
book.close()

# Verify the Excel values, including the far right ID columns and numeric
# precision after serialization, rather than just testing the input JSON.
with target.open('rb') as stream:
    wb = openpyxl.load_workbook(stream, read_only=True, data_only=True)
    assert wb.sheetnames == ['总览', *[s[0] for s in spec.values()]]
    assert wb['总览']['D5'].value == f"{after['physicalStations']:,}"
    for key,(name,_,header,*_) in spec.items():
        tab = wb[name]
        assert tab.max_row == len(tables[key])+4
        it = tab.iter_rows(min_row=4, values_only=True)
        assert list(next(it))==header.split()
        for actual,expected in zip(it,tables[key],strict=True):
            for x,y in zip(actual,expected,strict=True):
                if isinstance(y,(int,float)):
                    assert abs(x-y) < 1e-6, (name,x,y)
                else:
                    assert x==(y or None), (name,x,y)
    wb.close()
assert len(set(r[19] for r in tables['stations']))==after['physicalStations']
assert len(set(r[20] for r in tables['stations']))==after['publicEntrances']
assert Counter(r[20] for r in lines)==Counter({r[20]:1 for r in lines})
assert set(r[21] for r in lines)=={r[4] for r in tables['depots']}
platforms = Counter(r[18] for r in tables['stations'] if r[9]==1)
links = Counter(r[18] for r in tables['stations'] if r[9]==1 and r[17])
for line in lines:
    assert platforms[line[20]]==line[6] and links[line[20]]==line[7]
for row in tables['samples']:
    assert row[2]==links[row[18]] and abs(sum(row[12:17])-row[17]) < 1e-6
assert len({r[7] for r in tables['gatebook']})==len(tables['gatebook'])
print(json.dumps({'revision':pin['revision'],'tables':len(spec),'rows':sum(map(len,tables.values())),
                  'bytes':target.stat().st_size,'meanSeconds':delta}))
