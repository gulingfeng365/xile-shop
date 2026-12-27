# R488 exact enterprise/order CAS race remediation
Pinned official R488 Worker494 264139e6-ebc1-418d-842a-26650120695b integration `49cf2a5331fe0bacf20c1627502fcdf3ccd7a9be`. Original main SHA256 `a12698665a0b8a28eece0537c60fdf0d95965832737a02f15d109e6803a5421d`; candidate main SHA256 `c290eed40a2e34158b95970b652410b3e4c51048971667c2366b5cce57864553`.

Exact patch exports `patchR488OrderCAS(mainText)` and readable `patchOrderCASSource(sourceText)`. Only two replacements inside processWorld. The full prefix and suffix surrounding it are byte-exact; every other external module, farm implementation, occupation directory, owner-only advice, DB schema, permissions, clock source and transaction guard must remain unchanged. The narrow retry policy applies only to enterprise/order; unchanged receipt, actual desk presence and all original checks and atomic write batch. Parallel independent clock+state reads; sample canonical clock again when needed. Only CAS conflict can expand original five tries to at most nine, with bounded jitter; 24-second cutoff for STARTING each extra attempt (already started atomic transactions finish normally). Never increase retries for non-CAS authorization, business, UNIQUE or balance errors.

`CITY_NATIONAL=1 XILE_R488_MAIN=/path/to/exact/official/main.mjs node --test tools/world63-enterprise-order-cas-r488.test.mjs` (same directory contains genuine existing pop-pilot-runtime.mjs).
5/5 tests passed on Node24 SQLite using real production migrations copied into private memory. R488 exact old vs patched:
* Independent five genuine SQLite CAS aborts: old version failed, balance120/0 receipt; patched sixth commits one order, balance72/1 receipt; source+carrier cash48, P&L cost48 and personal bank0. Exact repeat is replay, changed payload same ID rejected.
* Nine continuous conflicts safely return city busy with 0 order, balance120. No valid desk means rejected both before and after.
* Delayed independent network read fixture shows max concurrency1→2; old clock sample resampled, persisted world time unchanged. Not a production latency claim.
* Normal order both exact artifacts gives identical cash, stock, cost, source/carrier, km1.3, due1700006777029, account0, ledger1 and world version2, replay remaining one order.
* Preserves prefix and suffix, unchanged receipt/CAS and transaction guards. Conflict mechanism experimentally confirmed; official past error's individual cause still unverified due no attempt log.

Scope is high sensitivity because shared production economic transaction owner is touched. **Separate authorization wording:** 批准仅 R488 进货 CAS 读取并行、有界冲突重试修复正式发布，并用专用 QA4 在合法服务台正常进货48联邦币验证一次、不扩大权限或操作其他数据，保留 R488 回退点。
Only a designated publisher after reconciling current exact production owner and existing five external modules. If R488 changed, fail closed and port/reverify. Rollback original exact main and deployment, no schema change; previously committed orders remain legitimate commerce. None of this PR writes, binds, deploys or accesses production records.

