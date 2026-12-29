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

## 不施工的邻线或步行比较

[逐门往返](reach-summary.json) 把站口能否接续、时刻变化和出行成本分别记录。原两站口也必须能互达。每个方案保留原目的商店，覆盖全部原住宅且使用同一对替代入口。只考虑同区、免出站、真实双向配对、最多两次换乘的邻线。两端测量包含井口、站厅、电梯及步行地道，每段最多 800 米。旧站体暂作保留障碍物。

| 方式 | 初筛组合 | 原站口可接续 | 全部原住宅仍到原店 | 单户与平均时间均合格 |
| --- | ---: | ---: | ---: | ---: |
| 步行 | 567 | 77 | 15 | 5 |
| 邻线直达 | 1,599 | 1,054 | 817 | 65 |
| 一次换乘 | 213 | 37 | 20 | 0 |
| 两次换乘 | 104 | 23 | 17 | 0 |

70 个符合住宅时间条件的组合涉及 67 条原线。既有单户延误上限是原班距与 180 秒的较小值，按套数加权后平均上限为原半班距与 90 秒的较小值。即便前一户已经超时，后续仍要测到遇见实际不可达或查完。原站口的耗时变化和这些住宅结果分列。原工程每节省一列车最多增加 60 乘客分钟的指标只作敏感性对照。70 个组合都超过它，放到 120 或 180 分钟时分别涉及 6 或 16 条原线。这一筛查本身不决定撤线。

## 可重建的全国调度比较

[全国版摘要](national-summary.json) 组合上述麦梁区贯通与调频，不纳入尚未审定的替代。每次将 296 区重新计数。车辆、车库、站口、换乘、轨道和受影响住宅按实际编号去重。已有换乘、线路承接依赖、商务中心圈等受保护服务不参加调频。原来的每一个井口、门牌和购物目的地都不动。已核实方案只在离线副本中执行，未向游戏申请排班。

- 以三种需求中较高值和一种就业压力情形取最大值。就业压力假设每名规划就业者一次往返，受另一站 500 米内测得工位数约束。不把购物与通勤相加。仅选稳定低位且可以安全调整、几何与报价复验通过的线路。
- 105 条单列车线路只增加折返等候，按 5 秒步长，最多增加原间隔的 15%。没有减少这些线路的配车。另有 4 条多编组线路去掉合计 5 列车。调频平均候车增加不超过 30 秒，保留原行车速度，连续供给变化及延误成本均单独列出。调频的稳健版本另按少跑的里程比例缩放原乘客时间预算。摘要中的小幅及放宽情景仅为参数对照，未经同样程度的工程复核。
- 全国净结果为 76 个区有变化，5,500 条变为 5,499 条，2 站线减少 2 条。13,889 个地面站口与 676 对换乘均保留，配车减少 6 列。按每运行小时少跑 656.911 列车公里计算，不能推断节省了相应票款或现金成本。663 栋共 694 套住房受影响，平均每程增加 12.451 秒。计原站口接续在内共复演 3,088 次。
- 试算包只提供比较明细及有变更的区级副本。生成目录须在代码库之外。没有新发布 pin 或指向新图的运行时绑定。`comparison.json` 中的 `forward` 是基于旧版的只读行程清点模板，`rollback` 是回退前应按届时已批准新版本重新核验的线路名单。新旧两个方向都要检查含班次更改的同名线路。调整了时刻的线路不符合现行“未改线路”恢复条件，不能直接移用旧准乘记录。正式应用需要持有人排空受影响行程、确认票务和班次迁移、重新封版并跑全国验收。

```sh
node corridors/reach.mjs "$work/current" "$work/two-stops.json" "$work/screen.json" "$work/reach.json"
node corridors/reach-proof.mjs "$work/reach.json" "$work/reach-summary.json"
cmp "$work/reach-summary.json" corridors/reach-summary.json
node corridors/national.mjs "$work/current" "$work/two-stops.json" "$work/screen.json" "$work/trial.json" "$work/nation"
node corridors/verify-national.mjs "$work/nation" "$work/trial.json"
cmp "$work/nation/summary.json" corridors/national-summary.json
node corridors/reach.test.mjs
node corridors/frequency.test.mjs
```

## 逐户出行成本和四口两站比较

[70 组复核摘要](choice-summary.json) 只对门到门时间初筛合格的候选展开。每栋住宅同时检验往返，保持始发地、目的商店和旧门牌不变。没有从票务服务读取乘客。按聚居点出行总量与人口比例，将 C38 匿名家庭投影按收入和户型重新匹配到实际房屋，再按每栋对应人口给行程加权。另按原套数配额、床位全部用足各算一次。三者是独立情景。保留 25%、50%、100% 出行占比下的净变化、仅受损出行的额外乘客分钟、单程第 95 百分位和最长延误。没有规划人口的 3 个选项保留空值。

- 70 个组合在三种权重下分别有 2、2、1 个单程平均更快。三种情景都更快的仅荷城 4og 改走 5lh。原站口直接互达和住宅实际到店有不同的时间成本。
- 另有 48 条支线能找到同一聚居点、用途和容量单位相同、设计容量不低的其他商店。936 个候选中 581 个全程可走，10 个比同一替代下继续去原店更快。仅 2 条线的 6 个选项在假设所有原住户转来时，每一容量单位所分摊的住宅套数不高于原店。没有一项比改线前更快。这些选项只供自愿选择，不会写入正式指引。此处没有推断商家开业、空位或经营权。
- 65 组邻线选择，涉及既有换乘或替代服务的 19 组及两条既有干线保持原状。12 组两口的井距不在 8 至 190 米范围。剩下 32 组去重是 26 对。先固定目标轨道、车辆和时刻，原线两口改为副口，28 组可保留实址及到店接续，1 组平均更快。再逐对试四种主井组合，重建两站之间实际双线，104 个方案中有 75 个通过几何、时刻和住宅复核。
- 双线按实际加减速、两端最短停站用时和一个完整循环配置一列车。仅减少额外折返等候。两端保留全部旧地面口，并通过原井或实测支廊接入。一般廊道取 12 米层。更深廊道另行复算完整几何，和在用水平结构错层至少 12 米或满足水平缓冲，井口与其他井轨保持 7 米净距，基础覆土按既有保守模型校核。更深落井属于待建工程，开工前需清空受影响列车与在途行程、停用旧轨，并复核现场基础、转接井和既有构筑物。
- 报价仍取游戏公开基础价。需维持原始住址和商店、一币基本票价、所有既有换乘，原站口及各户单程多用不超过 75 秒，运行里程和日常配车均减少。各对以三种需求加权后的净时间均有改善为优先条件，60 乘客分钟只作对照。筛得 3 项并完成 1,104 次独立宿主复演，石院的两个方案互斥。选定不重复的两项共 816 次复演，覆盖 200 栋 936 套住宅和两对线路各自的旧站口。均未切图或签发车票。

| 地点 | 保留井口 | 每小时少跑列车公里 | 住宅均值变化 | 最慢单户增加 | 原井间最多增加 | 取舍 |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| 石院区卫星城 1wn、1zl | 4 | 18.532 | −9.154 秒 | 47.582 秒 | 64.439 秒 | 两侧三种权重下均更快 |
| 荷城市 5lh、4og | 4 | 27.864 | −6.604 秒 | 61.664 秒 | 70.849 秒 | 5lh 套数均值增加 19.169 秒，4og 减少 37.257 秒。需下延 12 米并接 42 米夹层 |

表中均值按住宅套数。荷城先试过的保轨方案站口间多用 191.701 秒，改为 4og 居住井和 5lh 商贸井作主要站口后缩短。现有批复内的换乘与所有地面门号保持原址。选线替换必须由业务持有人按发布前和回退时的实际版本重新核验，旧轨道上的行程不得原地转换到新轨道。

```sh
for name in timed markets dual mixed-review
do
  node "corridors/$name.mjs" "$work/current" "$work/two-stops.json" "$work/screen.json" "$work/reach.json" "$work/$name.json"
done
node corridors/mixed-audit.mjs "$work/current" "$work/two-stops.json" "$work/screen.json" "$work/mixed-review.json" "$work/audit.json"
node corridors/choice-proof.mjs "$work/timed.json" "$work/markets.json" "$work/dual.json" "$work/mixed-review.json" "$work/audit.json" "$work/choices.json"
cmp "$work/choices.json" corridors/choice-summary.json
CORRIDOR_DOORS="$work/current" CORRIDOR_PAIRS="$work/two-stops.json" CORRIDOR_SCREEN="$work/screen.json" CORRIDOR_MIXED="$work/mixed-review.json" node corridors/choices.test.mjs
```

## 把少跑的一部分里程用于同城加密

[逐市配平版](portfolio-summary.json) 是独立的第二个全国试算。包含麦梁贯通、石院和荷城两项重新选井，及另外 367 条不改走向的调频。保留原版对照。班次选择不再用 60 乘客分钟作硬条件。

- 只在本市重分配运行里程。比较较低需求和较高需求两组，用较低组各项规划量及就业压力中的最大值估算延误，用较高组三项中最小值估算收益。保留已换乘、原替代和商务中心周围 500 米的线路。单次调整不超过原班距的 15%，平均候车增加不超过 30 秒。加密保留全部物理行驶、停站和折返动作，并留至少 5 秒额外等候。只有原有多列车的线路才能少配车。
- 在各市独立比较四档回投上限，取 75% 做完整复演。先按每单位运行里程涉及的时间增减排序，再比较不同长度的候选前缀。每市必须同时少跑、三种需求口径及保守情景分别节省时间。结果是可行组合，没有证明全局最优。重排会改变附近换乘优先次序，YD-YJ-04-D04 的 0047 就会挤掉既有 0111 至 0139 通道，故保持 0047 原样并重算该市。
- 最终 56 城调频，192 条缩短班距，175 条延长。计入三项并线后，181 区有变化。5,500 条线降至 5,497 条，两站线从 4,492 降至 4,488，配车从 8,391 降至 8,387。13,889 个地面口和 676 对换乘全部保持。每小时少跑 394.512 列车公里。19,396 栋 37,702 套按住宅套数估计单程平均快 9.161 秒，最慢单户增加 61.664 秒，旧门口间最多增加 70.849 秒。旧新版本共实测 79,068 程。没有同意授权切换或收入预测。

```sh
node corridors/portfolio.mjs "$work/current" "$work/two-stops.json" "$work/screen.json" "$work/trial.json" "$work/mixed-review.json" "$work/audit.json" "$work/portfolio"
node corridors/portfolio-verify.mjs "$work/current" "$work/two-stops.json" "$work/screen.json" "$work/trial.json" "$work/mixed-review.json" "$work/audit.json" "$work/portfolio"
cmp "$work/portfolio/summary.json" corridors/portfolio-summary.json
node corridors/intervals.test.mjs
node corridors/od.mjs "$work/current" "$work/two-stops.json" "$work/screen.json" "$work/od.json"
```

`od.json` 的 `rows` 按原 `line` 提供 `stops`、每一组原始 `entry/exit/shop` 的住宅套数、位置和每段实测最大距离。每条线的 `transferHomes`、`transferUnits` 是换乘人群涉及的住房，跨线重复，不能直接相加。`context` 只反映站口 500 米几何圈内可核查的规划工位和商服位。
