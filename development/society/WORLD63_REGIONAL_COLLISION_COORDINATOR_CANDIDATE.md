# Active-cell regional collision coordinator: prospective source-only integration

## What currently exists, and what is absent

Actual formal street position is an indexed immutable `world63_formal_motion_receipts` + `world63_formal_motion_heads` pair. Existing native parking titles in `society_entities.body.caravan.vehicleParking` have actual saved poses and the existing `legalRegisteredPark`/vehicle-hull validator. `society_presence` is a short-lived client visual hint, not physical authority. A browser's ambient/NPC/ordinary private vehicle and bus/tram simulation is **not** a complete server-authoritative occupancy feed. Traffic planning, registered identities, historical activity or modeled public walks cannot substitute for those missing physical receipts. Closure/signal and all-parked-roster completeness are not proven by query absence. This is why no affirmative all-source collision grant can be derived from current official data.

The candidate adds `observedPartial` as a bounded internal read of actual sources: one atomic D1 batch of five statements (current world, two indexed motion head/receipt scans limited to 129 each, fresh visual-hint veto count capped at 129, verified saved parked-title subset by up to 64 owner PKs). It rejects a malformed/stale/saturated response; returns explicit incomplete status, missing categories, aggregate counts and source digest, never a lease. It requires the existing actual motion/map/clock context and trusted parking hull projector. No national member scan, no 25M-person materialization, no per-frame DB query.

## Concrete candidate for the next owner integration

New prospective DDL is intentionally **not** installed. All-source coverage requires six owner categories (formal motion, ordinary street, private/commercial moving vehicles, public transit, registered parked roster, closures/signals) with exact immutable source receipt, revision, digest, complete flag, same clock/topology and an independent **batch** source attestation. Real active-cell geometry is normalized from actual integer map tile keys. Every requested frame must cover the exact adjacent cells (max 9) atomically. Per-cell frames are immutable; head CAS prevents stale revision, world/clock regressions, overlapping active leases. Duplicated body identities across cells are deduplicated only if exact same receipt and hull; conflicting identities, source owners, missing category, oversized body/owner list fail closed.

A host must supply verified `readInstalledFenceProof` for **all** physical writers in the **same transactional database**, with explicit category list and immutable proof hash. No default/mock grant in production. The source attestation must verify exact current persisted source receipts/ranges, not trust client flags or the candidate's own frame. Fencing proof must be immutable for the authorized run or its revocation must be included in the same DB transaction. The module has no browser endpoint, no deploy action, no scheduler, no source owner bootstrap, no real NPC creation. Without the external owner proofs it cannot publish a frame or obtain a lease.

Published frames and exclusive leases are durable. One lease INSERT atomically validates all exact frame hashes/revisions and obtains all touched cell locks; conflicting cell coverage aborts the whole request. Lease is scoped to the exact actor/CID/generation, prior motion receipt, game epoch/version/time, clock, topology, rect, all frame receipts, and a fresh proof/nonce; max 2 real seconds from DB clock, no old-frame replay. `readRegionalCoverage`, `verifyRegionalCoverage` and `verifyRegionalLease` match #992 existing callback contract. Active source fences block cross-cell writes, and movement/park changes invalidate overlapping frame heads.

The optional registered-parked additive guards are prospective. They fence only changes of an existing registered parking title/pose in current epoch, with conservative 1024-unit bounding query, not actual private moving-body simulation. No broad player-body write restriction. The formal movement additive guard is on existing immutable receipt table and checks active cell locks for the actual swept bounding box plus 14-unit body; exact owner-authorized intent may pass. `commitFormalMotion` internally executes one D1 batch: checked lease intent → existing exact formal motion receipt → checked completion/outcome, then invalidates all leased cell frames. Old formal generated-walk guard is untouched; rejected source receipt rolls back intent/outcome. A later explicitly authorized #992 movement guard/owner proof is required. Existing non-leased formal movement remains unchanged apart from invalidation of any active local frame. No third-party distributed atomicity claimed.

## Query and lifecycle budget

- Observed partial: 5 bounded statements, one batch; current actual formal head index and title PK lookup. The presence hint query is only over actual recent client rows and cannot prove absence. If the real schema lacks a spatial index it must be separately measured/indexed before using this probe at many active scenes.
- Frame publish: 1 owner context/clock, 1 all-writer fence attestation, 1 independently batched source attestation, ≤9 INSERTs in one D1 batch, CAS checked in SQL. No partial commit on conflicting cell; ambiguous result is quarantined/no replay.
- Acquire: one current frame-set read (≤9 PKs), one batched source verification, 1 lease INSERT and 1 exact lease read; no per-NPC query loop. Lease validation performs exact indexed lease/current-frame/world reads and proof pin. Commit 3 transactional INSERTs, no retry. Existing physics/visual layers remain asynchronous and bounded.
- Only active observed cells, event-driven source writes and short lease windows. Do not periodically write every remote citizen or repeatedly query empty world. For old immutable frame/lease history, plan a separately approved bounded archive policy before sustained use; no deletion/retention migration proposed here.
- If an ordinary source remains browser-only or another Worker/DB partitions authority, leave coverage unavailable. Next engineering work is the actual server-authoritative active-region owner for ordinary people/private cars/transit/closures, exact completeness watermarks, and fencing their true writes in the same D1 transaction (or separately reviewed distributed reservation protocol); not a fake replay of visual hints.

Tests are isolated with actual map geometry, real existing formal motion guard/receipt rows and registered parked-title shape; all-source fixture watermarks and missing production source categories are synthetic only. No official database/website operation.

### Source watermark race and tested proof

Each prospective source owner must persist the exact scoped watermark in the same transaction as its physical source mutation. The coordinator rechecks all six persisted watermark owner IDs, revisions, receipt IDs, digests, validity and intervals inside the frame INSERT, and again inside lease acquisition. Watermark mutations invalidate frame heads and cannot pass active lease locks except the exact motion receipt backed by the lease intent. This closes the gap between asynchronous source attestation and frame commit, including invalidation before the first frame. Existing formal motion and parking candidate triggers invalidate their respective watermarks; the remaining source owners still must implement their own genuine transactional publishing/fencing before activation.

Source-only final tests: full native SQLite transaction fixture PASS (2.568s test; 1 overlapping lease winner, formal-player and registered-parking fencing, existing generated guard rejection with rollback, synthetic prospective-authorized receipt/outcome atomicity, stale-source and cross-cell denial, indexed source query). Actual native Miniflare/Workerd D1 fixture PASS (15.802s test; two overlapping cross-cell lease writes in one native batch abort and roll back both, real map and preexisting formal/park source shape, five bounded partial statements). All complete-source owner proofs in these tests are synthetic fixture attestations, not official-world evidence. No production writes.

## #29 统一运动集成记录（PR #1311）

负责人为 Codex，目标分支 integration/xl-63-single-signup-cutover，基线 fb62a8f。9926f17 原样接入 #1016，d28c9b3 增加同库写入保护，e3079a2 复用 #347 已包含的 #354、#359 及 #1307，保留现有乘客读取。1b149b5 在持久化前核对行人脚点和公交车身。按该分支审查，避免重复合入上游相同文件。

### 接入范围

- presence.mjs 将位置与外观内的车辆连续记录放入同一 D1 批次。启用正式停车校验时，两条语句对比读取过的登记、身份、世代和车辆运动数据。可视位置只用于否决冲突。
- world63-regional-writers.mjs 的 regionalWriterDDL() 返回待审查语句，依赖已有正式运动、停车、公交运动表和 #1016 的两份 SQL。它覆盖 society_presence、society_outfits、society_entities、society_world、world63_bus_motion、world63_bus_vehicle_frames，并监听正式移动回执。替换写入在旧记录消失前查原位置。封路等缺少精确空间范围的变更会保守地使该类别全域失效。
- 通过服务器内部的 observeAndPublish 先标记最多九格，再调用 collectSourceFrames。收集期间发生写入或有人抢先采样时，整批水位和帧提交回滚。调用者仍须提供真实的六类来源、独立 verifyFrameSources 和受审查的 readInstalledFenceProof。缺失时拒绝发放占位。测试中的完整证明仅为夹具。
- 独占宿主在 WORLD63_ISOLATED_TRAFFIC=manifest-v1 下共用公交闹钟。封闭名单中的直线路段按实际运动时钟推进，包含没有乘客的时段。到站、重启、暂停和座位均使用原有持久状态。扫过范围采用保守包围盒，可能误拦。未向公共客户端增加位置写入接口。

### 回归与交接

Node 24 全国地图运动、乘客及场景组 67/67。权限及隐私组 14/14，其中两项配置 MINIFLARE_MODULE 后通过。实际 Workerd D1 验证跨格租约、首次采样竞争和位置批次回滚。新增车身和脚点核对后重跑私有场景 5/5 及未乘车重启到后台乘车全程 1/1。以下命令在 development/society 执行。

```bash
CITY_NATIONAL=1 REGIONAL_LOCAL_SQLITE=1 node --test --test-concurrency=2 world63-{exclusive-isolated-owner,scene-authority,regional-scene-composition,regional-presence,regional-collision-coordinator-native,bus-service,bus-surface,private-scene-source,passenger-flow-authority,passenger-flow-scene,passenger-flow-schedule,passenger-flow}.test.mjs
# MINIFLARE_MODULE 指向 Miniflare 4 的 dist/src/index.js，使用临时数据库
CITY_NATIONAL=1 MINIFLARE_MODULE="$MINIFLARE_MODULE" node --test --test-concurrency=1 world63-{regional-collision-coordinator-native,regional-presence,presence-authority,qa-walking-presence-gate}.test.mjs
```

交付范围为 GitHub 源码。无正式数据库、绑定、时钟或发布变更。下一步由正式区域服务负责人核对六类实际写入清单，将正式来源凭据接入 collectSourceFrames 并验证同库约束，未验证前保持关闭。代码回退至本 PR 前的集成版本，无生产数据需要撤销。
