# R640 正式六十万人调度资格接续发布提案（源候选 #968）
实际基线：R640 Worker682 `511c5ad3-4883-4bb8-b4bc-4ec22cbca0a0`，部署 `020949f0-922d-4d04-88a3-badb3d344916` 100%，30模块/63绑定。真实线上 scope 变量已关闭。通用 content/v2 仍返回旧 ON main `9c68f401e48cacd36d17e8a9fdfb2071be06828c91c1d657e77b04552856c050`，**不可直接用于部署**。实际只读恢复过程：精确移除三个 #958 新增块（factory、GET、POST），中间源 SHA256 核验为 R639 `fe7f883b926b1fff3a4c3552bff8164d1ae578e26cc5df3c4733adb322a5c16c`，再用原 #958 composer null 编译为已知 R640 OFF `0b7df19157f514a38bae786ca58192944a0e443ac940c26b9e8174bb30cff447`。所有29个非 main runtime 哈希均与正式映射相符，含 #965 compact runtime `ec3529aef9147141329eeba8aa8416261515f007e90592d2d72b46ff2e18db49`。
 
## 已验证生产资格覆盖
本次只读 SQL 用实际 #968 priorCoverageSQL 收紧验证：23/23完整旧窗口，共32,256，63身份审查+63资格准入收据、23+23批准记录，未撤销；#959 已完成20/20且30,720确认新资格，无其他未结 job、lease0。全国新567,744精确范围覆盖296/296有效 shard，现新增范围 campaign/receipt overlap 0。世界版本5163、processedMs 1804738168682、format2。未进行个人身份读取、写入或部署。

## 精确候选
闭合 artifact 新 main `1ec6d8e71b7c92842e2ccb7cd18a164a8eefa5470819d9fe33d3662c13f0b977`（5447695 bytes），新增模块 `77f7e7640cbdb1aebd57bcb2affd46d5885e577feff19b0eb90ce0176e753173`，其余29个模块不变。OFF 31模块/63现有绑定，ON 只增一项 `WORLD63_POP_FORMAL_NATIONAL_600K_SCOPE`，共64绑定。旧两条 #949/#958 guard 均必须 OFF，旧 scope 绑定不存在。保存真实本次 SHA、版本ID、流量状态；先重新确认发布锁、备份与当前 baseline 无变化，否则停止并精确重基线。
 
范围固定为 `owner-c38-formal-bulk-20261227-national600k-v2`，新增567,744名不同资格，既有32,256累积为60万，范围 digest `4ff6a92ceec823cb09967e40d1c93b5e7f42d64c95006341c3cafbf5340312e6`。296区63市12州。共444组1259片，259 wave（185双组、74单组）。已验证上一笔正式速率 980,321人/小时（30,720/112.812s）；按此速率新任务约34分45秒，另加种子、网络、环境差异与必要核验，并非承诺实际时长。
 
## 单独批准与 compact builder
不新增 DDL；原 #953 的10对象已安装。使用当前正式批准对应真实可核验四类 receipt 标签（原迁移批准引用，以 /migration 结尾；当次明确身份审查 /review、调度资格 /scheduler、指定 bulk-job /bulk-job）。不要生成凭空令牌或虚称真实批准。JSON 提案的 `builderEvidenceBeforeNewApproval` 已填实际当前只读证据，但 owner批准为 false、四标签为空。核实实际新批准与现有迁移批准之后覆盖这些唯一标签与 `verifiedIndependentOwnerApproval:true`，`Object.freeze`，调用 `buildNational600kScope(e,{now:Date.now(),ttlMs:5*3600000})`，必须 ≤6h。直接保存返回 scopeText（compact <5KB，原 manifest 由固定源码重建）与 immutableDeploymentApproval（函数实际字段名 deploymentApproval）。不得提交浏览器选择的任意范围。使用 composer 正常生成 ON main 并计算实际哈希，不能把本提案的 OFF main 当 ON；该次哈希随真实 pin 计算，不预造。
 
## 官网接续与停止
GET `/api/world/world63/society?feed=occupation-population-formal-national-600k-control&view=control`，owner登录、同域受保护；打开自动 status，点击一次开始。POST 同一 feed，仅 JSON `{"op":"start"|"next-wave"|"status"|"reconcile"}`，需原有 owner 会话、同源 Origin、`X-Xile-Map-Mode:national-63`。每次一个有界 wave，只有上次确认成功、durable 数及 cursor 前进、没有 reserved/blocked/revoked 才继续。网页每轮起始请求后最多30次接续，约最多31 wave，安全停止后显示可继续未派发组。约9轮最多31请求的有限 burst，后续根据真实状态接续。浏览器重载/会话切断后**先读 status**；只有 continueAllowed=true 且明确上一轮记录，才能选择继续未派发。网络断开、结果不明：不自动重发 start/next；读取 state 后若有 reservation/block，等待 lease 到期，按当前批准仅做 reconcile 核验已有精确收据；该核证只可能修正协调 journal，不调用新身份源，不新增资格。若仍未确认，停止并保留隔离；不能另起 job 重试同一范围。出现 revoked/漂移/TTL/错误，停止并切 OFF；绝不重签绕过、重复计数、删除已有回执。全部完成 durable 567,744，existing 32,256，正式资格总数600,000，blocked/reserved0 后关闭 scope，重新验证最终精确 release、全部收据及未改变游戏域数据；不得把这称作60万活跃人口。实际生活、住房、就业等另案。
 
本提案仅 source-only，无 owner新批准、实际部署或正式数据写入；现有全部正式累计证据为资格而非活动模拟。
