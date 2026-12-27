# 第10组：政府治安汇总的独立服务适配与面板

接 [分工](https://github.com/gulingfeng365/xile-shop/issues/29#issuecomment-8121727356) 与 [#1092](https://github.com/gulingfeng365/xile-shop/pull/1092)（父提交 `a371ad68145896e0e60ea112d4c41c891995078c`）。本提交仅为三个新增模块/测试和本说明，依赖 #1092 的三文件真实快照统计算法；没有修改共享 Worker、鉴权、地图、数据库、排班与身份、资产、法律或发布开关。

## 分级及默认关闭

- 公共层 `publicSafetyPublicInformation` 只是静态方法/边界说明，**不含任何业务统计**。普通角色原有本人游戏接警、案件/申诉入口不变。没有普通用户统计缓存或回退。
- 政府专有层是原有当值市政办件权限的**待审批扩展用途**，不是现有权利已经包含警务统计的声明。本市政府角色1/2（原办事员/审核员）的真实已保存角色和单位由已有 `municipalView(...).mayReview` 核验，只消费其是否等于本市的布尔语义，不返回原办件队列或局部员工计数；不发政府岗位、不把预留或规划NPC当上岗。还需有效正式用户会话、同一正式纪元、CID/代次、正式时钟/处理版本、原官署工作位新鲜现有步行样本（沿用原18秒门禁与工作位），排除停职、失能、羁押、过期班次等。位置样本是原到岗辅助核验而非角色/运动权限。
- 未取得独立政府数据访问用途确认时，保持默认关闭，不在生产设置 `WORLD63_G10_GOVERNMENT_SAFETY_READ`。即使运行时配置了专用已批准值，适配函数仍须由既有 owner 入口持有其内部 capability 调用。浏览器请求、普通登录或 scope 均无法替代政府权限。无全域/其他市、按人、案号、时间筛选，未来有真实上级职务及授权再另议。
- 返回仅限五份以上粗粒度计数与到场耗时，严格再投影 #1092 已知字段，拒绝不同提交版本，敏感信息不跟随任意附加字段。合法结果仍仅表示保留警情，不是全案件史或犯罪率；实际在岗总计、完整司法统计和居民满意度在没有核验事实时呈现未知。所有读取使用私有 no-store，内部纪元/身份/职位证明不返回。

## 共享入口负责人后续接线（本 PR 未执行）

1. 按 #32 在实际 Git、Worker 和现有授权范围上协调，在既有 `/api/world/world63/society` 服务端入口识别精确 GET `feed=government-public-safety&city=<现岗位市>`。不另设公开路由。将现有 `authorizeWorld63`、`readAuthority` 依照其他现有 feed 传入工厂 `createGovernmentPublicSafetyReader({authorize:authorizeWorld63,readAuthority})`，只用服务端 `governmentPublicSafetyEntryAuthority` 调用返回的 reader。其自身亦检查路径、同源、全国模式、全部查询参数、会话以及角色；绑定中的启用值为 `owner-approved-current-city-municipal-read-v1`，只能经项目负责人单独授权后使用。不要通过请求决定回调、配置或角色。
2. 政府现有面板仅在其既有正式会话视图中按实际权限创建独立 `governmentPublicSafetyPanel({root,currentContext})`。上下文读取**自己**的已验证 `visualReturnScope`、`me.cid`、`me.generation??1`、`me.role`、本市 `municipal.mayReview` 与当前正式会话/连接状态（映射为 `visualReturnScope`、`characterCid`、`generation`、`role`、`city`、`mayReview`、`signedIn`、`live`）。CID 和代次只在内存判定界面是否仍属于同一角色，不出请求、DOM、缓存；scope 以 `X-Xile-Visual-Scope` 发送，仅为拒绝旧界面的辅助，不是认证。正式会话、角色、岗位/本市或在岗状态变化立刻调用 `sync()` 清理，退出 `close()`，销毁 `dispose()`；页面隐藏直接清掉统计，返回后不恢复旧数据。没有这些生命周期接线就不要打开政府面板。刷新只允许当时的有效上下文；旧响应、退权、失联都会拒绝；服务端还会在可能延迟的汇总后重新验证同一会话和角色。
3. 合并与正式发布仍按精确制品及项目规则。专项验收政府当值专号、本市/异地和普通专号的禁止边界、刷新/换人/离岗、现有个人接警与市政办件不受影响、正式无任何支付/写入、资源包括新面板实际发布后在桌面和窄屏核验。没有真实政府数据权限批准或可验收账户，保持服务关闭、面板不上线。

## 隔离运行证据（非官网）

```sh
CITY_NATIONAL=1 node --test --test-concurrency=1 \
 development/society/world63-g10-public-safety-statistics.test.mjs \
 development/society/world63-g10-public-safety-government.test.mjs
```

23/23（#1092 10；本增量 13 含四个执行到聚合读之后的竞态子用例）。实际仓库 `municipalView`、`visualReturnScope`、`walkingPresenceSince`、`legalAction`、`writeState` 与 Node 24 原生内存 SQLite 共同运行；仅构造隔离会话表和服务器时钟接口的等形读取，不冒称真实官网鉴权已接线。面板为真实模块在合成 DOM 容器运行，不是 Chromium/手机官网验收。双重读取身份/版本后拒绝陈旧结果（包括提交或会话在聚合中变化），验证角色/单位/工作位和所有禁区，没有实际政府结果越权。普通失败或真实后端密度超限只返回拒绝/不可用，不虚构0。合法读前后实体和回执等内容保持，SQLite total_changes 不变。

回退仅撤本次四个新增文件，依赖 #1092 保留；若未来接入先关闭专门入口并清面板，另行复核制品，不回退其他功能或数据库。

## 组合接续（最新基线 2191e91，仍未发布）

参见 [真实 owner 接线与专属 UI 槽](world63-g10-government-safety-owner-integration.md)。组合候选以原实际 authorizeWorld63/readAuthority 为固定适配器，不再只依赖合成回调测试；外部接线仍归共享持有人。历史闭环读取与保留警情只在同一次已核证快照内分列，历史源不明则显示未知，不开启历史写入。面板当前上下文额外核对实际本地 worldVersion/processedWorldMs；独立服务返回版本不得落后于当前客户端，角色／正式世界快照变更会清理旧统计。原稿三文件与测试证据保留为历史候选，后续以组合候选和最新受影响测试为准。
