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

## 独立签名角色轮换
新部署使用 `c38-v3-source-station-epoch.sql` 和 `createCurrentV3SourceStationReader`，不从 `/1` 表或旧授权角色回退。新表主键为（原名册摘要、归站算法、目录根、独立签名 key ID、证据版本［、分片号］）；旧表和旧证据无需修改、删除、重新标记或原地写入。源归站数据相同也不复用旧签名。每片 `part/2` 与全表 `seal/2` 的签名覆盖 key ID 和版本，二者均不能跨时期重放。先通过独立权限系统确认当下授权的 `source-station-seal` 唯一角色，未配置、已撤销、尚未生效、过期或新时期尚未封存均不返回旧证据。已取得旧句柄不允许继续读取其分片。发布不用等待新签名角色预热。
 
生产读端向 `createCurrentV3SourceStationReader` 提供可信的 `readCurrentStationSigner()`（`{verified:true,role:'source-station-seal',keyId,evidenceVersion,publicKey,notBeforeUtcMs,notAfterUtcMs,revokedAtUtcMs}`），使用尚在授权期的唯一记录。生产签端向既有 `createV3SourceStationWarmup` 另传 `signerScope:{keyId,evidenceVersion}`、`signerNotAfterUtcMs`、作用域相同的 `createSourceStationSealStore({db,signerScope})`、同一当前角色策略生成的 `isStationSealKeyActive`，及该角色匹配的非导出私钥。封存不晚于来源和当前签名角色授权两者中较早失效的时间。轮换时启动新 key/version 专属预热；同一名册的旧封存仍保留为审计证据，不得再次授权用于新公投。
 
轮换整合验证了两个独立 key 为同一原名册完成封存、旧役撤销或同 ID 版本变化后立即停止使用旧读句柄、旧签名跨时期复制被拒、原有及新版两份证据并存、两代均不可覆盖。所列测试仍只用临时数据库、签名及合成身份。

## 私有 Worker / Workflows 生产接线候选

1. **授权与依赖**：先确认 (a) 准确、未撤销、未过期的已签名 source manifest，(b) 独立源归站封存角色（授权读端 `readCurrentStationSigner()`、独立非导出 Ed25519 签名绑定和 key ID/版本、有效期、撤销时间），(c) 近期的投票名册鉴权与同域 Cloudflare 发布权限。该角色不能等同于原名册唯一性、普通投票站跨接、站长或原有计票签名。当前线上只有已有原始签名包和已有投影读组件；新增角色、签名密钥、允许的来源白名单与 Workflow 均未安装、不应假设已经授权。若源授权已到期或签名撤销，不自动延长，不重新造原始数据。
2. 通过受信部署使用 `c38-v3-source-station-epoch.sql` 新版三表和 `c38-v3-source-station-projection-choice.sql` 私有模式锁；保留 v1 表与旧场次记录。不要把暖机封存表写入主站或调用主站发布接口的权限面。
3. 使用独立的 `xile-private-c38-v3-source-station-warmup`（无 route、workers.dev/preview 关闭），主模块 `c38-v3-source-station-warmup-worker.mjs`、生成的原始资产 `verified-c38-origin-catalog.mjs` 与依赖。绑定原有 `XILE_C38_ROLL_EVIDENCE` 私有 RPC、`XILE_ELECTION_DB`、`XILE_WORLD_DB`、原唯一性签名公钥 `XILE_C38_UNIQUENESS_PUB`，以及 **新的**：独立授权读取服务 `XILE_C38_V3_SOURCE_ROLE_READ`，该 Worker 专有机密 `XILE_C38_V3_SOURCE_STATION_ED25519_PKCS8`，开关 `XILE_C38_V3_SOURCE_WARMUP=isolated-source-station-warmup/2`，结构 `{format:'xile-c38-source-station-warmup-scope/1', keyId, evidenceVersion, sourceManifests:[...]}` 的 `XILE_C38_V3_SOURCE_WARMUP_PINS`（确切许可一个或几个摘要，不可全局泛用），及 Workflow binding `XILE_C38_V3_SOURCE_WARMUP_WORKFLOW` → `C38V3SourceStationWarmupWorkflow`。配置可指定 `xile-v3-source-station-warmup` 工作流名。只将 `C38V3SourceStationWarmupControl.start(manifest)` 绑定到授权维护调用端，网页和 NPC 角色不可见。没有通用签名或任意 part/材料 RPC，公开 HTTP 返回 403。云上运行需符合 [Workflows 资源限制](https://developers.cloudflare.com/workflows/reference/limits/)；500 分片最坏约 533 步，实际 CPU/分片耗时未压测。
4. 工作流实例 ID 固定由来源和当前 key/时期的指纹导出。每页最多16片，每片独立可重试并通过 D1 固定原子检查点，最终化在校验全部紧凑见证后签第二个独立域并原子提交封存头。步骤结果不传个体、名册内容或签名私钥。若云端已有出错实例，维护操作员可以对已存在的同 ID 在 Cloudflare 进行受控重跑；D1 已核验分片不会再读取个体。
5. **仅用于后台投影**：现有 `official-v3-projection-preparation-worker.mjs` 与取到的线上代码逐字比对后补读绑定。只在 `XILE_C38_V3_SOURCE_REUSE=current-scoped-source-station-reader/2` 声明时注入 `createCurrentV3SourceStationReader`，此外需 `XILE_C38_V3_SOURCE_ROLE_READ` 和原唯一性公钥；这个 Worker **没有** 新的签名私钥。首次投影通过原有效目标绑定在私表固定合法来源与模式，已在处理的旧检查点仍走旧路径；没封存时立即继续后台原方式。目标若固定了随后撤销的签名时期，明确拒绝混用不同归站见证，留在后台恢复流程，不影响已解耦的玩家发布/开票。此改动不接通或改写其他发布入口，也不声称修复尚未独立部署的正式开票相位。

验证：两份 Node v24 测试合计 9 个通过。临时 Ed25519/SQLite 的允许名单、角色撤销、禁止在授权预检读 NPC；模拟 500 分片 Workflow 动态分页、断点、单片重试、确定实例和仅提交一次；真实后台预热核心读 50,000 个合成序号，所有原有复用和新旧角色检查继续通过。Cloudflare Worker/Workflow 没有发布或启动，未扫描生产人口、未签发正式生产封存。
