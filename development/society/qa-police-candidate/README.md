# G10 限时专用警务验收门禁（独立候选，默认关闭）
原始集成基线：2191e91a5d4ae3b6574e5533fc45bd3667e2afcb。仅由 #32 当前合并/发布负责人核对现役源码后应用 `owner-receipt-wiring.patch`，不能拿旧整包覆盖其他组。候选仅新增一个门禁模块和最小接线方案，不启用生产变量、不部署、不改表、不发权限，不涉及现实警务。
 
- QA1 只可从喜乐城警察局所在的实际街区、经核实且由服务端配置限定的公共街面小范围，自愿创建一个「请求协助」记录。既有求助不覆盖。
- 可选的另一独立已存在专用低权角色仅可在同一警局一楼、合法现有班次接手这一条有本次原生回执的记录；不得新增岗位、开启班次、派警、出发、到场、处罚等。只有原授权已经分配这一条案件给该专用警员且有独立原生分配回执时可退回；退回后本次授权全部关闭。没有原分配，则验收停在初核，绝不扩大权限。
- 维持原制造业 QA 门禁：先执行原门禁；原拒绝时仅尝试此精确合法指令。其他请求仍是原拒绝，主站及原制造通过项原样运行。其他 API（包括位置、出勤）未获得附加权限。
- 角色 UID、CID、代际、账号名、域名、普通权限、原生会话、真实到期时间及配置均必须匹配；最长期限 30 分钟。请求输入严格白名单，不接受额外字段；服务端固定三个独立 UUID，通过原生 `society_receipts` + `society_guard` CAS 原事务实现单次操作，随机新请求号不新建案件。到期、停用、退回、角色变化及权限变化均拒绝。提交时原CAS中的条件版本再次校验真实时钟、会话、专号身份、无管理员、位置（适用时）。不得公开真实配置或持久化凭据。
- 由发布负责人在获授权的现有安全运行配置中设置 `WORLD63_QA_POLICE_ACTIVE=owner-approved-qa-police-v1` 和 `WORLD63_QA_POLICE_SCOPE`（下列仅字段形状，非真实值）：`{startsAt,expiresAt,caller:{host,uid,cid,generation},officer:null|{host,uid,cid,generation,role},scene:{x,y,radius},requests:{call,reviewCall,releaseCall}}`。开始、到期为真实 Unix 毫秒；caller 必须 qa1，officer 可空且必须独立 QA 域和 UID/CID；role 为已存在岗位角色编号 0..4；scene 由发布负责人核实该专号实际街面位置，半径至多 128 现有地图单位。每次专项授权使用新且互异的随机 UUID（不可复用），不得通过请求参数指定配置。结束后移除此两项配置或关闭 flag；到期即拒绝，现有合法非金融回执留存，不删除正式记录。已经开始的单次调用不得宣称可瞬间取消；到期在提交 CAS 内再次校验。
- 本候选不授权新的域、账号、管理员、位置写、钱包、存档迁移和正式发布。A/B 负责人须使用现役版本/原回退点并遵守发布互斥。若存在可核实的其他组新入口变更，重新对比语义，保留所有原授权门禁。正式调用后通过真实专号同场景官网验收，记录精确版本和脱敏布尔结果，完成即关闭 gate，不伪造执法或上线验收。
 
## 可复现独立验收
在单独、干净的候选工作树中（不要修改发布负责人正在使用的工作区），仅将已审阅最小接线补丁作用于源码，再使用现有真实 Owner/Node 原生 SQLite（无生产连接；已使用仓库 account-tools schema）：

```
git apply --check development/society/qa-police-candidate/owner-receipt-wiring.patch
git apply development/society/qa-police-candidate/owner-receipt-wiring.patch
CITY_NATIONAL=1 node --test tools/world63-g10-qa-police-gate.acceptance.mjs
git apply -R development/society/qa-police-candidate/owner-receipt-wiring.patch
```
 
测试充分区分隔离运行和官网。未获正式范围执行、正式凭据、真实位置、在岗或同案原分配证明时，实际功能验收明确受阻；没有正式生产写入或部署。
