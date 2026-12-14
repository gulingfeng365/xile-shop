# V3 正式新场：私有、可续跑分站名册准备

本候选把既有 `createC38StationProjectionV3` 接成按分片运行的私有准备协调器。
它只接受一场已核定 V3 的真实新 C38 公投，而不是 `2080-reference-dec14` 历史投射、快照试算、旧公投或临时选举。没有公开路由、没有正式签名，没有生产写入或触发。

## 调用顺序

1. 先通过现有经认证站主的新场流程，接好同场签章 C38 冻结包和新 V3 owner 授权扩展；两个独立角色正式核验交叉分配，并将交叉分配记录写入 V3 独立证据库。正式公告前才可开始。
2. `createApprovedV3ProjectionPreparation({readBoundRelease,authority,readPrivatePackage,eligibility,store,readVerifiedV3StationPlan})` 由现有私有选务流程调用。它核实同场签名、版本和未开票状态后，`missingParts(id,{first,limit})` 每次查最多 32 个编号，`projectPart(id,part)` 每次只从签过的该场冻结资格读取一个分片并立即完成不可变断点；重复运行只读回，不重复计算。此方法不启动工作流或对生产做全量压测。
3. 全部分片完成后 `assemble(id)` 每次读 16 个私有 checkpoint，使用确切 V3 编译器核对整数覆盖、格式和总人数，写入下游既有 V3 私有 digest artifact 库的页和根。新证据是 **candidate-only**，不会写正式计划、更不是实际选票。
4. `readCandidateRoot({id,planDigest,planRoot,crosswalkRoot})` 在独立 V3 角色签发前使用：要求真正的本场全部分片、主库候选根、仍未公告，以及**已经由独立角色签证的同场站点索引**。仅返回准确的同场名册摘要、目录/交叉根、逐站计划根和矩阵根。站点索引各站真实名册根必须由其独立角色核验器给出，不能从这里的人数分布伪造名册。角色侧仍需重新核验各站人数与冻结矩阵一致并签入 V3 证据库。

## 布署边界与验证

- `official-v3-projection-checkpoint-store.sql` 新增独立 V3 checkpoints/候选根表；检查日期来自 primary、正式封条仍未出现、owner V3 扩展未过期、正式独立 V3 crosswalk 证据存在、名册摘要匹配、撤销为 false。存储仅有每分片成员根、紧凑站登记人数、合计摘要；没有 CID、账户号、个人选择、密钥或投票数据。原 V1/V2 和历史审计完全不读、不改。
- `createPrivateV3ProjectionStore({db,artifactStore})` 复用原 V3 evidence 私有 artifact store，只对耐久流程开放。建议与既有服务器侧 C38 世界资格 reader 同进程，复用 `newC38EligibilityFreezeReader` 和已核验的原始 catalog，不要生成新人口或经远程 RPC 批量搬送 CID。真正排队和正式计票是独立后续，不允许用这里的登记数据冒充投票。
- 2 组合成 SQLite + Node 集成测试通过：501 个断点形态、尾分片走真实 V3 冻结编译、暂停/续跑、覆盖不全时拒绝合成、计划摘要匹配、撤销与正式公告后拒绝一切预备读取，以及明确拒绝历史 reference。另验证不可变行拒绝替换/删除。不是生产全量跑数、正式签章或正式发布。未来若安装只停止新私有活动，已有诚实证据及既有名册不删除。
