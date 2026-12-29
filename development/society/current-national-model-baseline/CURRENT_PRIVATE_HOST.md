# 当前匿名25M活动独立私有Worker启动包（窄lane，未部署）

继承已合并 #1642 fff20c62，保留同一 v3 活动事件语义和原五列不可变证据。将每lane最大经过时长从1游戏小时扩至4小时；原首区和最大拆区6个真实lane、87,652人连续24小时的逐人phase、全部transition/person-ms、policy激活与变更均与4次1小时相等。首次从原输入生成压缩描述缓存，后续warm lane不再重建整区，实际Workerd试验原首区首次读取原源2笔（含catalogue）/opening 3笔（含两个seal），重复仅catalogue1/opening两笔manifest/closure；原输入完整性和原银行/资产/岗位均不改变。六lane真实descriptor 1,229,320B→57,325B（21.44倍；仅样本，不冒称全量）。原实际scope自动到期。

## 部署工件（候选）
运行 `node current-phase-release-build.mjs MODEL_FIXTURE NEW_OUTPUT_DIR` 只构建12模块+manifest，固定原portable bundle SHA33373dd3…/catalogue a3bdaddd…，不上传、不配置API token或资源。入口 `current-phase-worker-entry.mjs`，无公开URL（fetch严格404）、无cron、默认disabled。仅由既有授权 owner Worker 以Cloudflare Service Binding调用私有 `CurrentPhaseControl`:
- `start({allowPartial:true})` 创建当前已提交时间内的模型目标（可首期1小时，最大4小时；正常窗口至少1小时以免空转）。
- 无queue：`pending({offset})` 取最多16个未完成区任务，`step(task)` 按区每次最多4 lane，返回下一task；每步核验原真实时钟和CAS；全部296区完成后用同runId `finalize`，`status()` 独立只读进度。
- 可选独立专队列，需正式批准设置 `WORLD63_CURRENT_PHASE_QUEUE_MODE=dedicated-v1`，绑定 **仅当前匿名活动** `WORLD63_CURRENT_PHASE_TASKS`，consumer建议max_batch_size=1、初期max_concurrency≤4；不复用已经停止的历史队列。按296区并发、完成区receiptCAS、全国seal CAS、下次目标时间事件回执；冻结/disabled/到期停止，不频繁空轮询。若发件失败，后续原任务回执会恢复；解除暂停后由合法owner调用start恢复，不从旧日期补历史。
- 私有真实时钟 `WORLD_CLOCK` raw worldMs（经过时长）与正式D1经济结算彻底独立。

无需新物理R2。现有 `WORLD63_NATIONAL_LIFE_INPUTS` 只读源根；`XILE_CURRENT_LIFE_R2` 复用现有current-life桶，原current-opening prefix只读，写仅 `current-phase-v3/<manifest>/` 条件式PUT；不提供delete、list、覆盖非本prefix或无条件PUT。正式部署需核实实际绑定对应原输入与current-life桶，scope精确hash与批准到期时间，private Service Binding 仅owner；不要公开worker.dev、外部routes或cron。
- `WORLD63_CURRENT_PHASE_MODE=owner-approved-current-activity-v3`
- `WORLD63_CURRENT_PHASE_MANIFEST_HASH=14a52b8f…`、`WORLD63_CURRENT_PHASE_CLOSURE_HASH=0e23f5cd…`、`WORLD63_CURRENT_PHASE_SOURCE_ROOT=a3bdaddd…` 使用完整现有pin
- `WORLD63_CURRENT_PHASE_EXPIRES_REAL_MS` 精确授权截止
- 仅当具备实际批准，配置原始R2、Clock、私有owner Service Binding（可先无queue）并按 #32 排队。
- 生产未部署、未写入、未启queue。

## 实际验证
- 实际精确发布包Workerd private Service Binding/RPC，公共URL404，原closure/source同真实数据；共享物理current R2原prefix immutable；真实415,574人首区4小时全部完成，另真实最大拆区4个lane，7首区批次，实际44.039秒含重复与最大区4lanes；独立环境不是官网。
- 实际Workerd R2 warm cache验证，连续两次advance时原 district source/opening 文件不重复读取。
- 实际Workerd R2协调器合成事件296区全部完成，冻结不创建事件，CAS后发件失败重试恢复；合成不是实际全国人群。
- 标准4h窗口窄lane共有1677个，541个地区批次，约562队列消息/一轮、正常每轮至少3949 Class A PUT（含地区seal、全国seal与协调器状态）；首次约7303 PUT（新增描述缓存）。这是理论无失败请求估算，实际CAS竞争/重试另算。1.5×和50×成本及更宽lane优化将独立候选给出，不建议直接50×无限留存全部中间小时。禁止自动删除已提交历史；如需生命周期清理只针对经单独批准的模型输出，保留原开点、最近全国封存和必要事件证据，不触及正式历史。

