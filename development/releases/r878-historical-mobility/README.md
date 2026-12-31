# R878 official historical household mobility model archive

This archive preserves the exact ten source, verification and release-composition files of [PR #1565](https://github.com/gulingfeng365/xile-shop/pull/1565), source head `d9be38637c2c555c48a666b42ccb46e881a6347e`. All ten Git blob SHA values were checked against that source commit after copy. They are intentionally preserved in this release directory, not silently added to the default runtime or original model source tree.

## Official delivery

The root release controller completed both serial deployments and actual official owner-page acceptance:

- private owner: `xile-national-life-owner-v17` version `a52f40ec-e26b-4a11-b174-2d3e0313eec5`; current mapped entrypoint `NationalLifeEconomy.readHistoricalMobility`; existing 16 bindings and original cron preserved.
- official main: R878 version `4c4cd858-5419-402d-80d5-f7a1dc131e31`; existing 84 bindings, 271 assets untouched. Main worker and 57 other main modules byte-identical; only `world63-statistics-runtime.mjs` changed.
- Actual owner-page action: nationwide economic statistics → click “读取历史首日家庭车辆模型” → verified 7,475,851 scenario motor vehicles, 607,396 scenario private-car commute legs, all six income groups, original day1 closure/report and overlay digests, and explicitly historical day1 while latest sealed day is 3. No formal private cars, registration, licence, actual journey, ownership, wallet movement or resource creation is implied.
- 25,000,000 people / 13,227,834 model households; original absolute household identities are not public and are not mapped to formal title records. Scenario stock uses original opening income calibration and observed day1 budgets (monthly stock remains unavailable). Tenure is unknown. Original source cash and formal game wallet remain unchanged.

Source root `a3bdaddd5a666f73c5cdba4efb56d01e1c54ac7963c0fdddf28e76d4882221e5`; original day1 seal `8a69ac003878232aa9f9386f5a3b501233d09073060150865f0401bf22c582d4`; report `7dab0384e6ae7940e564c8f70a3998db34ed48714d3e85b7d649d4436be0d1b2`; scenario aggregate `af7be65642a196e3aa868b051e6f071576198028fdd5e66eaea61d63b0423ef9`. Local replay checked all 296 raw checkpoint hashes and 296 input hashes against the actual production-sealed manifest; 137.317 seconds total, zero R2/materializer tasks, zero production writes. Actual integrated isolated Workerd owner/statistics navigation test was 134 ms; that is not an official latency measurement.

## Reproduction and maintenance

The exact old R877 source pins, new deployed candidate pins, inverse compositions, and both-worker module manifests are preserved in `world63-national-life-mobility-history-r877-release-manifest.json`. The root controller verified the complete deployment module hashes and resource counts. Do not substitute the current mutable world or assemble a generic model checkpoint; use the precise source root, epoch, day, seal and report. Runtime candidate module `world63-national-life-mobility-historical-day1.mjs` is self-contained. It is a release-pinned immutable read, explicitly not the HMAC-cache/queue path. It must never issue a formal ownership, travel, payment or driver authority. 

The other incomplete original-model stack (#1316, #1538, #1541, #1550, #1552) remains its own branch graph. In canonical integration, original model report/closure/kernel modules are not yet merged. To rerun original replay/native standalone tests, create an isolated checkout at `7f2224d67de408862427ef8cc1289bcbc955c0df` or full #1565 source head, place the exact archived source files under their original `development/society/` paths, and provide the authorized original inputs/archive/closure artifacts and test-only Miniflare fixture. Never copy private checkpoint bodies into Git or use new production resources to rerun that test. `*.workerd.mjs` test tools use exact prior owner/core/statistics packed code and local original day1/day2 aggregate report/closure fixtures; no direct live data modification. See the test arguments in the source files.

For future revisions, repin the actual live official and private owner baselines first. Historical day1 is not current daily stock: do not update the embedded result by changing a day number; a new sealed day must be separately replayed and verified. Existing later model progress remains independent. Standalone immutable historical read may be kept indefinitely with exact authorization checks.

## Rollback

Use the existing unified serial release queue. Roll back main statistics first (inverse from `b8d1144374856ba03103f42eb4a9ba8eb4a42a996207e2d09382655cb7f29381` to exact old R877 `0f115da4ded4fe13f0276265cafa2776dfe2cd41465fc6b4c8621a5e5117e63b`), then private owner (inverse from `068a6a2d22fed7419075d8e716af446a80f013731e8cbf1ab1a40ea2fb2378fe` to `668a0d6bc5c7f84b5a5837aae25ee4f7dcf14d731100314ef29b883de44b9edd`, remove only added immutable module). Preserve any unrelated newer release changes by repinning and applying exact inverse anchors, not blindly restoring old mixed source. Original world model archive, current formal database, financial ledgers, and all game assets are unchanged by this release and must not be rolled back. Existing economic trend and model frame are preserved. Current actual version, scope, resource and rollback safety must be verified by the root release controller before any action.

Source archival only. No production deployments or writes in this archival change.
