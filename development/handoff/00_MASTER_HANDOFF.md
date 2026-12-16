# 喜乐.shop 七队接管中心

v1.1 新增 [BUILD 单栋设计](07_BUILD_TEAM.md)，基于 integration/xl-01 的 dc73b56，按三批任务推进。原中心分支名和六队历史保持不变。跨队请求统一在中心登记，由 SHARK 协调。当前领取情况以 center.py 回放为准。

原始快照 v1.0 · 基准 29443bf41dfeb875bdc73ddce055bd716cdcbde9 · 生效时间见 SOURCE_AUDIT.json 的 created（UTC）。这是开发接管快照，不是生产发布。复制 01 至 06 任一完整文件至对应新对话。每个主代理独立获准使用六个子岗，六队不共用同一棵子代理树。

## 先核事实

读根 AGENTS.md、DEVELOPMENT_BASELINE.md 与 SOURCE_AUDIT.json，再读 USER_REQUIREMENTS.md、DESIGN_CHANGELOG.md、KNOWN_ISSUES.md。全国设计在 design/world，开放世界历史和测试在 development/society/CODEX_HANDOFF.md。规则相抵时先核用户最新明确指令、负责人和生产权限。

- 已核线上生活、步行、漫游等公开入口。全国版、固定抓拍及其正式结算没有线上验收证据。全国隔离版、政区、施工、社会及交通已有代码与测试，不重做。开发基准包含旧银杏路扩建和 6fa0b33 固定摄像头。宏观、动态城市、独立室内和 Dot 成果须逐件比对。具体模块证据与剩余任务见每队 Prompt。
- 原始快照时无新常驻团队领取证据。TASK_REGISTRY.json 的已分配表示规划归属，首轮各队 01 优先，其余独立岗可同时开工。next 是接续目标，未检查前不认定已实现。36岗对应36条任务。字段 userRequirement 为用户要求摘录或摘要，详见设计档案。空值保留。运行中或已结束只根据实际回执判断。
- 本次本环境模型目录含 gpt-6.3-astra medium 及 gpt-6-luna max。曾短暂启用6名本地审计助手，1名完成，5名按用户澄清中止，不是持久会话，没有给新对话发指令。没有验证42个代理同时在线的容量。不可利用嵌套或伪造身份绕过限制。

## 指挥与跨会话交接

开工、提交和交接前先读 [Codex 问题总台账](PROBLEM_BOARD.md)，在本队清单列全未解决的问题；跨队问题由 SHARK 对齐归属。此台账不替代派发、领取与验收日志。

唯一中心分支 handoff/six-teams-v1。建立独立中心工作树，避免在代码分支各写一套。启动、接新要求、提交、换任务、退出前更新。以下在中心树执行。

```sh
git fetch origin
git pull --ff-only origin handoff/six-teams-v1
python development/handoff/center.py
python development/handoff/center.py LIFE
```

SHARK 维护 TEAM_REGISTRY 的真实可公开会话标识、已核验模型、并发、工作树、当前任务、提交和 PR。没有标识就留空。不存令牌、私人链接或对话正文。检查 MODULE_OWNERSHIP、INTERFACE_CONTRACTS 与 DEPENDENCY_GRAPH 后，SHARK 追加用户原话、编号、目标、依赖和验收，更新队列与依赖表，发版本变更。TASK_REGISTRY 是初始快照，DISPATCH_LOG 的后续事件按顺序覆盖状态，center.py 合成当前视图。证据填写可复核的请求号、SHA、PR、测试和链接。

```sh
# 仅在实际领取后替换变量执行
python development/handoff/center.py record "$TEAM" "$TASK" 已领取 "$EVIDENCE"
git add development/handoff/DISPATCH_LOG.json
git commit -m "Record $TEAM $TASK receipt"
git push origin HEAD:handoff/six-teams-v1
```

拒推则保留本地提交，取最新中心树重核任务版本，再按最新事实追加事件，不强推、不重复领取。无直推权限用独立 PR，合入前标待同步。仅官方确认交付后可记已发送或已送达，领取须队方确认。开发、等待、测试失败、修复、待审、整合、验收、发布分别追加证据。工具校验结构与角色声明，不能认证操作者或代替代码审查。SHARK 按 Git 作者、真实平台回执和 INTEGRATION_ORDER 复核。每队先处理本队问题，再接同队下一任务。未启动会话不会自行轮询。

## 直接调度能力探测

小鲨在 Dot 内先查看实际会话列表、续发、唤醒和状态工具。按真实 ID 核对仓库与队名，优先复用，投递任务号、用户要求、优先级、允许文件、依赖、验收和回报位置。保存平台回执，查询状态，核对远端提交，失败在原会话追加修复。仅工具确认支持才可宣称成功。用户自行开新对话，不代建。

当前环境的 codex cloud --help 有 list、status、exec、diff、apply，但 list 实测 HTTP 401。exec 是新建任务，不能替代续发。Codex Tasks 连接器只暴露附件操作。本地子代理消息仅限同一任务树。本环境无法证实 Dot 独立会话权限，未配置定时任务。无法直发则使用上述 Git 中心传递，明确未送达。新对话首次启动由各主代理回登记，用户后续原则上只向 SHARK 输入需求。若缺少可用跨会话工具，不能承诺后台自动唤醒。
