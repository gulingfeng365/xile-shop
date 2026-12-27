# 医院收费的操作校验

基于 `e4c75a42` 的全国地图正式模式。只改 `development/society/model.mjs` 的操作分流。护理仍使用 `type=clinic`、`firm`、`request` 三个字段，义务清洁还要有原来的 `op`（`clean-start`、`clean-finish` 或 `clean-cancel`）。导诊、转诊、挂号、科研以及有歧义的其他字段不得触发收费。请求编号、权限、到院位置、库存、余额、收据防重与清洁任务仍由原逻辑校验。缺失或非法的请求编号依旧先由 HTTP 层拒绝。

## 本地复验

Node 24 下使用内存 SQLite 和模拟角色，测试禁止外部请求。以下命令直接读取工作区源代码。

```sh
CITY_NATIONAL=1 node --test --test-isolation=none development/society/world63-formal-clinic.test.mjs development/society/world63-formal-sanitation.test.mjs tools/xl32-g08-clinic-intent.qa.mjs tools/xl32-g08-clinic-packed.test.mjs
```

在单独的未修改基线副本中，拷入本次 QA 脚本后运行 `node tools/xl32-g08-clinic-intent.qa.mjs --baseline`。符合护理条件的合成角色发送 `op=queue`，旧入口返回 200，扣 12，医院库存减 1。新入口拒绝 28 种误用，存款、现金、库存、健康、体力、收据、清洁需求和版本不变。正常护理并发或刷新只扣一次，原清洁领取、取消和完成保持可用。这些结果只反映本地样本。

## 历史压缩主模块

`tools/xl32-g08-clinic-packed.mjs` 提供纯文本转换，供仍在使用 R525 护理和 R526 清洁分支的制品核验。它和按修复后的源码重建是两条独立路径，不能重复叠加。静态解析两份历史装配数据可重建相同区域。R594 增量未收录该区域，无法据此证明后续任一实际版本仍匹配。

```js
const result = await patchClinicMain(previous, {expectedMain});
const checked = await patchClinicMain(result.body, {...result.report, reverse: true});
if (checked.body !== previous) throw Error('rollback mismatch');
```

`expectedMain` 来自独立核实的旧主模块 SHA-256。转换检查签名、两份逻辑模块散列、分支唯一性及完整区域散列，失败时停止。可提供 `expectedTarget` 检查已确认的新摘要。请勿用历史或模拟主模块代替当前制品。回退时恢复上一个完整制品，或对已核实的新主模块用原报告反向转换。撤回 Git 提交即可恢复旧源码，无数据迁移，不回写历史交易。
