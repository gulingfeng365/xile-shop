# 隔离候选：已认证交通政策的只读票价查询

以 `integration/xl-freedom-npc-sightings@80b76949c966f0bf894b832c67b7690dc30b6d85` 为基。以下三份原样移植自 `dot/certified-proposal-policy-executor-v1@6192f98c41c69ad5b65569b42b1b47339a7c32cc`，未修改：

- `effect.mjs`，源 blob `d3197eb8697438208aa1eb9d58db5ef47391d6d6`；
- `policy-executor.mjs`，源 blob `a6238d0a67edf75536e508e20e44c50255eaf514`；
- `transit-pricing.sql`，源 blob `70db8c110fb88698179c642319555f7d9055b460`。

没有接入站点 Worker 路由、前端、审批密钥、生产迁移或原有出票事务。报价调用方应提供服务器已核准的班次列表和 World 数据库绑定，不能直接把客户端报送的价格或线路当作可信依据。代码仅执行一条 SELECT，在同一数据库快照内读取权威 `xile_world_now`、有效且被写权限保护的票价版本、已通过独立签名核验且政府确认的执行记录。票价表的审批摘要由项目既有信任边界负责；本切片不签发或虚构批准票价。

- `policyPhase`：`active` 优先，待生效其次，只有旧效果时为 `expired`，没有记录为 `none`；效果起点计入，终点不计入。
- `status`：`quoted` 返回实际基价、比例、处理后的最小单位金额和报价编号；看不到目前有效的批准票价时返回 `tariff-unavailable`，现有票价不覆盖该线路时返回 `base-fare-unavailable`。后二者均没有可执行价格，也不默认零价。
- 合计各段基价后统一做一次 half-up 舍入。报价绑定已批准版本、实际班次顺序和有效执行摘要；时间变化只有改变价格依据时才改变报价编号。
- 这不是支付授权，既不预留座位，也不写票、钱包或历史收据；任何真实报价入口还需由主维护者在正确权限下集成。回滚只需不引用该读适配层，无需删除任何已生效档案。

隔离测试：`node --test development/v47/site-effects/transit-quote-reader.test.mjs`。测试内存 SQLite 使用原候选建表 SQL 和实际 Ed25519 签名的假资料，通过原写侧核验再报价；试验数字不是站点已批准价格。
