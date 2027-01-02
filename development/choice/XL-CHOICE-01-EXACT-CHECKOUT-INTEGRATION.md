# 原结算 owner 逐行原子确认接线契约（未挂载）

现有独立 G 模块 xl-choice-01-exact-basket.mjs 协议
`xl-choice-original-atomic-lines-v1`。目前正式网站旧 checkout 不具备
这一契约；保留其已有生产入口和行为，不修改或静默阻断它。仅 **新的 G
多SKU篮子** 没有原owner能力时 fail closed，不调用旧 shownTotal 接口。

## 已观察事实
基线 site/_worker.js 内 `onRequestGet4`（/api/store）返回原商品ID、原包装描述、现价；
`onRequestPost5`（/api/checkout）按 zonePrice/assemblyPriceActive 重计算购物车，
仅核 shownTotal 后走原钱包/借记/信用 D1 batch。原 `orderReceipt` 按 user_id/request_id
回读既有订单，不核旧客户端逐行报价。真实原SQLite测试以明确合成旧屏幕缓存
苹果18×2与皂10×3=66对照当前原15×2与12×3=66，旧接口同总额接受并原记录
真实15/12；这不是宣称正式价格政策会产生该对换。旧业务 checkout 保持不动。
原实体摊位 produceTrade 单份 buy 自身核 item/price 后原账本与篮子收货；
企业补货 orderCost48（货款36、承运12）是 B2B 店主进货，不是顾客到家运费。

## 唯一共享宿主责任人：现有商店/支付原 owner（由 #32 指定）
G 私有模块不抢修改 site/_worker.js、支付宿主或原DB。后续由原owner在真实可构建源
完成精确产品规范、报价授权与确认写入。候选接口：
- readCurrentQuote({domain,scope,query,id})：原授权角色当前同范围同规格/数量，
  原商店或履约 owner 已读的完整报价；不自行发quote、不占货、不读他人私有数据。
- readOriginalCommitCapability({protocol,scope,query,id,version,lineDigest,quoteDigest,
  expectedTotal,originalRequestId})：仅真正已实现同一原事务原子约束时返回能力。
  原owner生成/绑定原 requestId，验证角色、门店、履约、权限、期限和报价版本。
  字段 authorityVerified、protocol、scope、lineDigest、quoteDigest、ownerKey、
  capabilityRevision、originalRequestId、atomicLineDigestCheck、atomicSourceVersionCheck、
  originalIdempotency；未挂载、过期或撤销必须返回不可用。绝非客户端声明。
- commitWithOriginalOwner(payload)：明确用户确认后才调用；payload 含当前scope、source
  version、同角色摘要、原requestId、标准SKU/规格/数量/单价/逐行小计/逐行digest、
  同一履约方式、商品小计、配送/税/其他必要费用、总计、quoteDigest。**必须在原订单+
  原支付同一原子提交内核对**，仅HTTP预检后调用旧shownTotal不满足。原checkout可在
  onRequestPost5 的当前 canonical line 构造处验证目录/版本及实际规格；将原政策/门店
  当前revision、源目录版本、授权会话、有效报价和库存/费用条件约束在原 D1 batch 的
  首个扣款/原订单CAS及其原明细，不能被异步政策更新跨越。任何变化先返回原明确拒绝，
  零扣款/订单/库存改写。原子实现、真实迁移与测试由原owner负责；G 不在此虚构SQL。
- return receipt：原accepted/replay/declined、protocol、originalRequestId、lineDigest、
  quoteDigest、total、receipt。保留原 requestId 的原事务幂等。相同编号但不同逐行
  digest不得把另一订单当本次成功；利用原 orders/order_items 原回执核对和必要的
  原版本字段，若涉及生产迁移另获权限。禁止新建平行订单/账本。
- readOriginalReceipt({protocol,scope,ownerKey,originalRequestId,lineDigest,quoteDigest,total})：
  只读原订单回执；依当前合法角色核原exact request/lines/digests，与旧报价是否过期
  分离。缺行/响应不明保持未知，不能自动重提，不凭看不见回执推定未提交。

## G 接入（未来）
`createExactBasketCommitBridge` 以私有authority注入上述四项原owner函数。
浏览器host桥接 prepareExactBasket/confirmExactBasketSelection/readExactBasketReceipt。
逐行digest是排序后的 [sku,specificationId,quantity,unitPrice,subtotal] 摘要；
quoteDigest 绑定代次/地域/当前角色摘要/查询/原id/version/source/履约方式/digest/完整
费用。收到报价后只能 review-only，重新核对源与capability后才委托原owner一次。
同总价不同明细不得替用户接受。若真实回执不明确，UI锁提交，只允许显式只读查原回执，
不重复购买。物理配送原owner不存在时只能显式未知，不能另造运费、物流或库存。
