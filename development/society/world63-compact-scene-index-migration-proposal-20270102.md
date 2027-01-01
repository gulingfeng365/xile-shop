# 现役 R1244 compact scene 热路径索引专项提案（未应用）
基线：官网实际 Worker R1244 100% deployed `127ab292-267d-41a2-9dad-19140f3ecfc3`，原 packed current owner SHA256 `5098abc8db9eb8680cfc7492f8ea5f44ddfa427750e76e5bee80a03055f50ed7`。仅现役 XILE_DB 的 schema metadata/EXPLAIN QUERY PLAN，无效 epoch/假 CID/区，**rows_read=0 / rows_written=0**；没有实际人员数据读取，没有执行 DDL、部署或游戏测试。

## 明确瓶颈
- 现役 selected compact lookup：`SEARCH r USING INDEX world63_pop_compact_identity_review_lookup_v1 (epoch_id=? AND epoch_at=?)` 先执行，然后 `SCAN json_each`，因为原 index 列为 epoch_id,epoch_at,manifest_id,append_tranche_id,origin_district,first_ordinal,last_ordinal，查询并未指定前两个 manifest/tranche 列。全国扩大可能先扫同一 epoch 的全 compact receipt 再对 ≤12 目标匹配。
- collisionSQL 对每目标的 `(epoch,ordinal) OR global cid` 是 `SCAN m`，对历史 legacy CID 是 `SCAN l USING COVERING INDEX sqlite_autoindex_society_pop_legacy_identity_2`。实际 PRAGMA 证明 membership 主键是 epoch_id,epoch_at,ordinal，CID 唯一索引是 epoch_id,epoch_at,cid；legacy CID 也是 epoch_id,epoch_at,cid，没有全局 CID 前缀索引。必须保留原跨 epoch CID 核验，不能用单一 epoch 缩小范围。实体 `society_pop_source_cid_idx` 与 C38 全局 alias CID/ordinal 原索引均有效，无需新增。
- 实际 compact table DDL 明确 `reviewed_count INTEGER NOT NULL CHECK(reviewed_count BETWEEN 1 AND 512 AND reviewed_count=last_ordinal-first_ordinal+1)`；因而在原 ordinal ∈[first,last] 上增加 `first_ordinal BETWEEN ordinal-511 AND ordinal` 数学等价，保留旧多 campaign/manifest/tranche 歧义拒绝，不自行决定可覆盖范围。
- 候选无 index hint 的当前 schema EXPLAIN 已验证 CROSS JOIN 让 json_each 成为外层，拆 OR 使局部 ordinal 用原主键覆盖查找，但全局 CID 仍 scan、compact 仍仅 epoch prefix。**不声称新索引已加速**，该预检只是证明专项迁移确有必要。

## 提议 DDL（不在自动 migration 路径、不执行）
```sql
CREATE INDEX world63_pop_compact_scene_district_range_v2
ON world63_pop_compact_identity_review_v1(epoch_id,epoch_at,origin_district,first_ordinal,last_ordinal,receipt_id);
CREATE INDEX world63_pop_scene_member_cid_v2 ON society_pop_members(cid);
CREATE INDEX world63_pop_scene_legacy_cid_v2 ON society_pop_legacy_identity(cid);
```
全为 **非唯一索引**、不变更行/约束/权限/资产/时间/数据范围。新 source SQL 仅使用现有身份 guard 的等价拆分及上述有界 range。显式 INDEXED BY 保证新路径不会静默使用旧大范围 scan；缺索引会原行为 fail closed，禁止在迁移前安装。保留所有原原子最终 approval/世界游标/overlay/alias/历史 CID 检查。既有索引不删除。

## 成本与发布门禁
需专项生产授权及统一 #32/#1975 发布协调。先核现役版本、实际表行规模、实际数据库剩余容量和服务配额、可恢复备份/重建点及空闲迁移窗口，当前 25M formal range 不等于 25M 已 materialized/legacy 行，不能把范围当索引实际大小。构建每个索引至少扫描对应实体表/compact receipt 表一次并存储每行索引键与 row pointer；实际成本取决于已存在的行数、CID/epoch/区键字节长度、页填充和 D1 写入/存储限制，不预估虚假额度。未来 25M 实体增长会增加全局 CID 索引持续写放大和容量，应逐索引观察存储/用时/写锁/应用读流量；不要随意并行创建三个大索引。compact index 仅按实际分片 receipt 数增长，非逐人口。需分别验证原表/索引名未冲突；禁止以 IF NOT EXISTS 掩盖错定义。
获批且备份后按三项索引逐次建立，逐项 PRAGMA index_info 精确 readback，再在真实 D1 用 dummy EXPLAIN 验证全局 CID 都 SEARCH 新 CID index、compact SEARCH 新 epoch/district/first range index、JSON 外层且无全表 scan，保留原 alias/entity native index。任何遗漏或异议停止 source 发布。只在该迁移通过后由统一队列发布候选 source，在官网原正常场景验证相同有效目标/重复冲突/历史碰撞行为与读延时。旧或新版真实 QA 未完成均不能标已验收，不创建测试数据、正式人物或假回执。
回滚先恢复原 packed source 与原官方行为，确认无使用新 INDEXED BY 的现役版本，再经授权仅 DROP 这三个新索引（逆序），不动旧索引、表、玩家或资产。即使任一索引迁移失败也不得贸然删表/重建 DB。

## 可复用源码
`tools/compose-world63-compact-scene-indexed-reads.mjs` 仅接受 #2361 单独或 #2352+#2361 精确 packed 候选 SHA。实际原模块只读源文件纯文本组合后，单独候选 SHA256 `513bee340857478ecfbf9d7a9a4c0c7843a75297d6ea566b78719a2334a31cc1`、串联候选 `2ff2c808e6aeb6b0129a29d7588adefcc68f19614f06fee189601363e2d24d5f`。原 SQL 两处标记和新 SQL 两处标记均唯一，原 handler/export 尾部逐字不变。该工具不包含部署或 DDL 执行；DDL 仅为源提案常量。当前无新索引，实际效果未知；不能直接运行/发布。 
