# V3 独立关票证书：非循环的正式公告来源（候选）

直接给 `createV3WallClosure({readOfficialPublication, …})` 使用的接口是
`C38V3WallPublicationRead.readOfficialPublication(id)`（或同模块的 `makeV3WallPublicationSource(env)`）。
它只接受服务器选定的确切 C38 新场次 UUID，没有公开路由和签名能力。不要拿通常的 `readBoundRelease` 代替：
普通闭票 reader 要求关票签章已经存在，若签章生成器调用它会形成循环。

此窄 reader 不绑定任何关票收据 reader、写入器、私有议题资料或角色私钥。它从同一生产型 primary SQL 查询核验：
实际 C38 公告封条及独立冻结正式事件、本人原授权和精确 V3 扩展、同场真实冻结名册、没有撤销、世界时钟和 UTC 时间的原始冻结锚一致；
DB 当前 UTC 已到该场截止且真实 C38 关票行已经出现。V3 双角色分别验证的交叉分配和分片证明同时存在且仍有效。
这里只做正式公告事实的校验。线上关票收据和私有 NPC 冻结参与数据根仍由独立的
`readFrozenParticipation` 送给墙钟签章器；不从游戏毫秒猜测实际墙钟签章时间，也不提前呈现任何选项票数。

返回真实公告元组：`verified,id,clock:'wall-utc',revoked:false,published:true,mappingVersion,registry,commitment,planDigest,
directoryRoot,crosswalkRoot,publicationSealRoot,publishedAtUtcMs,opensAtUtcMs,closesAtUtcMs`，以及仅供私有链核对的
`npcManifest,planRoot,partitionRoot`。其中 publicationSealRoot 是原不可变主库封条与经签证 owner 版本、同场名册和 UTC 时窗的
V3 域内容摘要，不对它宣称另一个签名。由签章器稍后用真实 UTC 独立签署完整关票收据。

绑定沿用只读的 `XILE_ELECTION_DB`、`XILE_OWNER_DRAFT_READ`、`XILE_C38_ROLL_EVIDENCE`、旧 C38 的公开信任与托管读取能力，
显式 V3 角色范围和私有 `XILE_C38_V3_OWNER_EXTENSION_READ`。不用 `XILE_C38_V3_WALL_CLOSURE_READ`，
不用用户账户 DB，也不得把角色或站长私钥绑定到这一专用读入口。只打开新 V3 入口，
原 V1/V2 和历史 2,080 站对照统计完全不动。

本地合成 V3 证据链流程已实测：提前拒绝；C38 主库报告真实已关票后，签章器读取公告时对“最终关票收据”调用数为 **零**，
成功生成独立测试收据；普通已关票 reader 随后才接受这个收据并回读真实公告摘要。没有任何正式场次、生产路由、生产写入或正式签发。
