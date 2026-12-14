# 游戏内婚姻登记及电子证书

该接口仅用于喜乐世界游戏中的民事登记，与现实法律无关。没有公开检索、主动通知、账号身份写入、余额或其他资产联动。申请必须由本人提交，接受必须由对方使用自己的账号确认；发起人只能撤回，对方可拒绝。性别不是资格条件，不读取现实年龄、地址、证件、联系方式或名称。

- GET `/api/world/marriage-certificate`，仅经现有 `__Host-xile_session` 验权。返回 `{ok,ownUid,activeCertificate,incoming,outgoing}`。可见 UID 是原 Accounts UID 加 100000。待确认项 `{id,peerUid,stage,createdAt,updatedAt}`；证书 `{id,peerUid,issuedAt,stage:"issued"}`。待确认列表不含已解决记录。
- POST 同地址，站内同源。提交 `{action:"request",targetUid,requestId}` 或 `{action:"accept"|"decline"|"cancel",applicationId,requestId}`。requestId 由浏览器每次创建 UUIDv4，可安全重试；成功响应另包含 `applicationId,replayed`。已签发记录不能通过取消申请删除。
- Accounts D1 的约束、命令记录与触发器在同一事务内签发唯一证书，并登记双方各自参与记录。竞争申请在一份证书签发后标为 superseded；不修改之前已签发证书。没有后台替用户点确认的接口。

测试：`node --test game-marriage.test.mjs`。所有身份为内存 SQLite 合成数据，不触碰线上居民。
