# 中心医院独立接线和验收

基线 R487，8e2e242ab4c73995552365f2e8354068a28a5f54。#32 第八组独立候选。默认无路由、无标记、无绑定。原医生、病人和教师试点无需迁移。

## 第二版全员工时与薪酬

在 #539 的 `4e79da1a9033bbe181a414cce95043bddce181dc` 之后，医疗候选升级到 `synthetic.pop.health.city1.v2`。入口与专库绑定名称保持原样，`WORLD63_POP_HEALTH_TEAM_EPOCH` 必须与新库标记完全一致。本版需要独立获准的空库，禁止覆写、改标或迁移旧库。第一版制品和第一版初始化数据不得混用。部署前重新核对真实线上基线，若第一版已发布，须由发布负责人安排基于当前主包的升级接线。

11 人依次到岗、各自预留工资，确认签到后，辅助人员由实走路径移交到独立工位。原始勤务头只有在通勤、工位交接、患者步行或实际工时回执能逐段匹配时才产生在岗区间。每段最多 10 个游戏分钟，遇本人下班即截断。仅改变时间或仅有签到无法领薪。门诊辅助回执为 `clinic:team:` 前缀，仅证明对应科室工作。原医生的 `clinician:` 凭证和收费机制不变。

11 份劳动合同均需原有考勤和薪资接口核验本人完整四小时、本人服务回执和未付工资。每人可独立结算，刷新后从未付合同继续。合成演练的工资只由单位 200 联邦币预算承担。11 人实收 178，预算余 22，全部工资仅支付一次。患者 100 余 88，医院另收门诊费 12，药品 2 余 1。

本地 R491 主包 `86e85c5c71e5c9f4d6898868b1e308c37eceffe7f012ad4f28adbf20af440423`，社会面板 `ac19345df8387d2e756a5b1d94d28636cd22575f5c5e411ed48327d7a9e7f950`。第二版隔离候选主包 `ea3a84506578e3d8781f5e5e8bc100637d6d1b197d6b7e716066ba472db08c60`，医疗 ESM `f383dbf27a50b3453729ba1aa40b9d8abc4663d496457b94af112c64b0d64729`，面板 `8f556c961a1a44fe0e6d85ae746aed7b8095bd0fbb5d8e18167d113d4a28da5a`。95 条建库语句和唯一标记一批写入，再执行独立初始化。原生 workerd 与 D1、Chromium 156.0.8078.79 本机试点使用 320×568 和 390×844 触屏模式，102 次动作点按、245 个命令和 5 次真实刷新，依次确认所有岗位薪资并展开明细。页面外壳仅加载生活对话框，保留实际主包头、样式、鉴权、接口与动态模块。待正式域名、完整地图页面和普通官网测试账号验证。

### 与第九组工位表对齐

在 `be2cc3cd678a3ec1bae1cda4acbfd12e7e073411` 后，仅把全科医生从药师专用点 [704,244] 改到 #550 认可的 `base-0` [420,153]。原医生、药师、患者和签到台不动。旧合成库如已有原位置的到岗证据，须保留旧制品完成该次演练。新候选使用独立的新演练库，不变造旧路径或考勤。

`CITY_NATIONAL=1 XILE_WORKPLACE_MODULE="$WORKPLACE_MODULE" node tools/xl32-g08-health-stations.qa.mjs` 逐城核对第九组 `2bcd3ca97f3d1f6cf233350350185d0769a5028a`。63 处医院一楼的 693 个岗位点均匹配角色且互不重复。试点医院 11 条职员入位路径、1 条患者入场路径通过。此处只统计地图点。

相同 R491 离线基线复测，候选主包和面板摘要不变，医疗 ESM 为 `835739630f51f2a41d82920c40f7cc57d5bf782eaabb0e406eaa9b156915b9d9`。SQLite 整班及真实本机 D1、两种窄屏 Chromium 通过，共执行 245 个命令、102 次点按和 5 次刷新，11 人结薪 178、1 笔门诊 12，旧号哨兵不变。官网未验证，回退使用该批次此前的完整制品与配套专库。

## 接线边界

- 仅专用合成库 `POP_HEALTH_TEAM_DB`，必须由发布组核对独立的数据库资源 ID，禁止复用正式库或其他试点库。代码也会拒绝同对象别名、混库、旧库和多重标记。
- 新库唯一的 `pop_pilot_meta` 行取自 `healthScope`。依次装入 `world63-occupation-{pilot-identity-d1,economy-pilot,duty-d1,pilot-scene,work-pilot,clinic-pilot}.sql`，最后装入 `world63-health-service-schema.sql`。该脚本替换空的工时扩展视图。只能在刚建的隔离库初始化，切勿向现有库执行。
- 经专项授权后，操作员在服务端调用一次 `initializeHealthService(db, healthOperator)`。只注册 11 个未就业合成成年人和既有患者样本。初始化中断、缺表、出现外部数据或已有工作记录时关闭试点，保留故障库供排查。引导器不得打入对外 Worker 或挂成管理路由。
- 由发布负责人在已有会话和地图入口内对 `healthServicePath` 调用 `protectedHealthService({enabled:true, authorize:既有服务端验会话取UID函数})`。准入依赖 `SOCIETY`、`WORLD63_OWNER_ROLLOUT`、已有 XILE_DB 和 WORLD_CLOCK 及 `WORLD63_POP_HEALTH_TEAM_ID/EPOCH/ACTIVE/UID`。前三个试点值依次是 `healthScope.pilotId/epoch/mode`，UID 须为另行认领的低权限测试账号。客户端只发送服务器允许的操作、人物选择和幂等键。
- 只有 `healthPageEnabled(url, env, authenticatedUid)` 成立的 `/open-world?pop-health-team=1` 才加 `healthBodyMarker`、同源接口的 CSP 和 `private, no-store`。对匹配版本的社会面板源码应用 `tools/xl32-g08-health-host.mjs` 导出的纯函数 `integrateHealthHost`，将 `healthAssetSource` 原样映射到 `healthAssetPath`。必须重新校验当前正式版本和资源清单，由单一发布队列处理，勿覆盖其他组接线。
- 原试点通勤只支持首个值班台。独立库中每个辅助人员的原始到岗行经原子校验和原文归档后，移交给不可变工位记录，释放同一个扫码台。诊室保留原医生与患者的位置。替换成共享多人工位接口时，使用 `healthTeam[].roleKey/xy` 对照工作点，原到岗凭据与实际室内路径仍须同时成立。
- 回退时先关闭准入，恢复发布前已验证的 Worker 和资源，撤销新增绑定，保留专库供核对。未发布时撤回本 PR 即可。

## 第一版本地证据

`CITY_NATIONAL=1 node development/society/world63-health-service-owner.test.mjs` 用 Node 24 和文件 SQLite 测试缺人、缺料、缺钱、并发、回执写入失败、幂等、重开、旧账号和混库拒绝。

`CITY_NATIONAL=1 XILE_POP_NATIVE_D1_MODULE=<本机 Miniflare 入口> node tools/xl32-g08-health-browser.qa.mjs` 使用 esbuild 0.28.2、Miniflare 5.20261217.1、Playwright 与本机 Chromium。可用 `XILE_SERVICE_ESBUILD_MODULE`、`XILE_PLAYWRIGHT_MODULE`、`XILE_CHROMIUM` 指定本机路径。只有测试壳的授权映射使用本地合成角色。编译后的服务网关、职业协调器、原生 D1、界面和入口挂载函数都实际执行。

首次原生 D1 实测暴露复合查询分支数量限制，已改为每段不超过五个分支。修正后服务模块 SHA-256 为 `d49a58936a255ed99ce5646a1151fd65f9487f46f6cf2c0dee0e3614bdae0693`，面板为 `faaaf24d0ff6c5ae10befcc0d0e6b5793526d8087d5b6d0dceb96169c6234d82`。Chromium 156.0.8078.79 宽 320 和 390 的触屏模拟共 82 次点按、225 个命令、4 次刷新。11 个不同任用身份有签到和本职记录。患者步行 75.13 米、过两道门、候诊 10 个游戏分钟。一次原门诊服务将试点余额 100 改为 88，医院入账 12，药品 2 余 1，护理包、检验包和挂号单各耗一份。原工时接口确认医生 4 小时并结 12，单位经费 200 余 188。旧号哨兵保留原值。

以上证据仅覆盖本地合成试点和独立界面。尚未获得正式发布、官网账号或专库绑定验收证据。

## 精确主包候选生成

发布组取得最新主包、同版本其他运行模块和回退点，分别核实 Worker 与解压后 `/city2d-society.js` 的 SHA-256。整合时须重新计算目标版，尤其注意其他职业组已先接线的情况。以下命令只生成本机新目录并运行隔离验证，不会上传或更改输入文件。

```sh
CITY_NATIONAL=1 node tools/xl32-g08-health-build.mjs "$NEW_DIR" "$BASE_DIR/worker.mjs" "$MAIN_SHA" "$SOCIETY_SHA"
CITY_NATIONAL=1 XILE_POP_NATIVE_D1_MODULE="$MINIFLARE" node tools/xl32-g08-health-browser.qa.mjs "$BASE_DIR" "$MAIN_SHA" "$SOCIETY_SHA"
```

发布清单为 `health-manifest.json`，动态模块为 `pop-health-team-runtime.mjs`。生成的 `worker.mjs` 已包含新增的面板资源和会话、页面及 CSP 门禁。其他既有 Worker 模块必须保持目标版本原件。编译器检查旧主包和社会面板哈希、唯一接线位置、语法和资源差异。重复接线或版本不匹配会拒绝输出。

操作员可调用 `tools/xl32-g08-health-store.mjs` 的 `initializeApprovedHealthStore({db, actualId, approvedId, existingD1Ids, approved})`。实际 ID 应取自拟绑定专库的供应方资源清单，批准 ID 取自当前发布记录，已绑定 ID 列表须包含正式库及所有职业试点库。工具不识别云账号，句柄和物理 UUID 是否对应仍由发布负责人核验。只接受全新空库，按 SQLite 实际语句边界生成建库语句，并对身份、余额、职业和零出勤投影复查。专库全部核实后才可启用外部入口。测试用的临时认证夹具、账号、语句和浏览器外壳不得用于部署。

R489 单组接线实测以 Worker `c290eed40a2e34158b95970b652410b3e4c51048971667c2366b5cce57864553` 和 society `cb3541c9a1a34d1757b3e94ccac1eabd0eb09bfa3b324e78a89f7d0f3df373a7` 为输入，生成 Worker `1c88667592e05a39fd0719904c17965cd3b9dedb46ef91318e140b7f35bc6919`。183 个原资源保持不变，更新 3 个入口资源并增加一个面板。该本地候选加载原主包的会话读取、CSP、准入、动态模块、面板资源和原生 D1，通过上述 225 个操作与 4 次真实刷新。测试页面保留原主包头、样式和门禁，场景仅挂载独立生活对话框，未测试完整地图绘制。未登录入口无操作权，普通旧账号、重复开关、教育等开关叠加均无医疗面板权限。此候选仅作 R489 隔离证据，后续版本请使用实际新基线重建。
