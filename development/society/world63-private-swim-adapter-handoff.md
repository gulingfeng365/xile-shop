# 角色私有泳资：正式源码默认关闭的只读适配器

本支仅接同一源码 `world63-auth-entry.mjs` 的既有授权 GET `/api/world/society`。当前 Worker 生成入口仍是 `world63AuthEntry(files)`，没有安装泳资来源、开关、路由、写入、训练设施或生产数据变更。默认状态不多读、不改变 R139 的既有投影；显式安装并管理该字段时，无当前可信记录才投影为未知，不能回退到练习、旧字段或玩家声明。

私有来源必须由服务端构建时显式安装，读取路径需同时匹配真实登录会话、本人 UID/CID/代际、正式纪元、角色世界版本、注册课程/签发者和权威泳资修订。正式来源不读取隔离练习回执。公开响应仍只使用已有本人泳资布尔，不含令牌、令牌哈希、私有会话绑定、泳资修订或原始回执。现有 `visualReturnScope` 是角色本地回位范围，不区分同一人的不同登录，会话另做私有校验，不扩展公开 scope。

## 与 3fd69d9 接续读的独立融合次序（尚未合并）

1. 先确认合并基线，保留最新 `world63AuthEntry` 已上线的既有选项和资产路由。两支不互相覆盖文件，不将分叉完整文件直接覆盖。
2. 在模块导入区分别保留 `world63-continuation-read` 和 `world63-private-swim-adapter`。原 `authorizeWorld63` 公共给内部调用方的返回仍是 UID 或拒绝响应；合并泳资的私有当前会话读取辅助，不把公开 visual scope 改作会话。
3. 合并同一个 `readWorldView` 的函数签名：保留独立的 `readOwnContinuation` 与泳资私有上下文。在已授权的现存角色 `view(state,user,...)` 后，以原本共用的 `epoch` 为锚，接续仍只写响应上的 `continuationPreview`；泳资只在已算出 `visualReturnScope` 后更新本人已有的 `me.sceneCondition.swimTrained`。不共享签发、修订或启用条件，不改时钟/回位、健康、护盾或既有其他响应字段。
4. 在 `world63AuthEntry` 的 GET 分支保留 POST 405、鉴权和 admission，不追加路径。分别保留 `readOwnContinuation=null` 与 `privateSwimQualification=null`。只有安装经注册的泳资读取器时才为此次 GET 取得额外私有会话绑定；继承读取需要它自己原批准的范围。新角色/未初始化仍不走任一已存角色资格读取。
5. 融合后按默认双关、仅泳资、仅接续、分别获授权后双开四组回归。核对双关时响应/查询没变，其他旧功能仍可读取，POST 仍拒绝；任何来源、角色、会话或修订错配都不串出另一项结果。此步尚未执行，不能算融合验收。

本支可复验：`CITY_NATIONAL=1 node --test development/society/world63-private-swim-adapter.test.mjs`。以实际只读 GET 接口和本机隔离 SQLite 运行；测试的受信签发者是合成夹具，不能用来认证正式用户。下一门槛是经授权并确认为真实的正式来源和可一致更新的泳资修订，其次才是批准的整合与官网验收。
