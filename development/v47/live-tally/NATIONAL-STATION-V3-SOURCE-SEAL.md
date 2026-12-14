# 可复用的 V3 来源名册投票站封存（候选）

这不是新的公投发布条件。发布仍由 `official-owner-vetted-source.mjs` 校验已上传的原始签名包、独立唯一性证明、有效期、撤销与站长意图，生成目标场次绑定。发布不等这一层、不请求 NPC 个体、不调用分片准备。此实现只减少后台生成 **同版名册、同版投票站目录** 的重复投影成本。

- 唯一身份 = 原始已签名 `npcManifest` + `mappingVersion` + `directoryRoot`，不是新场次 ID、NPC 总人数，也不是历史公开汇总。
- 封存头保留原审计签名、原注册/承诺/资格根、每一片原名册摘要；另用独立的投票站封存签名认证每片归站成员摘要与压缩计数摘要。没有公开或持久化 CID 明细。原审计 Ed25519、D1 原始来源及撤销在读取时再次检查；封存签名密钥也必须当前仍有效。封存期限不能超出原始已签名来源。
- `readPart` 每次验证单片压缩计数及其签名位图摘要；需要读取真实分片人员时，重新通过原名册签名分片根和已封存的逐人归站摘要，全部通过才调用私有 visitor。异常、撤销、过期拒绝读取。通过公投绑定验证的新场次使用独立的 `targetStationMemberRoot`，同一名册不意味着选票、时点、随机承诺或计票共用。
- 以 `readSealRecord` 返回空区别尚未有可复用的站点封存：**后台**候选计算沿用既有逐片路径。封存不存在不阻塞发布或玩家投票。已存在但错误的封存不允许静默降级。已有 V3 线路默认完全不变。
- 仅在后台协调器得到显式 `reusableSource` 私有依赖时启用。为同一场次维持一种模式，从首片开始运行；已启动的旧投影保留旧路径，不混写旧检查点与新封存检查点。新封存一旦启用，必须配合验证端处理这个目标成员根域。D1 新表是加法迁移，候选没有调用生产迁移。
- 维护入口不是公投入口：独立的受信后台严格按现有已签名来源逐片核验有效人员及原 `rollRoot`，执行同一 V3 归站算法，调用 `makeSourceStationPart` 得到压缩字节及叶摘要，完整覆盖后在独立私有权限内签 `sourceStationSealBytes` 再封存；该候选没有给网页、控制器或表单提供签名能力。已有**汇总**巡检只能作为交叉检查，不能充当该签名，也不能从汇总人数反推归站成员摘要。后台预热模块已实现（见下），工作流调度、生产绑定和迁移尚未运行。
- 读写分开：生产读取服务只绑定 `readSourceStatus`、`readSealRecord`、`readPartRecord`；受信预处理维护进程另持 `persistPart`、`persistSeal`。签名材料不得放在网站主 Worker。销毁/迁移不可原地更新既有封存；需明确新的来源清单、映射版本或目录根，并记录旧来源撤销。

验证：`node --test development/v47/live-tally/c38-v3-source-station-seal.test.mjs`。使用临时数据库、合成 CIDs 和临时 Ed25519 密钥；核验完整 500 片形状、两个独立目标、零候选阶段世界人员读取、真实分片读取、签名篡改、分片篡改、到期、撤销、替换操作拒绝和旧输出保持。未创建、开放或修改线上公投，没有给真实名册签新名册或改写历史选票。

## 后台预热接口（仅独立 Worker / Workflows）
 
`createV3SourceStationWarmup({readPrivatePackage,readUniquenessCertificate,eligibility,store,sourceAuditPublicKey,stationSealPublicKey,stationSealSigningKey,isStationSealKeyActive,now})`：

1. `missingParts(sourceManifest,{first,limit})` 列出最多16个尚缺位置；已存在的检查点必须通过源分片摘要、压缩摘要和独立 Ed25519 检查。
2. `advancePart(sourceManifest,part)` 只从已验证原始证据读取指定片，并完全核对实际原始 `rollRoot`、登记人数、序号范围和冻结归站来源。以 `xile-c38-source-station-part/1` 独立签紧凑见证，原子保存压缩行和签名检查点。重复调用或新 Workflows 实例只核已有签名和摘要，不再读该分片人员。建议 Workflows 的步骤 ID 固定为来源摘要与分片号，同一来源同一分片只发一个并发任务。
3. `finalize(sourceManifest)` 以最多16片为一页核验所有紧凑见证，不再读人员。完整后以 `xile-c38-source-station-seal/1` 单独签封存头，验证 D1 读回；并发最终化仅可复用完全一致的有效叶。跨进程恢复不依赖内存。
 
Worker 必须使用既有授权 C38 世界冻结读取器（`XILE_WORLD_DB` + 经核准的只读来源目录资产）、现有 `XILE_C38_ROLL_EVIDENCE` 私有 RPC、同一 `XILE_ELECTION_DB` 的三个新私表；配单独的非导出 Ed25519 封存签名密钥及真实生产有效/撤销策略。禁止从公共 API 提供签名、名册或个体内容。没有新增发布或投票门槛。历史汇总表没有签名的归站成员叶，不能直接导入。一处范围或原验证丢失即拒签，新场次快路仍独立。

集成测试用真实临时签名/SQLite，至少一片走真正候选检查代码与 50,000 个合成序号，未调用 19,176,433 个生产登记。余499片使用独立签名的合成紧凑 fixture，验证完整性签封与跨实例重复。不代表正式生产已预热或上线。
