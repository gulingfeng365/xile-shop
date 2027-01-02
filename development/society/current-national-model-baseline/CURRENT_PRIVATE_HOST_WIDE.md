# Wide v1：65,536人分片、当前经过时长授权上限与私有启动包

继承 #1642 活动语义与 #1648 真实启动包，**独立输出** `current-phase-v3/14a52b8fcea05c90ed7c5f77304d81d873c48381b4f79e1aab7601a84435dcfd/wide-v1/`；窄版输出不覆盖。原2500万匿名开点、原源、资金/岗位/经验/企业额不变；本层活动不是正式人群、出勤、经济。正式主Worker/历史模型无需修改。县区lane 65,536（最后不足取实际数），全国541 lane（原1677），每个调用至多4 lane（最大262,144人），334地区批次/轮（原541），最多4游戏小时/轮。原事件次序、人时积分、policy切换不改变。

## 首次正式授权范围（尚未执行）
- 新独立私有 Worker（建议 `xile-national-current-phase-wide-v1`），原 `WORLD63_NATIONAL_LIFE_INPUTS` -> `xile-national-life-v17-input-a3bdaddd`，原 `XILE_CURRENT_LIFE_R2` -> `xile-current-life-v1-393539cd`，原 `WORLD_CLOCK` -> `xile-local-transit-scope`；这三项真实已有，CF只读证据核查。无需新增R2或D1，原opening仅GET，新输出prefix只允许CAS/if-none-match PUT；无delete、无历史queue。
- 工件默认不启用，不配置worker.dev、preview、公开route或cron。授权后精确scope三个pin+模式+现实截止+ `WORLD63_CURRENT_PHASE_THROUGH_WORLD_MS=1805046630409`（原1805043030409开点+3600000，1游戏小时）。调用 `CurrentPhaseControl.start({windowMs:3600000})`，后续private `pending/step/finalize/status`。实际时钟不足、暂停、scope过期、达到授权累计上限均停；绝不调正式时间或补算原开点之前历史。4h下一批须另获精确累计上限。
- 单独模型Worker必须有实际合法调用方。CF真实只读核实：`xile-national-life-owner-v17` 为旧source/history owner，仅现有摘要与专用历史调用，不改动；隔离operator/edge仅交通测试，不扩权；未核实可直接使用的通用private caller。如果无既有适配caller，推荐另批准**一条新专用模型Queue**（通常无队列固定费；精确绑定 `WORLD63_CURRENT_PHASE_TASKS`，mode `dedicated-v1`，CAP范围不扩张，API只发送当前启动任务，不触历史），或另批准精确内部Service Binding调用方。未获批准时只保留候选。没有queue也能由真实私有 Service RPC调用者手动接续。没有调用方时不能宣称完成线上模拟。
- CPU limit 建议 60,000ms（Workers Paid允许；不是实际消耗，不提高其他Worker限额），专用queue若启用 batch size 1、初始concurrency ≤4。独立正式实测后调整，不因超时自动放宽。
- 输出只在原已核验private current-life bucket的上述wide prefix，队列/主站/真实经济状态不接入。读全国必须验 exact canonical head和296区同target摘要，不能混用旧窄lane head。

## 精确隔离证据
构建器 `current-phase-release-build.mjs` 已真实生成 12 Modules + manifest，模块总982523 B，manifest SHA `0d70c05985392e45d0cbcb2a3f14405893e4f0a8aaaac23f4725ceb623f19acb`，原portable kernel SHA33373dd3…与原catalogue根验证。实际Workerd private RPC / 同物理R2，原sealed closure 0e23f5cd… 首区415,574人及最大拆区4×65,536人：
- 首轮精确1h cap1805046630409：完整首区2批、另最大区4 lane、重复回执，32.720s（总含三种动作）；phase689,158 bytes，descriptor gzip350,032 bytes，46输出对象。原opening/closure/source hash仍原样，public404。 4h同包目标1805057430409，59.429s、phase689,430B，同样通过。真实Workerd原区、不是全国线上。
- Native最大区2,342,670人一次原proof CPU4.358s；4宽lane descriptor CPU0.450s、decode0.023s；缓存4×65,536人1h CPU2.901s（单lane最大1.394s），4h CPU5.409s（单lane最大1.723s）。单独冷四lane约7.7/10.2s native CPU（不含R2/压缩/Worker实现差异）。并行重载下24h试验单lane最大9.789s CPU，不能认为生产一定低于30s；因此建议上限60s而非制造无限CPU。
- 六个真实lane333,412人、8,001,888 person-hours，24h逐时段与原v3相等，4h = 4次1h的逐人phase、person-ms、transitions、policy计数完全等价；descriptor4,669,968B→185,429B（25.18倍，实际样本）。
- 实际Workerd/R2 wide两分片CAS并发/重放/五拒绝，真实warm cache只读原catalogue/manifest/closure、不再读整区源或gzip。真实R2全国seal合成296区，两次CAS、缺区/重复/陈旧目标拒绝；合成协调器296完成事件，冻结不创建事件，全国CAS后发件失败恢复。全量wide native正在跑，待附证据；#1642全量native已通过且此版原状态机不变。

## 成本及能力（正常无竞争/重试的估算，不是实际账单）
[Cloudflare R2 官方价](https://developers.cloudflare.com/r2/pricing/)：Standard A $4.50/M，B $0.36/M，月免费1M/10M、10GB-month，全账户共享；已订阅存储 $0.015/GB-month 至2027-03-15后$0.0185，[官方变更](https://developers.cloudflare.com/changelog/post/2026-12-08-r2-pricing-update/)。[Queues 官方价](https://developers.cloudflare.com/queues/platform/pricing/)：Paid 1M操作免费，超出$0.40/M；每条<64KB消息正常3操作。[Worker 官方价](https://developers.cloudflare.com/workers/platform/pricing/)：Paid共享30M CPU ms/月，超额 $0.02/M CPUms；实际生产 CPU尚未测。

| 场景 | lane/批次 | 冷首次PUT | 后续PUT/4h | GET/4h（上界估算）| Queue消息/4h（可选） |
|---|---:|---:|---:|---:|---:|
| 窄16384 | 1677/541 | 7303 | 3949 | ~18,000 | 562 |
| wide65536 | 541/334 | 2759 | 1677 | ≤8,000 | 355 |

计算包含lane frame/head、地区seal及全国seal、协调器完成CAS。首次额外lane descriptor每份2PUT；未计失败/重试。实际wide样本约1.017B/人phase、0.516B/人压缩descriptor；全国首次预计约40–50MB（不含原已保存输入），后续以27MB/封存轮留存上界。首批1h同样2759PUT+约≤8kGET+40–50MB，若共用免费量已用完按单价粗算R2约$0.0153，不含CPU/重试和取整；若免费仍有则预计$0。完整首次预计25–50分钟串行（334批；局部Workerd实际波动，非全量测速），4路专用运行估6–15分钟，需正式测速。

| 速率，4h一轮 | 24h正常轮数/写/读 | 30天正常轮数/写/读 | 存储月底（保留全部） |
|---|---|---|---|
| 1.5× wide | 9 / 约16,175 / ≤72k | 270 / 约454k / ≤2.16M | ~7.3GB |
| 50× wide | 300 / 约504k / ≤2.4M | 9000 / 约15.09M / ≤72M | ~243GB |
| 50× narrow | 300 / ~1.19M / ~5.4M | 9000 / ~35.54M / ~162M | 类似 |

若共用免费量充足，1.5×正常wide R2+queue可能$0/月（现有其他资源消耗另计）；50×wide R2+可选queue粗算约$91–95/月（存储平均递增，非月底全占），窄约$218/月，均不含Workers CPU、超时重试、额外模型经济等。50×每4游戏小时仅4m48s现实，尚未证明wide生产能够实时追齐，**不要开启50×无限期任务**。初次保留所有输出，不自动删历史。后续如需降低留存，单独核实并批准仅模型输出的检查点压缩/归档规则；保留原开点、最新完整全国seal、可重演原事件顺序和audit digest；不删任何正式存档、收入、历史队列或尚待seal的模型证据。


## 2027-01-02：现役 wide 封存完整性接续（仅源码候选）
- 只读实际制品：`xile-national-current-phase-wide-v1` version `697547be-46fb-4d0c-9508-9d1f915951db` 100%。本分支 11 个当前模块核对中 10 个 SHA 完全一致；runtime 只由 release builder 将原 roster/careers/worksites imports 合并为 original-roster（实际 SHA `23c22e158c1f0e6d08cda4e4a3e6708675932426872bf4349526f96fa94a0868`）。特别是现役 `current-phase-seal.mjs` 与本候选父版本 SHA `e8566734224916c27b1302b5d22b6acbf81e15621f25e28674e3f39123df307d` 完全一致；不是重建 #1482 全部 Worker。历史 owner `xile-national-life-owner-v17` 已独立演化，不移植/覆盖。
- 复用 #1652 匿名当前活动读取器已有的严格计数和 lane 形状判别：非负安全整数、精确全部 phase 类别、分片和全国人口守恒，296 正确且唯一地区，lane 长度/边界/序号/digest。封存生成端核对 inspect 返回的区、起始 lane、实际大小、同目标时长、model-only 和无交易。国封验证传入的回执和 SHA 检查后的实际 district seal 计数一致，避免仅 hash 和总和就接受错配、负数或坏形状。既有 national head 指向的父 seal 不仅校验 digest，还对应同一 manifest/sequence/target、完整 296 区、计数和 provenance；重放必须与已封 counts 和 districts 一致，且当前 scope 未失效。读取/写入次数、R2 key、CAS、事件顺序、规模、时钟和金额模型全部不变；仅做内存校验，未读或修改任何生产 R2 数据对象。
- 现行官网唯一运行环境规则下，以上历史隔离实验不得用于放行。候选仅以现役脚本静态比对与 Node 模块语法检查预检，尚未部署、运行、触发 queue 或修改任何现役绑定/模型对象。实际验收需另获当前模型 owner 授权和同版接入，正常原 private owner 的真实封存/重放/摘要核对；对已实际保存的历史完整 seal 只读验证兼容，过期授权保持停用，不模拟正式活动或制造测试记录。现役 Worker 处于部署状态不等于当前任务有启用触发器或已完成一轮自主生活。
