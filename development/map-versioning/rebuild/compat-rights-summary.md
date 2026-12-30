# 原权利持有人脱敏汇总接续（未接生产）

本适配器复用 `createReleaseGate` 原来的 `owner.readRights(scope)` 契约及 `migrationReviewAuthority`。没有新 HTTP 路由、数据库查询、角色授权、签名、发布动作或正式数据写入。只在原持有人可信进程中接入。

## 当前实物缺项

2026-12-30 北京时间16:19前后实际官网 Worker 71 个模块与 91 个绑定只读检查（公开配置/模块标识，不取账户、凭据或个人记录）不存在全国六类权利收据读取/验证实现。

- 原 `owner-address-inventory` 是绑定的 5,743 处地址登记/90 组进度；需原站长身份、签名专项，非人口、正式住宅权利、车位全量审查。
- 原 `owner-rural-housing/rights` 只适用于固定旧农村物理目录，需站长原权限、固定分组；现役未绑定该模式。
- 原 `owner-initial-housing` 必要专项配置签名绑定未在现役；既有住宅预检每次仅最多64处，不是六类全量证明。
- `reviewHolderMigration` / `reviewAddressCoverage` 只能验证其实际提供的源，回执明确 `allPrivateSavesVerified:false`。既有原发布门禁的 `readRights` 是可信原持有人必须提供的回调，不能用当前数据库 COUNT 或旧封版的 null 值替换。

## 接续契约

`createOwnerRightsSummary({ readFrame, authorizeRead, readReceipts, verifyReceipts }, migrationReviewAuthority)` 返回可交给原 release gate 的只读回调。不存在四项合法能力时返回缺源、无全量证明、各数量为 null。

- `readFrame(scope)`：正式相同 epochId、epochAt、worldVersion、worldMs、geometryDigest。
- `authorizeRead(frame,pin)`：原持有人已经批准的只读权利范围。
- `readReceipts(frame,pin,scope)`：原持有人内部计算出的当前完整脱敏摘要，不向此层提供任何住址、角色、资产、车牌或私有状态。包含同一 frame、pin、direction、sourceRevision、296 districtIds、原完整性/冲突/程序住址证明、sourceInventoryDigest/recoveryInventoryDigest、六类 `categories`。每类 `source/verified/mapped/recoverable` 是各自 `{count,identityDigest,evidenceDigest,complete}`，类别另有独立 `inventoryDigest`。identityDigest 对原记录集合，不是新目标 ID；各阶段独立证据摘要由原持有人生成，不能由本适配器发明。缺失项可不提供；null 与实际零数分开。
- `verifyReceipts(row,frame,pin,scope)`：原持有人真实认证上述每阶段的来源、身份集合、完整性、独立回滚/恢复证据和额外权利回执。**不是**仅检查格式、比较 count 或返回 true 的空回调。两次读取需要真实重新观察当前收据而不是浏览器缓存。
- 退役车位与补充地址继续走原 `verifyRetiredParking` 和 `verifySupplementalInventory`；正式 release gate 的其他授权、验收、互斥及回退规则保留。

`reviewSuppliedHolderCounts(options, migrationReviewAuthority)` 则直接调用原 holder verifier，统计本次真实提供且验证/投影的记录，source/recoverable 始终未知。其输出**不能通过发布门禁**，不把权限、住宅参考次数或回退副本误作全国权利证明。

## 验收边界

纯逻辑部分在云机离线时、使用隔离 JS 对实际新增函数体与原地图 pin/相等/退役及补充规则进行了明确 synthetic receipt fixture 测试：5/5（授权缺失、六类形状、缺项和同数异集合、错误 pin/变化收据/帧和原始数据泄漏拒绝、额外正式权利证明）。这不是原持有人认证、数据库实测，也不是 Node 完整模块加载。

云机恢复后须执行：

```sh
CITY_NATIONAL=1 node --test development/map-versioning/rebuild/compat-rights-summary.test.mjs development/map-versioning/rebuild/compat-holders.test.mjs
```

新增 holder 测试复用仓库隔离真实 SQLite 角色/产权/租住/家庭/车辆 fixture，核固定 supplied 统计且原数据未写入。目前未能运行该完整 Node 测试（云电脑 offline）。不部署此候选，不闯入已禁用或他人授权入口，不把缺项填成零。正式完整六类必须等独立原持有人真实给出合法同 pin/frame 的脱敏收据。
