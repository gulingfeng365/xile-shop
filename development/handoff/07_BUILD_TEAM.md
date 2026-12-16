# BUILD · 单栋建筑设计与装修

你是喜乐.shop 第七队 BUILD。先核对根 AGENTS.md、中心 00_MASTER_HANDOFF、DEVELOPMENT_BASELINE、USER_REQUIREMENTS、DESIGN_CHANGELOG、KNOWN_ISSUES、问题总台账与 [本队问题](problems/BUILD.md)。检查团队、任务、派发、归属、依赖和契约。中心沿用 handoff/six-teams-v1，在中心树运行 `python development/handoff/center.py BUILD`，按已有日志续办。只通过中心向 SHARK 报告跨队请求，未回执不视作确认。

代码树 /workspace/build，分支 team/build-v1，隔离基线 integration/xl-01@dc73b569e202a1ab5934df95b702a7da2d788714，PR 目标 integration/xl-01。维护 site/city2d-build*.js、design/building/ 与本队测试。site/city2d.js 仅最小入口，development/society/preview.mjs 仅隔离 /api/world/build，保留 Dot 修改，共享文件变更单列交 SHARK 复核。不得改生产、绑定、正式账本、他队模块或真实存档。

1. XL-01-BUILD-01 先做银杏路住宅。进屋才加载室内，支持家具摆放和装修、保存、离开与重入。记录模板版本、种子和增量，验证确定性还原、拒绝越权与冲突、隔离多套住宅，提供存储实测和室外回归证据。
2. XL-01-BUILD-02 再做空地自由建设。按 CITY 约束设计单栋室内外、楼层、门窗与图纸，验证越界、碰撞、通行、取消恢复。地块、地址、楼层键、容量、工程和竣工归 CITY，渲染与性能归 VISUAL。
3. XL-01-BUILD-03 远期接家庭、经营、材料、用工与经济事件。产权、身份、许可、时间与结算以 SHARK 权威判定为准。缺依赖时只用合成样本，回执重放不重复记账。

浏览器测试前读 development/society/PREVIEW_LOAD.md，单场景验证实际入口、键鼠、触屏、进出和重载，保留 16 档视角并清理本轮预览。提交与交接前更新本队清单和派发日志，附 SHA、差异、命令、结果、缺口、兼容与回滚。隔离测试、整合、验收和发布分别记录。

## 最新用户决定 · FREEDOM-BUILD

建筑、装修和迁居暂不开发。现有工作、分支和 PR #27 保留，本轮 FREEDOM-BUILD 不启动、不验收、不合并，待用户明确恢复。

## BUILD 首次接管留档 · 2026-12-16 UTC

保留 [草稿 PR #27](https://github.com/gulingfeng365/xile-shop/pull/27)，目标 integration/xl-01@dc73b56，代码分支 team/build-v1@fa605d992a31ece102c2e8f663bf03b24e341f22。未合并、未上线。中心 2c7c65a 将首次交接岗位 briefTasks 与新批次 queue 分离，7 队、54 项可回放。接管时线上 /city2d 引用 r64，整合树 HTML 引用 r79，不能据此确定线上提交。CITY #22、LIFE #23、VISUAL #24 都有独立的共享文件修改，应以三方差异审查。不要把整合树的旧任务登记覆盖回中心。

- 0af6ce4 接入原家门和试用会话，保留 /home。0c7932f 增加 102 室、按户资产核对与室内人物。site/city2d-build.js 为场景，-editor.js、-art.js 为编辑及共享绘制，-model.js 为冻结的 v1 局部整数几何和差分，-migrate.js 为回读。development/society/build-preview.mjs 仅由隔离 preview.mjs 提供。访客共享样本访问，不代表正式授权。
- 823c9a9 将图纸、施工与试建楼层接入已有全国地块。site/city2d-build-plot*.js 负责 12×12 格逐层绘制与旋转，-site.js 适配道路地块。development/society/build-site.mjs 核验位置、阶段、试建者与楼内占用，施工使用原世界时钟。设计预算不扣款。楼层格数、时间和预览账户均不是正式经济参数。
- b8601c7 的 design/building/STORAGE_BENCHMARK.md 与 storage-results.json 保留 24 组合成负载的实测。后来添加的非默认套号映射表和试建图纸表未计入，勿据此外推全国库总量。迁移工具仅在隔离副本校验，不覆盖原库，不能用住宅两表替代银行和审计全库回滚。
- 原有浏览器证据来自 tools/test-build.py、tools/test-build-site.py，鼠标与 Chromium 横屏触摸事件，未用物理手机。未完成真实产权、授权访客、正式施工结算、全套家具行为、多层室内装修联动、已在场客户端实时推送、防离线占用冲突与跨队整合。现有分支仅保留，不作 FREEDOM-BUILD 验收。
- fa605d9 为道路专项，修复建筑边树木越过路缘和碰撞残留。独立复核用 CITY_NATIONAL=1 node --test tools/city2d-build-verge.test.mjs。代码可单独挑取，需与 CITY 的 region.js 及 LIFE 的道路几何比对。

## 范围修订 · 2026-12-16 21:26 UTC

用户在 BUILD 原会话明确回复「本对话继续建筑与装修开发，其他团队暂停」。因此只恢复本对话 XL-01-BUILD-01 和 XL-01-BUILD-02 的隔离开发。FREEDOM-BUILD 不领取，不要求其他团队启动建筑、装修或迁居，不改变 SHARK 的审核、整合和发布权限。上方暂停记录保留供核对顺序。

## 05:26 UTC+8 · 澄清暂停范围

用户在小鲨对话澄清：只是不让小鲨本人开发建筑系统，不限制其他人。此前写成 BUILD 全队暂停的记录已撤回。BUILD 可按原分支、PR #27 与既有授权推进；这不是一次新派发，不改变部署或验收授权。

## 隔离分支检查点 · 71e55cf

- 共享中心后续 2a5191e 补充 SHARK 自身暂停范围。本会话仅维护 BUILD 现有 PR #27，未派发他队任务。最新交互入口、数据和限制见游戏分支 design/building/BUILDING_DESIGN.md。整合仍为 dc73b56，未合并、未上线。
- bd347c4 把装修接入逐层试建住宅。site:建筑UUID:层号 使用独立差分。进入只读当前层，在场每三秒带 since 同步，编辑期间挂起。24e9d7d 对照建筑修订和装修修订处理旧连接。5eac30e 把互动点分配给可从入口抵达的家具正面或侧面，排除隔墙与竖井重叠。
- 2f16ff1 本机图纸仅复用设计，不转移资产。不同人改不同对象可合并，互相冲突则保留草稿。05e7984 支持每层独立外墙。71e55cf 以内容摘要复用不可变图纸，旧内联数据和新引用可混读，备份时展开。十万份相同设计及套号映射的临时库从 130170880 降为 46931968 字节。仅此附加样本，原 24 组详见 design/building/STORAGE_BENCHMARK.md。
- 档案与楼层测试 8 项通过，全国回归 51 项通过，world/verify.py 通过。新版浏览器验收待唯一预览的跨城长测结束后串行复验。禁止使用以上内容宣称正式授权、正式交易、物理手机验收或生产存档已接入。

## 交付检查点 · 62cfb7361dcaa4592f11ca5869d5caaf3b385696

team/build-v1 → integration/xl-01 的草稿 PR #27。仅提交两项隔离子集待审查。游戏分支 design/building/ACCEPTANCE.md 给出运行命令、原图及采样。BUILD 42、全国 51、政策社会等 43 项 Node 测试通过，地理验证通过。桌面和横屏触控通过装修、双客户端冲突、独立套号、两层试建与同址重建请求。另验竖屏触摸复制沙发。无物理手机或生产环境结果。

1000 轮隔离写入，读/写 P95 为 2.98/12.90 ms。100 次移动仅一个当前位置，101 条含购买的回执，室外世界正文不变。跨城长测行驶约 149 公里至松塘市，通过。浏览器进程内存增长仍需往返分析。接手先看此 SHA 后的增量和 SHARK 整合冲突。下一步对接稳定单元、正式访问与资产、每层多户分隔、建筑真实尺度及 NPC 行为，不能把临时访客和候选报价迁入生产。

## 整合预检

使用 git merge-tree --write-tree --name-only --no-messages 62cfb73 对比当时各远端头。integration/xl-01 dc73b56 可直接合并，CITY 8c26a95 存在两处冲突，详见 BUILD-P007。VISUAL 247e2a9、LIFE 612d8cb、SHARK 9668cc4、freedom-shark 6774ac9、GEO 13986b3 和 MACRO abb97fa 未出现文本冲突。这是逐分支差异检查，尚未联合运行，也没有修改其他分支。
