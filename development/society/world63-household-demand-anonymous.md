# G10 家庭需求与城市供给

基线为 R594 `c5cce415c9de62689c16936091f619cc011148c4`。此候选只增加独立读取模块、合成数据和验收工具。未修改正式入口或发布配置。

## 口径

- 原 C38 匿名收入、经济和住房三份汇总核对到 63 城 296 区，来源人口 25,000,000，历史来源家庭 13,227,834 户，比 #593 聚落估算多 3,242,071 户。现时同住关系、实际家庭收入及消费均保留未知。未通过全量范围核验时沿用原住房响应。
- 每城只计算一次开业且未被查封的营养餐企业存货，含后续开业的企业。分店共享库存。多店不同价时给出有货店的价格区间，全部缺货时保留挂牌报价并将可供应量归零。未接通报价时仍可核实库存，费用及负担率留空。
- 一份需求按一件完整营养餐计。六档分别对照当前静态报价和扣除住房预算后的模型月收入。该比较不预测购买过程中的连续调价，也不在六档之间分配同一批货。住房按原合同 42 班一期，比较一次预留指定期数的费用和一个模型月（44 班）的户均住房预算。可报价门牌由住房方保密，只给出套数与租金的上下界。

## 原负责人可选接线

复用已有受保护的住房 GET。保留其认证、城市选择、来源、方法、缓存和个人视图。只在原处理函数已通过鉴权的住房分支使用以下调用。这里的 `encoded` 与初始收入模块共用，`committed` 只能来自原服务端已提交的同一版本。未提供报价时可省略 `readCommittedQuotes`。禁止从客户端上传库存、报价或版本。

```js
import {withAnonymousHouseholdDemand,captureHouseholdMealQuotes}
  from './world63-household-demand-anonymous.mjs';

const withDemand=withAnonymousHouseholdDemand({
  encoded,
  readCommittedQuotes:async scope=>{
    const committed=await getCommittedFirmProjection(scope);
    return committed&&captureHouseholdMealQuotes(committed);
  }
});

// 在原住房读取分支中
const housingView=await withDemand(env.XILE_DB,
  ()=>readFormalHousingSupply(env.XILE_DB,actor,housingCity));
```

`getCommittedFirmProjection` 为原世界负责人提供的回调，返回 `{version,tick,worldMs,firms}`，其中 `firms` 取原 `model.view` 已公开的企业报价。不要为此调用写入式推进接口。范围撤销时返回原视图，版本与库存不一致时停止附加统计。回退只需还原该调用，无需更改账户、数据库或存档。

## 本地复验

使用 Node 24、esbuild 和 Miniflare 5。第二条命令仅在本机回环地址启动一次临时 workerd 与 D1，测试身份只在内存构建中存在，禁止将测试入口部署至线上。

```sh
CITY_NATIONAL=1 node --test --test-isolation=none --test-concurrency=1 development/society/world63-household-demand-anonymous.test.mjs
CITY_NATIONAL=1 node --test --test-isolation=none --test-concurrency=1 tools/xl32-g10-r594-anonymous.qa.mjs
```

以临时原银行触发器和 `processWorld` 完成购物、消费和租房。合成存款 210 联邦币转入商户 156、住房服务方 54。生产班次后同城出现 21 和 33 两个报价，第二家成交一件后全城库存从 8 降至 7，重放没有重复扣款。原住房处理函数在本地临时 D1 验证 0、1、62 城、并发、刷新、过期和撤销。以上数值只描述本地样本。正式接线、发布和官网验收待原负责人统一办理。
