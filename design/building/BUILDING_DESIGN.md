# BUILD 开发入口

本分支从 integration/xl-01 的 dc73b56 建立，提交给 SHARK 审查。共享登记在 handoff/six-teams-v1 的 development/handoff/07_BUILD_TEAM.md。只在 SOCIETY=sandbox 使用。未改全国边界、人口、行政分配、家庭、职业、正式房产、利率或世界时钟。

## 玩家路径

- 银杏路 /city2d 在家门按 E 或互动，进入住宅默认到 101 室，可单独进入 102 室。原我的家链接保留。点装修，在实际场景拖动、放回、旋转、复制家具，点地面选位置。确认后回到行走视图，点目标自动走近，再互动。初始家具能收纳，购买件须本人收纳并先确认一次才可出售。购买和出售分次提交。
- 在布局栏切换隔墙，沿纵横方向拖动。长墙带居中的门，点开门再点墙面移动门洞。封门、拆墙或移动墙会复算连通区域。房间用途下拉按面积区分。可试换地板、墙纸、天花板。网格名义精度为自由、0.1、0.25、0.5 和 1 米，最终取整到局部单位。编辑缩放可切换 1、1.5 和 2 倍，放大后拖动空白处平移。
- 甲乙丙三个本机槽位。草稿按房号和修订号隔离，图纸按槽共享。套用图纸基于当前已确认库存重排，缺件列入支出，多余收纳。可撤销后再决定。更换浏览器能读同一服务内已确认的布局，本机图纸和草稿不会传输。
- 全国 /open-world 的出行界面选甲区建设用地，到告示牌点自由设计。可由空白、转角小楼、三合院和方形店铺开始。逐层铺地、挖空、装门窗、选本层外墙，可加楼梯和电梯。左右旋转看 16 档，可撤销重做和存图。确认后在原地等待世界工程竣工，走到住宅入口进入。本层装修仅试建者可改。改建或拆除前先清空受影响的楼层并让楼内人物离开。重建产生新建筑号。

## 模块与接口索引

| 边界 | 源码与约束 |
| --- | --- |
| 原地图 | site/city2d.js 的 dialogAt、sitePanel、installHome、installSuite、refreshInterior、destinations、interact。保留原街区和既有镜头。site/city2d-region.js 和 city2d-corridors.js 管树干避让，树冠仍可投影到路面。 |
| CITY 建设 | site/city2d-development.js 的 byDoor 提供候选用地。city2d-roam.js 经 city2d-build-site.js 只替换地块预留碰撞框。city2d-build-plot-model.js 处理每层 12×12 格、1–12 层、凹角、庭院、入口和贯通竖井。city2d-build-plot.js 负责绘制与编辑，-plot-art.js 为街面和预览共用视角绘制。 |
| 建筑身份 | development/society/build-site.mjs 按原地块 id 和 revision 控制变更。trial_blueprints 按地块和版本留历史，building 为试建 UUID。街景只取 exterior 的格子、外墙、屋顶和外部构件。首次进入取楼层结构和当前层装修，不读其他层家具。图纸版本和室内版本独立。 |
| 室内 | site/city2d-build.js 按需加载，city2d-build-editor.js 和 city2d-build-art.js 共用生活画面。city2d-build-model.js 固定 v1，按稳定套号散列还原样板间。city2d-build-suite.js 以楼层轮廓为空房基线。局部画布 840×560，门洞宽 60，行走格距 10，室内人物使用原世界时间和路线。 |
| 资产与保存 | development/society/preview.mjs 注入试玩标记。build-preview.mjs 在原 session、bank_accounts、society_receipts 和 society_world 的事务内核对身份、版本、差分和余额。trial_build 仅存发生写入的套号、修订和 diff。trial_assets 保留已售编号，trial_asset_units 映射非默认套号。city2d-build-draft.js 的图纸移除实例编号。 |
| 兼容 | [迁移和回滚](MIGRATION.md)、[存储基准](STORAGE_BENCHMARK.md)、[离线编码实验](DELTA_ENCODING.md)。生产存档未迁移。 |

## 接口行为

GET /api/world/build?unit=home:1:101 或 home:1:102，试建楼层使用 site:建筑UUID:层号。返回 unit、plan、revision、balance、owned、canEdit，试建另含 shellRevision。室内前台每 3 秒带 since 读取，未变化返回 204。编辑或后台时暂停同步。POST 需同源、有效会话、eventId、revision 和 plan。重复同一请求不再扣款，旧版本拒绝覆盖。退出同步后可合并互不冲突的本机修改，仍需确认。网络中断时保留当前场景。

建设使用同一路径的 site 参数，读图纸或提交 id、revision、eventId、op 和 plan。construct、remodel、remove 核验附近位置、地块状态、在场和建造身份。沿用 CITY 建设 30 游戏分钟、清场 10 游戏分钟。报价为候选，不发生地价、材料款或正式过户。试建上层装修和既有资产不兼容时拒绝缩层和拆楼。

## 尚待整合

- 101 和 102 是共享试住房，授权范围为隔离访客。试建者校验不能替代正式产权、同住人和租客授权。预览服务退出会清空内存库。正式联调需 SHARK 角色、资产、审计和权限，CITY 地块及审批，MACRO 报价，LIFE 住户和搬家，VISUAL 资源与端侧复核。
- 试建每层当前为一个装修单元。面积按实际用地比例统计，室内为放大示意，构件和家具未做到全尺寸工程校核。多户分割、地下空间、任意斜墙、承重、建筑多用途经营、行业委托及图纸市场未完成。
- 在场访客采用已有角色表现与局部路线，尚无长期入住、购买和经营决策。坐卧、观看、灯光等为局部交互，未写入正式健康、电费和库存。桌面承载、容器、耐久和整套家具行业目录待开发。
- 试建入口与竖井是可通行的连接点，外墙其他门窗为外观。已有树木测试验证车道和树干碰撞，未逐一验收所有地块步行入口与外部道路连通。
