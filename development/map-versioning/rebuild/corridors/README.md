# 两站地铁的全国复核

只读 `rail-map` 和 [该版外部 pin](../review/stations/evidence/pin.json)。这里生成的表和试算不编辑游戏，不查询用户，不改变票务权限。

## 4,492 条两站线的来由

[汇总](screen-summary.json) 对照了 296 个区的逐门路线、原住房匹配和实际时刻表。3,526 条城乡接驳线的起点聚落都没有经实体用途确认的零售店。另有 946 条区内接驳线，它们的起点聚落都有商店。原分配同时要求每段步行不超过 800 米，促成了大量逐聚落、逐街区的点到点购物接驳。其余 8 条服务交通枢纽，12 条服务扩建区。

两站只表示停车点数。1,444 条去程轨道不足 1 公里，只有 142 条的两站轨道停靠点相距不足 500 米。856 条已接入站内换乘。把原换乘、替代过其他线路的服务、枢纽、扩建区、多口、跨水和缺证据的线路一起保护，去重后有 887 条。其余 3,605 条逐条复核。其中 567 条连同原两站口、所有原住宅门和原商店门的两类直线距离都不超过 800 米，实际还要通过地面往返与时刻检查。

## 经济性口径

- 逐线列出真实轨道、回程、配车、车库、班距及每个运行小时的列车公里。连续运行一小时按 `motionMs` 的 3,600,000 毫秒计算。地铁的世界时钟另有倍率。出行估计没有固定到这一小时，不能据此计算每班客流、盈亏或每座利用率。
- 三种出行规模取自住房匹配人口、原套数分摊、床位全用三种情形。按 [原出行模型](../../../../tools/world/settlements.py) 将聚落客运估计按人数折算，原套数分摊沿用 [两站线核查](../review/stations/two-stops.mjs) 的封存值。空置规划和缺失记录分列，原始班次及房号均保留。
- 用同一批 3,605 条可复核线的规划人口情形，分别计算每列配置车、每公里实际轨道的估计出行量四分位数。每个情形的两项指标都落在最低四分之一时，列为稳定低位，共 424 条。其中 315 条的原聚落没有零售实体，109 条在区内接驳。另 164 条只在部分假设下落在低位。相同方法识别 520 条稳定高位线。该分组安排复核顺序，不能自动触发撤线。
- 站口 500 米范围列出同区办公等工位、顾客位、主要用工楼门及与本市商务中心的距离。聚落就业人数和工位都是规划口径。直线圈内的楼门要另验实走，缺跨区数据留空。购物出行、就业规模、商店顾客位不可相加。同一住宅的多线引用已在 `unique` 去重。
- 通过原图中不可变的楼门和路径查找，排除旅店等非零售用途。没有使用乘客打卡、实发工资、票款或私有数据。

## 在 development/map-versioning/rebuild 复跑

现有同一 pin 的公开实测文件可以复用。原图和新图的逐门文件不能混用。结果路径须为新文件。完整生成的分线明细存放在本地工作目录。

```sh
export CITY_NATIONAL=1
work=$(mktemp -d)
pin=review/stations/evidence/pin.json
node services-national.mjs candidate review/evidence/pin.json 1 "$work/prior" > "$work/prior.json"
node services-national.mjs rail-map "$pin" 1 "$work/current" > "$work/current.json"
node review/stations/two-stops.mjs rail-map "$pin" "$work/prior" "$work/two-stops.json" review/stations/plan.json
node corridors/screen.mjs "$work/current" "$work/two-stops.json" "$work/screen.json"
node corridors/summary.mjs "$work/screen.json" "$work/check.json"
cmp "$work/check.json" corridors/screen-summary.json
node corridors/screen.test.mjs
```

`evidence.mjs` 逐区核对当前实测文件的原始字节摘要及全国统计，并核对另一次匹配所用的两站线审计摘要。运行测试时指定 `CORRIDOR_DOORS` 和 `CORRIDOR_PAIRS` 可以重跑完整原图对照。回退只需弃用本目录产物，无运行时绑定变动。

## 保留原站口，先测贯通和延长

[复核结果](chain-summary.json) 包含所选线路的四个井口、双向时刻、试建费用口径以及可比对的摘要。以两站线接入另一条两站线或既有贯通线，遍历附接和插入次序。保留原有门口、井位、同一区内的所有乘车方向、原购物门牌和原换乘廊。任意两个原本可直达的站仍须可直达。原线路的所有站口组合、每组分配的住宅单元和换乘分别核算。全程用实际编译班次、升降和步行，站距、转弯半径、埋深、地基、地表水体与区界净距由原工程逻辑复查。

- 共 4,150 个邻近组合，64,588 种顺序，343 种通过轨道工程初筛。275 种未找到满足原配车和班距约束的方案，16 种有原站口间的时间增幅超限，4 种会影响现有换乘。其余 48 种涉及 47 组成员线路。45 种是延长既有贯通线，3 种是两条两站线拼接。每种均单独测量，不能把它们相加当成一个通车方案。
- 以不增加配车、列车公里、轨道总长和原居民加权平均时间四项同时成立作为优先条件。只有麦梁区的 18 米深方案满足。其他 47 种列为有取舍的备选。里程是建成后的运营里程，未计算既有工程的沉没成本、施工成本、通勤转移或客票收入。
- 试建将麦梁区农庄村 16、农庄村 20 与农庄村 8 的两站线接成三站。四处原站口不动，商贸 3 站口经 53.417 米折线廊接商贸 4 站台，保留原有另一对车站间的 22.655 米换乘廊。把新通廊拉直会与后者相交，测试专门复现此冲突。原 4 列车改为 3 列，双向轨道由 29.849 公里改为 16.914 公里，每运行小时列车公里减少 65.094。
- 同一商店、同一住宅、相同井口，对 169 栋共 179 套逐门复演两版往返，共 676 次隔离宿主行程。最长单段接入为 250.583 米。按套数与方向加权，预计平均每程缩短 6.127 秒。农庄村 16 两方向增加约 51 秒，农庄村 20 两方向缩短约 66 秒。只累计额外延误时平均为 26.208 秒，最大 51.201 秒，符合既有贯通方案的 30 秒和 75 秒上限。两地去原商店及返程的公开基础报价各为 1 币，未交易或授权。

以下命令接上节变量。若试验分支尚无报价模块，令 `CORRIDOR_FARE_ROOT` 指向本地已有相同版报价模块的代码库根目录。只接受 `fare.mjs` 对应的源码摘要。

```sh
node corridors/survey.mjs "$work/current" "$work/two-stops.json" "$work/screen.json" "$work/survey.json"
node corridors/trial.mjs "$work/current" "$work/two-stops.json" "$work/screen.json" YD-FY-03-D04 xlr-through-5fff4e170cce67ef47b0 "$work/trial.json"
node corridors/proof.mjs "$work/survey.json" "$work/trial.json" "$work/proof.json"
cmp "$work/proof.json" corridors/chain-summary.json
CORRIDOR_DOORS="$work/current" CORRIDOR_PAIRS="$work/two-stops.json" CORRIDOR_SCREEN="$work/screen.json" node corridors/chain.test.mjs
```

试建工具只重建指定区的隔离副本，并用独立的本地测试版本执行宿主复演。它输出新几何、换乘、站口对应、服务路线、车库和原行程所有者的只读预检查询。没有签发全国版、生成票证、查询实名数据或访问生产库。命中在途、引导目标或不一致记录时必须继续原线，待原服务持有人解决后重新复核。正式合并还须经原地图构建、全量复测、票务和持有人迁移审查。新站口路线含中间折点，不能只按站点顺序套回旧版直线生成逻辑。回退也须检查拟撤新线上的行程，不能直接移动角色。
