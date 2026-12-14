# 邮箱：站长签发或撤销游戏内婚姻证书

- 原公共服务使用双方确认；用于站长的独立接口不能凭一个人的名字操作。先用游戏账号名、昵称或公开 UID 分别解析两位玩家，若名字不唯一则拒绝。只返回可见游戏 UID、昵称及本次两人相关有效证书编号，不读取现实身份。
- 站长再次确认两位身份并送上认证会话绑定的短时核对凭证。签发不伪造玩家确认：新证书来源为 `admin`；原版双方同意证书来源为 `mutual`。若任一玩家已有有效证书，整笔失败，不修改原证书。撤销必须指明这两人当前共同的证书编号；仅删除有效成员关系，原证书、首次签发来源和审计记录保留。
- `/api/admin/game-marriage-certificates`：POST `lookup` 带 `first,second`。POST `issue` 或 `revoke` 带 `firstUid,secondUid,reason,requestId,lookupProof`；撤销另带 `certificateId`。UI 应在编辑任一输入后清除旧核对结果。最短 5 分钟核对有效期按真实时间。所有请求均验证真实站长登录和来源，操作记录数据库事务内原子更新。
- `node --test game-marriage-admin.test.mjs` 使用 4 个内存 SQLite 合成账号。不上线执行任何真实签发和撤销。
