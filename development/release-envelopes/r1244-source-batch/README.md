# R1244 同父制品源码批次

现役 `127ab292-267d-41a2-9dad-19140f3ecfc3` 100%，同一原 Cloudflare multipart 的独立候选：#2341 现代公交和 NPC 站位、#2344 统计读链、#2346 旧港口干地转向（可选）。三项均只准备源码，不改变正式授权/角色/数据/绑定。旧图普通玩家入口仍未证实，**不可仅凭制品存在默认纳入**。开发/验收遵守官网唯一环境，未使用隔离游戏。

目前三个原组装器源码分别在 #2333 之串行源头 f37d8866（`composeR1244ModernBusModules`, `composeR1244LegacyHarborTurn`）和 integration 7d4d529a（`composeR1244Statistics`）。若在同一源树尚无这些定义，不可假造或绕过原组装器。调用 `composeR1244ReleaseBatch(originalMultipart,{modern:composeR1244ModernBusModules,statistics:composeR1244Statistics})`；若已核实旧图专号原入口并按发布规则安排验收，才可选传 `legacy:composeR1244LegacyHarborTurn`。每个独立组装器以原对应模块为输入，**不顺序重写已修改模块**；现代 worker HTML 和旧 worker 两资源选择不同的原字节区间。批次再次验证三原模块 SHA、各选中资源原/候选 hash、独立产物只修改指定区间、所有其它 multipart part 字节不变，并对完整原制品逐字逆回。代码不做任何 I/O 或自动上线。

2027-01-02 只读实际正式 Cloudflare 原制品内存预检：原71 parts、选择三项（含可选旧图）时改变3个模块、68个未变，7个解包候选资源及统计候选 SHA 全部匹配，原始完整 multipart 逆回精确。详见 `proof.json`。Web gzip 与 Node zlib 压缩字节可不同，必须以原/候选解包 SHA 核验；原压缩值的逆操作不是重新编码。新包装器自身 ESM 静态检查与非合法 multipart 拒绝测试通过；没有将私有现役 Worker 导出到本地，也未在 Node 内运行完整原包装器。具体发布时统一发布人须使用原当前模块，重做全部 preflight 并验证绑定 manifest/回退点；独立 QA、旧图真正入口、正式授权不因源码批次合并而免除。当前主站依然 R1244，未发布。

独立复核追加：Node `Buffer.from` 会宽松接受非法额外 base64 padding，而浏览器 atob 会拒绝；现要求长度为4倍、规范字符及填充、重新编码逐字匹配、gzip UTF8 逐字与原始字节 SHA 一致（2MiB解包上限）。另核对原/候选整个 multipart 每个目标资源出现次数，防止其它模块错误重复。更新后组装器语法及 malformed multipart 拒绝复核通过；原实际制品预检中每个资源均符合原组装器规范，不改正式发布结论。
