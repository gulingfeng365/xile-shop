# 全国统计局

XL-29-NATIONAL-STATISTICS · [#29](https://github.com/gulingfeng365/xile-shop/issues/29) · [评审 #1009](https://github.com/gulingfeng365/xile-shop/pull/1009)

代码用于 World63 正式入口。集成后，官网已登录用户可在“全国人口与编号查询”打开“全国统计局”。页面显示存档结算时间和落后量，前台默认每分钟刷新，也可手动刷新和导出当前汇总。国家、州、城、区共 372 个层级节点。地区按人口编号的初始归属划分，迁居不会造成跨区重复。

## 人群和观测

“本期准入”从 R641 的 1,322 个不重叠分区核对有效回执，目标为原 32,256 人加新增 567,744 人。有效准入可以低于目标。“全部编号”在全国 2,500 万固定编号中查询同一类事件。切换人群不会改变调度范围。身份复核、模拟准入、状态初始化和最近活动分别显示。活动分区使用各自最近一次通过校验的回执，界面显示结算时间范围。计划工作、通勤和采购都只进模拟进度。

| 人数 | 计入依据 | 统计边界 |
| --- | --- | --- |
| 登记入住 | 生成身份、已消费的居住凭证、当前家庭与分房名单、房间和足够床位一致 | 未证明人物进屋或长期在家 |
| 当前在岗 | 有效任命、未撤销的在岗记录和地点对应，游戏时间在班次内 | 排除任职后离岗、离职、失去行动能力和班次结束 |
| 出行 | 正式步行回执符合当前代际、轨迹、方向和有效位移 | 按 NPC 去重，初始定位、等待、车辆和计划行程不计 |
| 通勤 | 步行记录另与面包店上班行程、意图及工资预留匹配 | 只是出行的子集，尚未覆盖其他单位和交通方式 |

最近 1 小时与 24 小时均按游戏时间，左开右闭。通勤与出行的时间窗人数可以包含已经到达者。详情分列恰在结算时点最后一条记录仍是步行的人数。各项可重叠。零表示对应来源可读且未找到合格记录，横线或 JSON 的 `null` 表示无法核验。人群总数不等于已建立个人档案的人数。

## 民生与经济

此页仅现有 `XILE_OWNER_UID` 对应账号可读，小样本不外推。

- 全国模型失业率按求职人数除以模型就业与求职人数之和，须逐区守恒。实际样本限定正式成年活跃 NPC，近 7 游戏日申请、仍无任职且档案版本匹配者除以这类人与已任职者之和。全国实际失业率保留未知。
- 初始模型月收入分布依赖已核验的 C38 映射与原快照。近 7 游戏日实发工资按账户汇总，与雇主扣款及银行回执核对后分六档。工资不代表全部可支配收入。
- 挂牌空置率覆盖 63 城 1,890 套挂牌单位，扣除产权、有效租约和出生住房保留。公共初始住房另统计未分配率。实际物理空置率未知。
- 车辆拥有率按可核验玩家角色去重，自有车辆须有有效登记，租车不算自有。缺少正式 NPC 产权资料，保留全国 NPC 持有率为空。
- 企业按收支可核对的经营单位及已登记企业汇总，累计净额等于收入减成本减工资。机关和事业单位除外，迁移账从迁移时起算。

## 接口与规模

沿用原会话和地图权限。仅允许 `GET /api/world/world63/society?feed=national-statistics`。浏览器导航使用 `Accept: text/html`。数据请求使用 `Accept: application/json` 和 `X-Xile-Map-Mode: national-63`。无公共缓存。页面和返回值均不包含个人标识、账户、地址或原始回执。

```text
/api/world/world63/society?feed=national-statistics&section=population&area=YD&population=scheduled&period=hour
/api/world/world63/society?feed=national-statistics&section=population&area=YD-BC&population=index&period=day
/api/world/world63/society?feed=national-statistics&section=economy
```

人口页默认值见第一行。地区仅接受版图内标识。服务端不接受客户端传入编号、世界时间、页清单或查询上限。跨批次核对世界版本、纪元、游戏时间、tick 及分区凭证变动。世界前移时重读一次。缺列仅影响相应来源。

在线查询先检查索引访问量。人员、人员事件与班次各限 16,384 条，移动头和轨迹各限 65,536 个索引记录。经济账本限 16,384 条，经营单位与已登记企业各限 2,048 和 252 条。超出时保留未知，避免把截断结果当作全国人数。可缩小地区，或由获授权的维护者对同一只读快照全量核算。大规模持续在线逐人统计仍需要上游分区提供可校验的事件汇总。

后续扩容用 `createNationalCohortRollup`。服务端须提供完整无重叠、保留原批次的正式审批清单。每次 `readNextPage` 最多 1,536 个分区，仅最后一页给出总数。读取不会创建审批、推进世界或写入任何业务数据。

`tools/world63-statistics-snapshot.mjs --snapshot /trusted/copy.sqlite /private/report.html` 由 Node 执行。只读事务内按准入区间及其补集分批，每批上限 131,072 个编号，同时计算两个时间窗。仅使用可信的已有 SQLite 副本。文件包含经济汇总，按私有资料保存，禁止提交。单机副本无权代替私有 C38 服务，缺少映射时模型收入留空。

## 复核

从仓库根目录运行。测试使用隔离合成数据，依赖 Node 24、esbuild 0.25.12、Miniflare 5、Python Playwright 与 Chromium。

```bash
export CITY_NATIONAL=1
export MINIFLARE_PACKAGE="$(node -p "require.resolve('miniflare')")"
node --test --test-concurrency=1 development/society/world63-statistics-{cohort,events,economy,runtime,cohort-native,native}.test.mjs tools/{compose-world63-statistics-main,world63-statistics-snapshot}.test.mjs
XILE_COHORT_SCALE=1 node development/society/world63-statistics-cohort-scale.test.mjs
XILE_EVENT_SCALE=1 node development/society/world63-statistics-event-scale.test.mjs
STATS_PACKED=1 python3 development/society/world63-statistics-browser.test.py
CHROME_BIN="$(command -v chromium)" node tools/world63-full25m-population-panel-chromium.test.mjs
```

## 组装与回退

交给 [#32 发布队列](https://github.com/gulingfeng365/xile-shop/issues/32) 匹配当前完整制品。`tools/compose-world63-statistics-main.mjs` 的 `buildStatisticsModule()` 构建独立运行模块。`composeStatisticsMain(source, expectedSHA)` 仅接受已核对 SHA 且五组写入开关均关闭的主文件。校验唯一分发位置、原人口面板和五个缓存引用链文件，逆向还原必须逐字节一致。任何不匹配应重新适配，禁止直接覆盖线上主文件。未增加路由绑定、定时任务或数据库迁移。集成前可撤销本 PR，发布后回退应恢复上一个完整制品并核对原入口。
