# R1245 当前模型与正式场景证据接线（纯源码候选）
## 原正式基线
实际官网 R1245 version `5ffff109-81d1-4ef8-ab65-66f38e1db248` 为 100% 流量；只读获取实际71个模块的 SHA256 后，与原正式 R1245 typed source 71/71 一致。canonical typed MIME 原 SHA256 `6d56801f19cd7260de98075cb9a7a325dfad60edcce9d1d111d3a5ad0f100a98`，36,842,031 B。Worker 主源 `b8c8801bcace89bee8c5ea1eb0d5f56861cd3e85edec88a35aefc9b9ce25b97f`，沿用已发布现代地图、巴士/地铁等源，不回退 R1245。

## 源码合并内容
- #2352 原 lexical current-initializer 私有读取闭包，组件可被编译组合但本分支**不绑定任何 anchor preview 审批**。原 combined owner 需要新增一个 `npc-formal-anchor-current-owner.mjs` 同一 Worker 内部 JS module；没有新增 Worker/route/binding，不注册/初始化人口。
- #2361 + #2369 原 current model proof、同一 frame/真实 current overlay 最终复核、未知而不是旧回执冒充 current 证据；原 model-only 权利语义保留。
- #2372 只在实际原 compiled current owner 单例绑定现有 selected model 读闭包，接原正常 scene reader，不另建 owner、原私有签名 scope/物理 DB 约束、原 route、原批准保持。
- #2370 实际正式街面身份的 on-duty/occupation 证据修复：off-duty 不再误报 on-duty，不能推导实际岗位到场、权益、住宅或资金。匿名模型路径仍 model-only。
- **排除 #2366**：尚需专项迁移的三个索引在此不应用。本组件不运行任何 DDL，不凭模型数据扩大真实 NPC 或公开隐私。

## 组装/反向复核
`tools/compose-r1245-current-scene-release-source.mjs` 接受准确完整71模块的原官方只读或 fully typed MIME 形态，严格核对全部文件名、headers、module hash，禁止模糊 ref/混合 MIME/额外模块。调用参数为原历史 selected reader 源 SHA256 `25c908c5943a1ed8ab7bd5f0aa6926e2140a2f0b6f82bd1890ad09bf1ba86691`（原 #1492 前的 `development/society/world63-pop-selected-compact-scene-activity.mjs`，blob 9b14090e187fb3dae7bd360594af67446dd1be6f），#2369 已审查 reader 源 SHA256 `9bb00bafa91595fabb9afb5c6d3a92898d1fb093a54dced020b27dc696ffbc68`（blob ad87bf4c47d2bb83c39aae3882d79a39f8a26321），#2352 helper 源 SHA256 `9b28ca3ff55cc3729022d7cdfc8107b00cb66397498e1e4daa689c6f4e6de00b`（blob cffd932b8233440499271d55894b0c786795e784），并复用四个既有 exact composer。输出 `candidate,restore,proof`；若输入为原官方只读 name-only header，输出仍是**只读源码证据**，不是 upload-ready typed MIME。统一正式发布仍需使用准确 typed artifact、核对现役部署/原绑定/权限/备份及 #1975 唯一槽。

实际原 canonical source 在 shared cloud 仅执行 Node 纯源码组装，无 Worker/game runtime/真实 D1 操作。完整候选 36,860,394 B，typed MIME SHA256 `27c81a92346ac0e1d19bd6c493907ca113fe6438c8c5b29b9058f7efee73c156`；72 modules，68个未修改原 module body 字节一致，71个原 header 字节一致，多1个合法 typed private JS module；原签名 scope module 逐字不变。精确完整逆向恢复原 MIME 与原71个 digest。主源 #2372 在实际 R1245 位置 [2531250,2531856)、[2535456,2535630)；原 scene/source 其他 marker 保留。原/候选 manifest hash `1e491c05201dd6b4f46401636ec91a7c7a1ec290b4fbc7400b706b8ae73d75b8` / `447711974be383ae82b6fab304f92cffae8685fc5df0b1d3c427d24ad9d99986`。4个修改/新增完整 module 分别执行 `node --check --input-type=module` exit0；精确 SHA 与 bytes 见 proof.json。源码组装预检独立核对可逆性，未写出生产 artifact/上传或游戏执行。

## 验收边界
本候选只修真实现有 read path/标签；原正式 current signed scope 仍 ≤1,322分片/599,999初始化模型人数，并非2500万实际街面人物。若原 real current receipt、原批准/物理 DB/合法 observer/身份/overlay 未核实，应保持 unknown，不造假身份、actualMovement、attendance、residence、income、position 或令牌。实际正式安装/QA尚未完成；必须由统一发布者在原正式现役入口、原正常账号和真实可读 current receipt 上验收。没有新 preview grant、批量迁移、写队列启动或角色账户操作。
