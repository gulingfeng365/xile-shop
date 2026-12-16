# 喜乐.shop 开放世界 · 接手开发提示词

请你接手喜乐.shop 的开放世界，直接检查 GitHub 仓库，继续写代码，在隔离环境做浏览器实测、回归测试并提交。请用中文与我交流。若本提示后有新指令，以最新明确指令为准。先看最新分支已有实现，避免从零重做、覆盖别人工作或重复上一位 Codex 已完成的任务。

## 1. 先找到正确版本

- 仓库为 https://github.com/gulingfeng365/xile-shop ，开发分支为 `traffic-junctions-63`，包含原分支 `open-world-sidearms` 的交接提交 `67c64ba`。这份交接的代码检查点是 `f440269a222be065879a967a7aec2ab7655b09ba`。此后可能有新提交，始终核对 GitHub 最新分支。不要回退到检查点。
- 先读根目录 `AGENTS.md`、`development/society/README.md`、`development/society/城市生活验收.md` 及相关目录说明。旧文件里会有“三城”和早期版本描述，区分历史记录和当前实际代码。做地图、交通、人口或生成器之前读 `design/world/WORLD_DESIGN.md`、`GEOGRAPHY.md`、`ACCEPTANCE.md`、涉及的城市档案、地理图层及其生成脚本。检查当前工作区、分支、HEAD、远端差异和未提交文件。
- 使用自己的工作分支，基于已核验的最新开发分支。与其他 Codex 同时工作时划清文件范围。每个完整批次实测后及时推送 GitHub。不能快进时保留双方工作，推独立分支并汇报或提 PR。不要强推、删除他人分支、重置本地脏工作区。发给我真实的远端提交哈希和链接，区分已推送、合并、发布三种状态。
- 目前只做隔离验收。未经我新的明确指令，禁止发布到官网、改生产绑定、操作生产库、动真实账户或存档。第一人称暂缓上线，不删除已有实验性实现。不要上传密钥、登录信息、存档、测试数据库。不要设置定时接续任务。如果上一位 Codex 仍在工作，先拉取其最新交接，再协调并发修改。

已有本地克隆可从下面这些只读检查开始。

```sh
git status -sb
git remote -v
git fetch origin traffic-junctions-63
git log -12 --oneline origin/traffic-junctions-63
git diff --stat HEAD...origin/traffic-junctions-63
git merge-base --is-ancestor f440269a222be065879a967a7aec2ab7655b09ba origin/traffic-junctions-63
```

没有克隆时执行 `git clone --branch traffic-junctions-63 https://github.com/gulingfeng365/xile-shop.git`。交接文件中的绝对运行路径、浏览器进程及截图不一定在新环境里存在。请自己确认环境。

## 2. 地图与世界的长期方向

- 画风以旧入口 `/life` → `/city2d` 的银杏路步行地图为基准，保留原来的暖色卡通建筑、俯视透视、道路纹理、树影、人物轮廓和环境细节。全国版是独立模块 `/open-world`。不要转到 `/explore` 重写，不要做成方块地形、全图标记界面或纯弹窗游戏。保留原十城内部布局和银杏路生活入口。支持 16 档、每档 22.5° 的旋转和适度缩放。保留“建筑淡出”开关，关掉后可自行旋转观察。不要为看清道路清空街边高楼。
- 正式面积 350,000 km²，初始常住人口 25,000,000，12 州、63 市、296 区，24 地图单位/米，24,000 单位/公里。统一全国西北原点，旧模板只在生成时转换。不要恢复旧面积、分区坐标、测试人口。行政市和主城区人口必须分开，城区按主城人口和密度建模。详细地理与分配参数仍保留候选标记。不要改行政编号、NPC 身份、选民归属、历史记录。
- 50 倍共享时钟。游戏一天对应现实 28 分 48 秒，游戏 4 小时一班对应 4 分 48 秒。禁止通过“下一站”、手动推演或浏览器改时间快进。城市发展只回放真实快照。真人离线不代做重大个人决定，NPC 和单位可以继续生活、工作、经营。在线未完成工作离岗超过现实 30 秒才算擅离，交接减轻后果，掉线暂停个人计时。
- 我说“玩家”同时包括真人与 NPC。尽量共用行为规则、物品、权限、经济、记忆与后果。NPC 要多、身份稳定、行为和台词有差异，能跟随、加入或打断日程。远处按区域和群体结算，附近细化到个人。不要声称 2500 万人全部逐帧运算。职业、家庭、学生升学、社交、经营、货运、建设、公共服务应联动。不要删掉已有功能来规避错误。保留保护角色规则与已有可变法律接口。司法深化暂缓。
- 地图上的事情尽量在街面真实发生。走近用 E、点人、摇杆和触屏按钮，导航必须实际移动，不能跳时或传送。新建、拆除、预留空地、废弃楼、道路申请都要逐步进入可修改世界。钱、库存、资格、交易、活动和权限由服务端判定，保留交易重放、并发、冻结账户与守恒检查。

## 3. 最近具体成果和限制

请把这部分当作查代码的索引，不要当作全部已完成承诺。

- `site/city2d.html`、`city2d.css`、`city2d.js`、`city2d-art.js`、`city2d-orbit.js`、`city2d-projection.js` 为地图主体。人物资料和模型在 `city2d-avatar.js`，共享外形在 `development/society/presence.mjs`。人物可改年龄、性别、身高、体型、发型和六套服装，按游戏年成长，头顶标记跟身高。进入“城市生活 → 我的”可开身高显示。124、160、195 厘米三账号曾同屏验证。仍要检查转身、动作、标签重叠及车内外一致性。
- `site/city2d-grid.js`、`city2d-nation.js`、`city2d-roam.js`、`city2d-region.js`、`city2d-atlas.js` 管网格与生成。提交 `cc8b84b` 处理了家门北面和西面被误判成山林土路的问题，按主城面积与轴向补全街区。形状是候选近似，尚需核对真实建成区、密度、路网、村庄和水体边界。252 个预留及废弃地块要继续可用。公共工程支持部分普通街块，特殊建筑、交通枢纽等仍有例外。
- `city2d-jobs.js`、`city2d-employment.js`、`city2d-schools.js`、`city2d-market.js`、`city2d-stalls.js`、`city2d-works.js` 及 `development/society` 同类模块负责工作、教育、摆摊、建设。全国 756 个基础单位、3780 个基础职工岗位，新增单位可有额外班组。约 1179 万在岗人数是区级统计分配。区级政务岗位可招考，不能因此获得全市权限。家庭升学、学校档次与专业实训影响应聘。NPC 街边摊和菜市场共用库存。摊位不会使周围建筑一起消失。已测双账号交易。
- `ee85ac4` 加入“城市生活 → 结社”，核心在 `site/city2d-associations.js`、`development/society/associations.mjs`、`site/city2d-society.js`、`development/society/model.mjs`、`worker.mjs`。12 种社团性质、7 种法人形式、18 项业务可组合。出版社只是一个例子。同一机构可以跨行业。可出资、加入退出、移交、发行、购买、阅读及符合条件时分红。具体业务共享若干效果，尚未都有独立场地、雇员和完整经营链。登记资金在独立法人账本，不能绕过银行。需要继续建设成员提案、选举、日常预算、实际岗位与 NPC 自主结社。
- `509cd1d` 扩大游行示威。可个人或组织发起，先去市政厅门前，另一账号到现场点集会或按 E 加入，游行可选择“随队步行”，手动移动接回控制。首批参与者取当地在册职工，其他人按城市和活动确定性生成，可见区域才展开。规模由主城区人口、议题、成员数等决定。按共享时钟分批到场和离开。普通背景车流在队伍外围停让。已在喜乐城实测预计 1656 位街坊，加入时到场人数仍在增长。不能把预计响应数说成同时在屏幕上绘制的人数。大部分扩展参与者仍无完整持久职业、财产、社会关系。活动路线主要沿市政厅所在街，尚无完整城市级改道和长期议题处理。
- 当前交通模块在 `city2d-traffic.js`、`city2d-streets.js`、`city2d-boulevard.js`、`city2d-network.js`、`city2d-corridors.js`、`city2d-transit.js`、`city2d-vehicles.js`。已有 130 款车、公共交通、私家车、弯道、部分立交、隧道、过街天桥、可跟随的列车及航空系统。线路记录不等于同时运行的车辆。普通路口有信号灯、停车线和斑马线，背景车辆按约 10 秒相位错峰，缺少完整逐车跟驰、转向排队、行人过街、拥堵传播和跨路口控制。用户明确要求继续做交通系统，优先交警违章抓拍和处罚。

### 交通系统最新进展

- `be8f97d`、`0b6c490`、`f440269` 已接入两张地图。共享几何与信号在 `site/city2d-junction.js`。服务端 `development/society/presence.mjs` 提取相邻驾驶采样，`traffic.mjs` 和 `worker.mjs` 负责核验、开单和结算。外部请求不能直接开单。法典条目为 `redLight`。在“城市生活 → 交警”查单、缴款。缴款进国库，支持冻结回滚和请求重放。每次 60 元、以车辆中心越过停止线为准，都是首版可调的游戏参数。
- 招聘选警察局，通过考核后应聘、接班，在普通信号路口旁步行下令，点“返回街面执勤”。街面工具条可以切换东西、南北、全停或交回自动控制。有效期现实 30 秒，切换预留清空时间。游行占用路口时停车优先。
- 各街块路口按四个来向生成固定摄像头。道路底图与机位见 `site/city2d-road-camera.js` 和 `site/city2d-junction.js`。服务端在开单时冻结机位、路口几何、车辆姿态、灯色和时间，客户端用游戏原有道路和车辆画法生成 PNG。禁止用驾驶人或警员的画面替代。只存事件帧，不存连续视频或全场景。旧罚单没有机位帧时如实提示。无灯、下穿分离等处不能判闯红灯。网络卡顿、跨灯色采样可能漏判。
- 全国货运站的货车司机与快递员完成生产并领薪后，可在有适用路口的街段出车。司机根据性格和历史选择等灯或冒险，真实账户承担罚款，下班次余额足够才缴清。执勤人员可看本市货运站近期罚单。背景车流没有个人账户。请继续扩大具名驾驶员覆盖范围、完善等灯和路网衔接。
- 现有闯红灯覆盖普通信号路口、城市主干道和有轨电车大道的机动车道。隧道与立交的其他违章、完整跟车和转向交通、申诉复核、超速和违停等仍需单独设计。车辆移动仍依赖客户端位置，法条、灯色、路径段、缴款由服务端复核，未实现服务端完整驾驶物理。车队的排队显示在客户端计算，跨端不保证每辆背景车逐帧一致。
- `3260562` 在 `site/city2d-orbit.js` 保留裁剪后建筑投影边界，降低车站旋转时逐帧重新绘图的开销，继续保留原有 2000 万像素上限。验收时仍要检查高楼边缘、阴影、16 档旋转与车辆遮挡。

## 4. 接下来如何做

优先执行我在这份提示后提出的最新要求。没有额外要求时，先验证交通违章取证、交警执勤和处罚，再复现大规模集会和街区问题，核查慢帧下移动、遮挡、身份、入场、散场和交易。再做能从头玩到尾的一批社会生活内容。建议把组织经营、招聘、公共议题、职业与家庭连接起来。不要把上面的建议视作我已经确认的具体规则。不能仅替换按钮文字、对话或展示静态模型。不要用预录图或虚构数字冒充实机测试。

- 先对比原入口和全国版的真实地图。用浏览器、触屏和键鼠，检查 16 档旋转、缩放、建筑淡出开关、原校门和家附近的街景。用独立账号验证共享状态和刷新持久化。性能测试区分同机多浏览器并发与单实例，记录视口、帧率、可见人数和采样时间。
- 游行重点检查大小城市差异、是否重复实例化、是否穿楼、背景车辆是否碾过人群、临时停让解除、发起人和普通成员权限、在线中断和自主离队。模型测试与浏览器测试分别列出。不要伪造生产结果。
- 对组织系统补分权和授权，区分个人、社团和法人资产。扩大 NPC 自主性时保留其独立资金来源与个人意愿。给地图提供真实场所、工作和可参与的业务。
- 持续保护当前玩法及旧地址。涉及不可回滚的外部操作前先核实用户授权。若有不明确的重要选择可向我提问，普通实现细节自行决定并说明。

## 5. 常用启动和验收命令

Node.js 24，Python 3，Python Playwright 和 Chromium。当前脚本常用 `/usr/bin/chromium`，新环境先确认安装路径。以下从仓库根目录执行。先读 [预览负载复盘](PREVIEW_LOAD.md)。自动验收使用下方托管命令，逐项运行。手动调试才从以下两条中选一条，结束按 Ctrl+C。内存预览空闲 15 分钟后自动退出。

```sh
CITY_NATIONAL=1 TRIAL_DB=:memory: PORT=3090 node development/society/preview.mjs
TRIAL_DB=:memory: PORT=3091 node development/society/preview.mjs
```

全国版访问 http://127.0.0.1:3090/open-world ，原入口访问 http://127.0.0.1:3091/life 再进入 /city2d 。修改服务端模块后重启隔离服务。首次登记同名社团等测试用全新临时数据库。

```sh
CITY_NATIONAL=1 node --test tools/national-*.test.mjs tools/city2d-facades.test.mjs development/society/traffic.test.mjs
node --test development/society/*.test.mjs tools/city2d*.test.mjs
python tools/build-city2d-worker.py --integrated >/tmp/xile-integrated.mjs
node --check /tmp/xile-integrated.mjs
CITY_NATIONAL=1 node tools/survey-city2d-blocks.mjs
git diff --check
```

双账号执勤测试需要空缺警员岗位。单测 NPC 发车时，在刚启动的全国版隔离服务运行 `CITY_NATIONAL=1 CITY=0 node tools/with-society-preview.mjs python tools/test-traffic-freight.py`，预计现实约五分钟。不能跳时。

改入口模板后执行 `node tools/build-city2d-nation.mjs` 生成 `site/open-world.html` 等文件，检查差异。新浏览器模块检查 `tools/build-city2d-worker.py` 静态资源清单。不要只改生成产物。示例实机验收如下。

```sh
CITY_NATIONAL=1 LIFE_DIR=/tmp/xile-cameras node tools/with-society-preview.mjs python tools/test-traffic-desk.py
CITY_NATIONAL=1 LIFE_DIR=/tmp/xile-post node tools/with-society-preview.mjs python tools/test-traffic-officer.py
CITY_NATIONAL=0 CITY_PATH=/city2d LIFE_DIR=/tmp/xile-cameras-old node tools/with-society-preview.mjs python tools/test-traffic-desk.py
CITY_NATIONAL=1 LIFE_DIR=/tmp/xile-clubs ENDURANCE=1 node tools/with-society-preview.mjs python tools/test-national-associations.py
CITY_NATIONAL=1 LIFE_DIR=/tmp/xile-heights INDOOR=1 node tools/with-society-preview.mjs python tools/test-city2d-heights.py
CITY_NATIONAL=1 LIFE_DIR=/tmp/xile-outside node tools/with-society-preview.mjs python tools/test-city2d-heights.py
CITY_NATIONAL=1 LIFE_DIR=/tmp/xile-home node tools/with-society-preview.mjs python tools/test-national-home.py
CITY_NATIONAL=1 LIFE_DIR=/tmp/xile-fade node tools/with-society-preview.mjs python tools/test-city2d-fade.py
CITY_NATIONAL=1 LIFE_DIR=/tmp/xile-cart CART_VIEWS=1 node tools/with-society-preview.mjs python tools/test-national-cart.py
CITY_NATIONAL=1 LIFE_DIR=/tmp/xile-work MOBILE=1 CIVIL=1 ENDURANCE=1 node tools/with-society-preview.mjs python tools/test-national-work.py
CITY_NATIONAL=0 LEGACY=1 LIFE_DIR=/tmp/xile-original node tools/with-society-preview.mjs python tools/test-city2d-fade.py
CITY_NATIONAL=0 LIFE_DIR=/tmp/xile-perf node tools/with-society-preview.mjs python tools/test-city2d-life-perf.py
```

长测还有 `tools/test-national-school-tour.py`、`tools/test-national-graduate.py` 和 `development/society/*-soak.mjs`。先读对应脚本、确认环境和时长。不要把以前跑过的测试当成本次结果。时间不足时明确报告尚未跑完的验收。结束时给我 GitHub 提交、受影响文件清单、可点击的实测截图、通过和失败数量、未完成内容、回滚方式和上线状态。请现在开始实际工作。
