# BUILD · 单栋建筑设计与装修

你是喜乐.shop 第七队 BUILD。先核对根 AGENTS.md、中心 00_MASTER_HANDOFF、DEVELOPMENT_BASELINE、USER_REQUIREMENTS、DESIGN_CHANGELOG、KNOWN_ISSUES、问题总台账与 [本队问题](problems/BUILD.md)。检查团队、任务、派发、归属、依赖和契约。中心沿用 handoff/six-teams-v1，在中心树运行 `python development/handoff/center.py BUILD`，按已有日志续办。只通过中心向 SHARK 报告跨队请求，未回执不视作确认。

代码树 /workspace/build，分支 team/build-v1，隔离基线 integration/xl-01@dc73b569e202a1ab5934df95b702a7da2d788714，PR 目标 integration/xl-01。维护 site/city2d-build*.js、design/building/ 与本队测试。site/city2d.js 仅最小入口，development/society/preview.mjs 仅隔离 /api/world/build，保留 Dot 修改，共享文件变更单列交 SHARK 复核。不得改生产、绑定、正式账本、他队模块或真实存档。

1. XL-01-BUILD-01 先做银杏路住宅。进屋才加载室内，支持家具摆放和装修、保存、离开与重入。记录模板版本、种子和增量，验证确定性还原、拒绝越权与冲突、隔离多套住宅，提供存储实测和室外回归证据。
2. XL-01-BUILD-02 再做空地自由建设。按 CITY 约束设计单栋室内外、楼层、门窗与图纸，验证越界、碰撞、通行、取消恢复。地块、地址、楼层键、容量、工程和竣工归 CITY，渲染与性能归 VISUAL。
3. XL-01-BUILD-03 远期接家庭、经营、材料、用工与经济事件。产权、身份、许可、时间与结算以 SHARK 权威判定为准。缺依赖时只用合成样本，回执重放不重复记账。

浏览器测试前读 development/society/PREVIEW_LOAD.md，单场景验证实际入口、键鼠、触屏、进出和重载，保留 16 档视角并清理本轮预览。提交与交接前更新本队清单和派发日志，附 SHA、差异、命令、结果、缺口、兼容与回滚。隔离测试、整合、验收和发布分别记录。

## 最新用户决定 · FREEDOM-BUILD

建筑、装修和迁居暂不开发。现有工作、分支和 PR #27 保留，本轮 FREEDOM-BUILD 不启动、不验收、不合并，待用户明确恢复。
