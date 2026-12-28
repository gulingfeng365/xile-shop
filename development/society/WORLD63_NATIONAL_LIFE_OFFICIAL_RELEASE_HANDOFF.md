# Root-only exact R2 release phase handoff

Root owns the specifically authorized two-bucket creation, dedicated Worker staging, trigger activation/retirement and formal release. No production operation has been executed by this handoff. Never modify xile-world63-official, existing formal identity, wallet, saves, rights, clock, existing D1 or another Worker. The only D1 POST is SELECT for the immutable formal epoch and committed cursor; actual account IDs and D1 UUIDs are not returned.

## Exact private resources and pins
- Input R2 xile-national-life-v17-input-a3bdaddd; archive R2 xile-national-life-v17-archive-a3bdaddd; both Standard, dedicated and private.
- Temporary importer xile-national-life-import-a3bdaddd; private subdomain and previews disabled, HTTP always 404, only input bucket binding, exact source pin and import gate.
- Dedicated model owner xile-national-life-owner-v17; private subdomain/preview disabled, 2 modules, no official site route automatically added.
- Root a3bdaddd5a666f73c5cdba4efb56d01e1c54ac7963c0fdddf28e76d4882221e5, original model SHA 33373dd3a8cbb6965150fccdc14713cc9b27b801c892afae42d2900ea19616a1, final host SHA b7d04a3e4e3178b557d2ccd942c19de62dbd278cf983c3e11ede0024e60df21b, import-owner SHA 7ffdee678007130cf1ab564562e7e407f35d1985d8443695769378565ee48db9. Manifest pins all 20 importer modules/297 anonymous inputs.
- Original runtime compatibility date 2025-04-01; no changes to existing official runtime. Owner reads existing XILE_DB exact physical ID internally and WORLD_CLOCK service xile-local-transit-scope/production. Both read-only by clock contract; temporary importer has neither. New owner writes only model archive.

## Account subscription
If GET /r2/buckets fails, stop. The owner can go to https://dash.cloudflare.com/?to=/:account/r2/overview, select the same account's Storage & databases > R2 > Overview, complete the normal R2 checkout and reconnect the standard connector as needed. Official documentation https://developers.cloudflare.com/r2/get-started/. Do not bypass denied or declined confirmation, request credentials or use another account. Once R2 GET succeeds, no repeated subscription submission. This script contains no billing subscription action.

## Root-only invocation
Use local pinned script world63-national-life-official-release-orchestrator.js and same-folder world63-national-life-official-cf-release-body.js. Generated artifact locations are exact original model build-v3 and input-package directories; if restoring private ZIP set dir, hostDir and bodyPath to extracted locations.

```js
const q=await tools.exec_command({cmd:'cat /tmp/xile-life-host/development/society/world63-national-life-official-release-orchestrator.js',max_output_tokens:12000});
const run=new Function('tools','return ('+q.output+')')(tools);
text(await run({phase:'preflight'}));
```
Common fields on every authorized mutation: approvedScope:'approved-original-model-two-buckets-only', expectedOfficialVersion:<exact current active UUID from real preflight>, expectedEpochAt:1802479753842. The actual head/elapsed day may advance; read preflight before action. At observed R861 28 fully elapsed model days. Earlier preflight refused stale R861 UUID and returned new 48c33a9a… active version with 80 bindings; not a permanent pin. If main changes, re-pin; never modify it.

1. prepare-all-disabled: create both buckets and bootstrap two inactive Workers, save exact bootstrap receipts. If previously created, pass confirmExistingOwnedBuckets:[exact two verified names] only for known owner-created resources; or independently run bootstrap-importer/bootstrap-owner. No unknown existing Worker replacement.
2. start-importer-approved plus approvedTemporaryTrigger:true: stage exact enabled importer, verify staged version bindings/etag, activate, verify exact 20 active module SHA, then temporary cron actual import, not status polling. Separate stage-import, activate-import (version and stagedReceipt), trigger-import equivalent. Use actual job result; do not repeat uncertain writes.
3. verify-import read-only optional: verify every original 297 object SHA and catalogue contiguous 25M/296 ranges. Return proof only, no object bytes.
4. retire-import with importerDisabledVersion and importerBootstrapReceipt from bootstrap: confirm catalogue last marker, remove importer cron, verify all 297 SHA, roll back only importer to its original inactive version and verify exact content/gate/zero schedules. Keep buckets. Returns verified receipt.
5. publish-owner-unscheduled with importReceipt:retireResult.verified and approvedInitialDays:<explicit admitted historical day range >= current due days and <=366>. Stage exact original model/final host, verify bindings and epoch; activate version without any cron or queue. Service remains private; root separately mounts official route if authorized. Save rollback version. Separate stage-owner, activate-owner equivalent.
6. trigger-owner with approvedInitialDays and approvedModelComputeTrigger:true starts temporary actual model calculation cron; stop after approved initial run or when current, do not leave no-op status polling. Queue binding is disabled, any optional queue creation requires independent authorization. Real complete national sealed day proof is read-only verify-owner; pass approvedInitialDays to verify active owner hash/binding and cron, progress/actual latest checkpoint SHA, closed report/complete seal with 296 districts/25M counts. Browser acceptance requires separately reviewed main-site service mount.
7. stop-owner only removes dedicated owner's approved trigger and verifies zero schedules, requiring original approvedInitialDays. disable-owner additionally requires exact ownerDisabledVersion + ownerBootstrapReceipt, rolls back dedicated owner to original disabled version with archive retained. Never deletes production data/buckets.

## Actual tests and limits
- Complete importer transfer dry-run constructed all 20 modules in root orchestration, approximately 7.8MB connector code, no production request. If actual connector rejects size, stop and use approved normal Dashboard/official provider upload route, not unauthorized public write endpoint or alternate credentials.
- Isolated control-plane fixture test 1/1 uses actual 20 input modules, all 297 original object bodies/digests, exact staged binding/mode, disabled bootstrap, importer retirement by verified previous inactive version, owner activate without cron, explicit trigger/stop and rollback preserving archive. This is not actual Cloudflare deployment. Actual full source import native CAS Workerd, two-day real original model and scheduled owner Workerd tests are documented independently.
- Procedure does not enroll people, assign jobs, change money, or claim formal individual identity. Source captures known anonymous original model geography/quotas only.
