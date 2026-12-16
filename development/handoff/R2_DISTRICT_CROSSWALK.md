# XL-01 第二轮 · 青榕区跨队对接回执

仅候选数据和隔离验收，不授权部署，不迁移任何正式住户或资金。

## 已核对的数据

- GEO `a55711e`（[PR #25](https://github.com/gulingfeng365/xile-shop/pull/25)）与 MACRO `abb97fa`（[PR #26](https://github.com/gulingfeng365/xile-shop/pull/26)）：`territories.json` 和 `regions.json` 两份源文件在两分支逐份 blob 一致。分别按 ID 比对 296 区与人口结构、父市、岗位和住房单位：296 个 ID 唯一，无错配，常住人口合计 25,000,000。不是对真实建成资产或运行态的验收。
- CITY [#22](https://github.com/gulingfeng365/xile-shop/pull/22) `8c26a95` 选定青榕区 `YD-QL-04-D01`（父市 `YD-QL-04`）。同一候选版本数据为 84,149 人，城镇 79,493、乡村 4,656；44,133 岗、37,756 套为规划输入，不是实际就业或库存。农村住户 `null/unknown`，不从人口或房屋反推。CITY 的 Place 目前仍只登记到市，没有持久住户数据。
- 绑定键：`(geoVersion: XL-GEO-1.0-rc1, districtId: YD-QL-04-D01)`；Demand 另保留自己的期间和 schema 版本；Place 保留 `buildingId/revision`。不能把 `settlementId`、区 ID、城市 ID、门牌混用，也不能把旧门牌直接改写成区号。

## 对接分工

1. **GEO → CITY / MACRO**：复用现有 296 区 ID，不新编号。给出版本化的真实聚居点 ID 与两条隔离坐标样本：区内唯一匹配、边界不唯一或未命中。仅取得市级标识时，不得按市归入青榕区。
2. **MACRO → CITY**：复用已提交的候选 Demand。分开统计人、岗、套、户；农村住户未知不阻塞门牌及迁居夹具，缺户数的农村容量计算继续明确拒绝。正式统计仍待上游。
3. **CITY + LIFE**：青榕区先走一个合成住户：旧门牌可读，已完工 Place 绑定区且带版本；重放同一迁移事件不双迁，失败不丢住户、不动资金。Place 的局部 `doorXY` 不可直接视为全国坐标；没有明确坐标转换或有效聚居点映射就保持未绑定。
4. **SHARK → GEO / CITY / LIFE**：发现真实接口不兼容：SHARK 的 `readClock` 接受已暂停的 `rate=50` 及历史 `revision=null`，GEO Space 要求暂停的有效速率为 0 且 revision 是非负安全整数。隔离对接在 SHARK 的出站适配明确配置倍率与有效倍率的区别；只有上游真实 revision 可传给严格消费方，缺失明确报告，不使用 0 或本机时间伪造。运行 50、暂停 0、暂停且配置仍为 50、旧载荷缺 revision 四种夹具分别验收；暂停始终拒写。此项是接口缺口，不是已有补丁。
5. **待后续写入契约**：正式 Actor 仍需经现有身份关系获得稳定 `personId/actorId`，不能把登录 UID 当作同一个标识；收费和迁居写入使用现有账本/回执所有者的最小单位、幂等和版本检查。未验证真实单位或授权时，不伪造写入和回执。这个接口不阻塞此前的只读数据对照。

这里只记录对接证据和分工，不把「清单已更新」写成「各队已接受这份新契约」；原 PR 和各队回执沿用。
