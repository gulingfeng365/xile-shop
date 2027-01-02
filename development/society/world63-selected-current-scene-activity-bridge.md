# R1244 既有 compact 场景的 current model 回执接续（源码）
## 实际来源与问题
实际已部署 100% R1244 version `127ab292-267d-41a2-9dad-19140f3ecfc3` 的 `pop-formal-current-activity-owner-runtime.mjs` SHA256 `5098abc8db9eb8680cfc7492f8ea5f44ddfa427750e76e5bee80a03055f50ed7`：`createFormalSelectedCompactSceneActivityReader`（原完整源码 blob `9b14090e187fb3dae7bd360594af67446dd1be6f`）只使用旧 M3 scheduler、`world63_pop_activity_tick_v1` 及旧审批，完全没有当前 R896 `world63_pop_current_activity_tick_v1` 的分支。存在新的 current receipt 时旧分支仍可能报告旧的历史意向。两者均为模型意向，不是实际人物活动。

本候选只改现有场景 owner 已选出的最多12个模型身份、最多4个分区的私有意向证据读取。继承原 C38/compact/source/frame/本人视野/occupied/overlay/collision 检查。对准确现役 current-segment schema 的 composer 启用新 fence：若该分区已经有任何 current head，无论新证据暂未接线、未验证、撤销、过期或读取失败，旧 receipt 不得冒充该分区最新模型证据；最终退为 unknown。未安装该 schema fence 的旧历史源码调用保持原路径。

## 原 current owner 接线
`tools/compose-world63-selected-current-activity.mjs` 只接受上述实际 packed SHA，或 #2352 精确候选 SHA `00719b99d877a1834548a8ad85a6bf6651a725d19d8494f4073975234e7f3777`。它精确替换原 inline reader、复用原 owner lexical `approved`、`readBaseline`、`validPartition`、`rowHash`、`headSQL`、`worldSQL` 及 `currentSegmentAuthority`，只增加 private selected current read 能力及 server-only 一次绑定 callback；不输出原 authority、原 initializer/owner 或写能力。后续统一集成时，编译官方 main 以 `createSelectedCurrentActivityPrivateBinding`（仅内部绑定和读取）将 `bindPrivateSelectedCurrentSceneReader` 交原 `createCurrentModelSegmentRuntime`，再将 `readCurrentModelHeads` 交目前真实已授权 scene 的 `createFormalSelectedCompactSceneActivityReader`。未绑定时默认不读 current owner，不创建新正式入口。不得由 request/env 任意输入 callback 或 scope。

读 current head 时只核原实际 signed private scope 中最多4个既有真实 initialized slots，原 exact DB/初始化签名/已开启 baseline 及撤销保护；过期 scope 仅核实际历史 opening 证据，不恢复其写权；拒绝不属于该版本 private scope 的 predecessor/更新 scope。原 D1 indexed state_id + sequence 查询，批读实际 processed frame/current head，核原 exact state/C38/overlay、最新 seq、rowHash、活动和 elapsed conservation、原真实 approval/time 范围以及 immediate predecessor 或原签名 C38 范围中的 currentSequence/currentHash anchor。原 b4 确认 current counts 与 F1 的 `through_world_ms` 同时点；使用原 F1 计算已经合法选中的模型意向。最终复读同一 current head 后，以当前版本/原 compact/manifest/tranche/overlay/权限撤销/当前 receipt 和原查询最新行条件统一 fence，旧/新路径均不吐出隐藏轨迹、CID、receipt、范围或坐标。不重放历史、不写 clock/实际角色，不改变既有 public DTO：`committed-at-processed-cursor` / `committed-historical` / `unknown`，始终明确 simulationOnly=true / actualPresence=false / rightsAuthority=false。

当前原 current scope 限 1,322 分片与 599,999 已初始化模型人，不是 2,500 万正式在场，本候选不新增任何 NPC 记录或权限。#2352 原 NPC anchor 审批接线独立保留。若该版本模型 owner/seed/receipt 不可读，或需要另一 scope 的历史证明，本候选诚实保持 unknown，绝不替代真实用户/NPC 活动。原正式身份、街上实际位置、到岗/消费等仍由其原有正式 owner 拥有。

## 源码预检与验收
实际官方源码纯文本 compose（不执行 Worker，不读写 D1 人员数据）核实：旧 reader SHA256 `25c908c5943a1ed8ab7bd5f0aa6926e2140a2f0b6f82bd1890ad09bf1ba86691`，新 reader SHA256 `0e70ecb2a672ea4ecb2068ea77d7bbc3090fb8f73fb13561ea1c3059211e2f90`。原官方输入生成候选 SHA256 `683dd7157e0dcd259a1ae4a7e8ed600b7437e4187a5aed9bb264ab0d6ab9e0a7`；与 #2352 候选串联生成 `7b4031b09befa6079eb5e80712e8e21a0501a1d522046597731b48b9c3a2ba1f`；原 owner handler/export 末尾逐字不变，route handler 标志数一致，旧 anchor hook 仍在。2 个 ES module 与两个实际插入的 lexical source snippets 静态 Node syntax 检查通过。未运行隔离/本地游戏、未安装、未变更正式数据库或授权。

后续正式实测仅通过现役官网的原正常场景入口：逐项核同一合法已选身份/当前模型 receipt、当前 scope revocation、scope 更新、覆盖转换，以及缺新 owner 时旧 label 不伪装；不得把模型标签当作实际人物到场。没有合法原入口或真实回执时标注待测。 
