# 正式 NPC 调度资格一次性试点（源码候选，默认关闭）

本任务实现 #941 现有原子组写入的站长控制入口，依赖 #891/#934 在正式原库中的两个尚未获准迁移的追加账本（12+11=23 个 DDL 对象）。继承 #941 真实 C38 读取验证、同一范围审批、全组原子回执及现行稀疏身份规则，不把 #910 的独立库回执或历史单次授权导入正式原库。**本修改没有执行迁移、创建资源、改绑定、生产写入或发布；本分支无真实审批凭据。**

## 控制契约

- `WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE` 为单次、明确期限（≤30 分钟）的服务端配置；须同时具备独立构建产物中的 `deploymentApproval` 固定授权（`verified:true,verifiedFormalDatabase:true`），严格比较范围 SHA-256、已获批物理正式库哈希、三个分别批准的操作回执、固定 campaign/admission ID 和 TTL。默认 `null` 不可用；编译器直接在 GET/POST 分支中插入无条件 404，不加载 lazy runtime。只有在统一发布负责人对物理 `XILE_DB` UUID、正式迁移授权和正式身份核验/调度资格授权进行独立核对后才可生成授权产物。Cloudflare D1 绑定对象不能在 Worker 内直接证明物理 UUID，禁止把环境变量自身当作独立证明。
- 范围配置含 `mode`=`formal-simulation-admission-one-shot-v1`、`pilotId`、`campaignId=pilotId+"-review"`、`approvalId=pilotId+"-admit"`、`issuedRealMs`、`expiresRealMs`、`formalDatabaseHash`、`migrationApprovalReceipt`、`reviewApprovalReceipt`、`simulationApprovalReceipt`、`epochId,epochAt,manifestId,sourceIdentityRoot,allocationHash,baseRangePlanHash,appendTrancheId`、恰好三组不同地区的 `slices=[{originDistrict,firstOrdinal,count:512},...]` 及 `scopeDigest`。计算 `formalSimulationAdmissionPilotScopeDigest(scope)` 不受 JSON 字段插入顺序影响，且固定组顺序、地区和序号；任意范围变更必须重新独立批准。三个批准回执是不同操作证明，不把旧 #910 独立回执当其中任意正式批准。发布时另核验正式已保留范围无重叠、当前 C38 正式桥接、原有正式身份/账本不可变条件；不在此文件嵌入真实审批或生产参数。
- 只允许正式域名 `GET /api/world/world63/society?feed=occupation-population-formal-simulation-admission-pilot&view=control` 以及同源、正式地图模式、站长权限的 `POST` 同 feed（严格固定 body `{"op":"run-once"}`）。浏览器不能提供编号、批大小、授予权限或扩容。必须既有 `SOCIETY=enabled` 与 owner rollout gate；独立核验或银行零额开放入口同开则关闭。输出仅回执、数量、状态，不含隐藏身份字段。
- 先核验正式当前来源、未撤销且 alias-only 的签名档案、三个精确地区来源一致，再以同一 D1 原子批写入三条不可变身份核验 campaign + 三条不可变调度批准。唯一约束跨实例防并发重复；已有保留（包括失败/不明）或与正式既有 campaign 范围重叠拒绝。种子应答不确定即停止，不调用 #941；保留记录不得重试或删除。已保留的 scope 超时不 dispatch；#941 复查授权回调的 TTL 及现行源；已交给 D1 的在途原子写入由负责人核对其最终结果，不因授权期限到达而重试。关闭入口不删除记录。
- 在确认六条 reservation 写入后只调用一次现有 #941 `admitGroup`。三条核验回执及三条调度资格回执同一原子 D1 批，精确核对全部结果。commit response 丢失但 #941 完整只读恢复时返回 `commitDisposition="durable-recovered-no-resubmit"`、`confirmedDurableEligibility=1536`、`confirmedNewEligibility=null`；不虚报新增计数。不明结果 409/503，停止后由统一发布负责人只读检查此次保留/实际回执及原域状态；不自动续写。本路由不会调度人口日常行动。
- 实际人员实体、活跃居民、就业、房屋入住和资产、事件、时钟、权利无新增；**调度资格回执只是后续统一模拟的可核验资格，不等于 NPC 已实际生活、获雇、入住、领工资或渲染。**

## 精确源码与候选制品

当前源码基线 `a15261405c5b921b0084bf1641c22695c53a7e43`；原 #941、#891、#934 源文件未更改。使用 `esbuild@0.25.12` 源文件树 bundle/minify，`--format=esm --platform=browser --target=es2022 --define:globalThis.process='{"env":{"CITY_NATIONAL":"1"}}'`。单一 lazy runtime `pop-compact-simulation-admission-pilot-runtime.mjs`，175850 bytes，SHA-256 `0f8b2db1d79c08ed9bb7851916aaa9cff3f9e36551a4abc4e090ed2bf379c3bb`。压缩4片工具档案及 manifest 可按序拼接去空白、base64 decode、gunzip 后重新核对长度与 SHA。使用 Github 实际基线 blob 哈希逐项核对 11 公共依赖；未使用任何实际私有 catalog 或生产源读取来测试。

`compose-world63-formal-simulation-admission-pilot-main.mjs` 三个唯一锚点合成，对重复合成、非独立已冻结核验 pin 拒绝。2026-12-27 只读核实正式 R636 Worker671 e7e55e8d-f04a-4609-8d95-d42a07e8ec2d 100%，63 绑定，无 #910/#929 临时模式；通用 content/v2 显示临时旧上传 Worker675，仅精确逆向去除该3个插段并验证恢复 R636 原 SHA `f319e8a7dcc2dac516879d6191882488131b746336506fd648a497427a2147c3` 后合成，无生产写。默认关闭制品 SHA `fe7f883b926b1fff3a4c3552bff8164d1ae578e26cc5df3c4733adb322a5c16c` (5442546 bytes)，两个无条件 OFF gate；测试专用假 pin（不能用于正式）制品 SHA `00c88b281a71934116e094e575a87bee286aa82825d6653a72ecffb7c8c173b8` (5443032 bytes)。拒绝重复合成。参考 C38 版本 `33d93f89…`，如后续 #945 优化发布须复核按变动影响验收；不可把旧制品或 content/v2 临时内容当正式基线。未来候选默认关闭发布时保留当前真正的全部原模块及原绑定；启用正式模式只能新增精确短时配置，实际发布另须专项批准、现行版本核对、正式库备份、迁移与官网实测。禁止并行发布或关闭后使用破坏性逆 DDL 作普通回退。

## 原生隔离验收结果

测试 `world63-pop-formal-simulation-admission-pilot-control-native.test.mjs`，真实本地 Workerd/Miniflare D1，两个基线迁移实际执行到**独立合成备份库**、真实 #941 sink、合成且不可伪造的本地 C38 proof adapter（非真实生产 C38/私人数据）。源码 PASS 1/1 (17.665s，runner 20.532s)，精确 packed runtime PASS 1/1 (16.556s，runner 17.646s)：

- 两个独立合成成功范围，共 3072 正式调度资格类型（测试库）、6 回执、384 位图字节；正常1536新增；两独立 handler 并发一200一409，重复/异范围重叠拒绝且无 source call。
- 实际 D1 reservation commit 后响应丢失：只保留6条授权，0 group 读取/回执；重复被拒。实际 native sink commit 后响应丢失：完整只读核证1536 durable、新增数未知，不重做。追加一条实际失败 SQL 回滚整个 sink：0回执；在 sink 中撤销审批：0回执；source 中超时和 source 失效各 0回执、不可重试。
- owner、同源、地图模式、严格请求、独立 pin、TTL、其他开放模式、篡改配置、默认 OFF、CSP 门禁；所有真实游戏域表（world/receipt、member/alias/event、entities、users、typed principal、housing/asset fixture）前后原样。总实际 group reads=6，没有 production 或私有源访问。

此证据仅证明新控制及候选原子写入真实 native D1 路径，不是官网实测，不是正式人口激活，不声称每小时2M完成。既有 #941 的精确 C38 源与 30k 原生性能结果独立复用；当前线上2M吞吐尚待 #945 实际工作。

下一步：站长明确批准正式原库的兼容追加迁移（23 DDL，先新鲜备份与原对象/行数核验）、单次指定三个512人正式核验和调度资格写入（两个独立操作证明，不能用 #910 的回执）；由统一发布负责人独立生成已冻结 pin、现行基线合成（默认 OFF→短时 ON→OFF）、官网一次操作及正式 D1 只读核对，保持实际生命周期/资产/住房/就业不变。若 scope 不明或失败，关闭入口、保留所有真实记录，并停止该 scope；任何后续恢复或加范围须另有确切核证与授权。
