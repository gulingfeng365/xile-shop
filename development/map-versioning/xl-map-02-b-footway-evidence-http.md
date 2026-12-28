# B37 — B原人行source只读HTTP
独立 `createOriginalFootwayEvidenceHttpHandler(reader,{authorize,readCurrentSourcePin})` 向A/F/G等消费者提供B36原source读接口；不接正式网站入口、不新增移动/付款/写入/激活接口。将既有真实B36原owner reader和现时A pin检查，以及系统已有授权策略注入；示例仅为本机隔离真实HTTP测试，不是新的生产身份系统。

GET `/shadow-footway-evidence/district`: districtId、mode(near/distant/vertical)、sourceRevision(40hex)、manifestDigest、registryDigest、shardDigest(64hex)。
GET `/shadow-footway-evidence/door`: 再加精确原 id、axis(horizontal/vertical)、side(-1/1)、runFrom、runTo；mode可选surviving-subrun/F29。
未知参数(含path)、重复字段、非GET、假门/区间、错误/陈旧pin拒。真实原未知状态只在source receipt和当前pin有效时返回，B35视觉候选blocked独立字段且navigationEligible:false，顶层path始终null。原静态source path仍是原receipt子字段，不当作实际权限/路线到场凭证。
授权在任何source读取前及读取后验证，读前和读后再次检查current source pin。私有需重新验证ETag；成功200、授权有效且pin一致的同内容304；前后权限撤销403，即使给旧ETag也不会送原记录；源旧409，参数400，未存在的精确原样本404，不可读源503。无缓存权限绕过。
实际 A32+B31–36 原档案、localhost HTTP 和 Chromium desktop/mobile浏览器测试：真实原gap unknown、独立subrun、F29原/未登记、候选视觉阻塞、ETag 304、前后权限撤销、读后pin陈旧、假门/raw path、重复跨域字段与POST拒，移动视窗放大保留非导航提示。不等于正式服务器上线或实际移动/交通操作。测试运行需原A32 archive、B31/B32 checkpoint，Chromium选填实际可执行路径。
