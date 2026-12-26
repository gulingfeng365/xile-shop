# R493 医疗与学业双试点候选

第八组只做离线组装和本机验收，未申请或创建任何线上绑定。工具基线为 `8464aef89a93d1fdea0b5a1b7348df45ab6dcae9`。只有下表中的两种组合可由接线器生成。二者为互斥的本机候选，均以未经改动的 R493 六件套为输入。

| 模式 | 医疗来源 | 医疗库标记 | 学业来源 | 学业库标记 |
| --- | --- | --- | --- | --- |
| `health-v1-academic-v1` | `4e79da1a9033bbe181a414cce95043bddce181dc` | `synthetic.pop.health.city1.v1` | `15644775d67efde4864d4891365bd04e1296ad41` | `synthetic.pop.academic.city2.v1` |
| `health-v2-academic-v1` | `5365434a83c43d71c949ac5c078ea83b6d0b1600` | `synthetic.pop.health.city1.v2` | 同上 | 同上 |

- 医疗单位标记为 `trial-health-city1`。v1 有 91 条建库语句，11 人到岗与分工，原医生核薪 12 联邦币。v2 有 95 条，增加全部 11 人独立工时与工资核验。全科工位采用 #550 核定点。此前完整班次试验合计工资 178，单位预算 200 余 22。门诊收费、药品和单位预算分别核对。
- 学业单位标记为 `trial-academic-city2`。两套都使用 v1 的 95 条建库语句，覆盖大学与博士研究院、4 名教职工、作业、实习、毕业和就业报名资格。多学段校区、全国容量和社区转诊各属其他独立试点，均未挂入本包。没有可混用的“学业 v2”标记。
- 两套的 `mode` 都是 `isolated-nonplayer-v1`。获准的单一普通账号只能依次访问 `/open-world?pop-health-team=1` 和 `/open-world?pop-academic-team=1`。双开、重复参数、其他 `pop-` 参数叠加时都不挂载本组界面。相同登录不共享角色、任务、收入或数据库。

## 精确制品

| 组件 | SHA-256 |
| --- | --- |
| R493 原 Worker | `d71b9c55e1d68f74a075590cc0145cc491bdda328a8a48ee965c914d84ef1962` |
| R493 原城市生活脚本，解压后 | `ac19345df8387d2e756a5b1d94d28636cd22575f5c5e411ed48327d7a9e7f950` |
| 医疗 v1 加学业 v1 的 Worker | `ecb1ed7610b105009db3eece4e72bc6b616e13f8787a6cf077a2589dfaec5f5c` |
| 医疗 v2 加学业 v1 的 Worker | `0bd08587efc718b1ba5df729262e10a00cf30e9c4762c342ee4b2f3fa3fa34a7` |
| 医疗 v1 ESM | `7889789f9ac45135a5403ada0a2dfc374d62c0e6da318ef61a5db2483fd5ead4` |
| 医疗 v2 ESM | `835739630f51f2a41d82920c40f7cc57d5bf782eaabb0e406eaa9b156915b9d9` |
| 学业 v1 ESM | `a7884e76101d64d3542e79de05ee1bc880948efbffcafaaa6a30022155588e6c` |

组装前检查六个原模块和服务端建库脚本、SQL、作用域、前端面板以及编译后的 ESM 摘要。离线输出八个 ESM 和一份本地核对清单 `stage.json`。清单不进入 Worker。保留原有五个职业 ESM，嵌入资源只改变 `open-world.html`、`city2d.js` 和 `city2d-society.js`，另加两个独立面板，其余 183 个原资源逐字节保留。

## 本机复现

```sh
export CITY_NATIONAL=1
export XILE_HEALTH_TOOLS="$PINNED_HEALTH_WORKTREE/tools"
export XILE_POP_NATIVE_D1_MODULE="$MINIFLARE"
node tools/xl32-g08-r493-stage.mjs "$MODE" "$ORIGINAL_R493" "$NEW_DIR"
node tools/xl32-g08-r493-stage.qa.mjs "$MODE" "$NEW_DIR"
```

`MODE` 必须显式选择表中组合。医疗源码目录使用对应提交的绝对路径。使用 Node 24、esbuild 0.28.2、Miniflare、Playwright 与本机 Chromium。目标目录必须不存在。工具不读真实登录，不连接外网，也不生成发布配置。

## 发布边界

官网预检需要 #32 复核当前正式版本、授权和回退点。已有更新时必须针对更新后的实际制品另行接线，不能部署本快照。两组必须分别取得空白独立专库 `POP_HEALTH_TEAM_DB`、`POP_ACADEMIC_TEAM_DB`，并与正式库及所有其他试点的物理 ID 逐个核对。任何旧库都不允许改标、覆盖或迁移。v2 需要额外获准的空白医疗库。两个团队的 `WORLD63_POP_HEALTH_TEAM_` 和 `WORLD63_POP_ACADEMIC_TEAM_` 环境项各自核对 `ID`、`EPOCH`、`ACTIVE`、`UID`。关闭试点后按原发布记录恢复精确制品及绑定，保留试点库供复核。此分支仅新增离线工具与本说明，未发布前可撤回相应提交。

## 本机验收范围

- 每次运行在 127.0.0.1 建立三个独立临时原生 D1，仅含本轮生成的合成身份与空白试点。主库使用项目原始建表与建世界接口，创建 2 名合成用户、756 个单位。原地图加载要求有效的初始世界回执和角色作用域，测试沿用现有地图验收工具的本机初始化方式。
- 原始 Worker 与内嵌 HTML、CSS、JS 在本机 workerd 和 Chromium 中运行。测试入口只为回环 HTTP 转换本次合成会话的 Cookie 名称。拦截非本机浏览器流量和无关写请求，不替换地图响应、界面或本组接口。
- 390×844 触屏先进入医疗，再进入学业。每个试点实际打开地图「城市生活」，点击申请岗位一次，确认录用数从 0 到 1。按同一请求重放，确认经济版本不再增加。重新加载同一地址后，人数仍为 1，下一人可申请。切换前后另一试点的经济版本与内容均未变化，用户、银行、会话与角色行也未变化。
- 不授权旧号、无会话、空白专库、混合或重复页面参数、错库、错版本、关闭开关均受阻。恢复当前配置后两组各保留一份任用。原有试点的整班、收费与毕业证据见此前各自交接。R493 本次只复测组合接线影响的原地图、准入、录用和重开，未把既有整班测试重算为 R493 实测。未执行官网验收。
