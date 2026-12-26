# R498 enterprise growth/life guard candidate (integration-only)
 
Evidence: [G11 exact Worker reproduction](https://github.com/gulingfeng365/xile-shop/issues/32#issuecomment-8085598952), [#507 growth probe](https://github.com/gulingfeng365/xile-shop/pull/507). Actual R498 Git `9d57bf8bf987e417581669e8b34987ac9014d427` and release main `bbbb95f83ea5bbc8fb0098ec4b9631f6f4eeb3989333c01cda96fc4ef5a1c532`. Exact source blobs: model `e4d46f9a93ffdc5da10027105b844372594ac60b`; worker `ba417a7659d1cc00f755ba8951406ba1ba72c205`; original life policy `553994b7ac9e747a5dabcf13f1207646fe1de6ea`; recruit `998e276a113ed5b2dafecece71768d7bae0615b0`.
 
The guard currently requires old/new NPC array length equality. Existing model legitimately appends a new firm and five roster records in `newBusiness`, via already-authorized found, registry, or periodic local NPC business. Separate `advance` calls to recruit may also fill an OLD missing roster, so permitting length increase or comparing only count ratios is unsafe. Original implicit NPC IDs are null, so identity-value equality alone also misses in-memory slot swaps.
 
The proposed helper captures a per-CAS-attempt nonpersisted witness in a WeakMap. Only the existing server newBusiness call site registers actual freshly constructed firm and precisely five newly appended deterministic recruit objects, sequentially, before their routine changes. At commit it compares original old NPC references/positions, firm order and location, old policy authority for players and original NPC prefix, and each witnessed new NPC reference and original CID/generation/terminal snapshot. Regular nonlethal injury and operating changes continue. Replacements, terminal changes, old roster backfill, arbitrary client population inputs, unrecorded growth and reused/cross-attempt witness tokens fail closed. No funding, appointment rules, state storage, bank trigger, case processing, or continuation policy changes. No new tables or schema migration. Legacy nonformal sandbox calls have no witness and remain unchanged. Work is O(existing roster + five per witnessed firm), with no deep snapshot copy.
 
Only independent helper/test files and `tools/xl32-life-growth-admission-r498.patch` are committed; original shared model/worker are unchanged in this branch. Unified integrator:
 
```sh
# From exact verified active source, after confirming no conflicting owner.
git apply --check tools/xl32-life-growth-admission-r498.patch
git apply tools/xl32-life-growth-admission-r498.patch
CITY_NATIONAL=1 node --test development/society/world63-life-growth-admission.test.mjs development/society/world63-life-growth-r498-integration.test.mjs development/society/world63-life-policy.test.mjs
```
 
Run the exact compiled R498/new baseline G11 growth probes and affected #507 transport regression next. Confirm 3,780→4,095 at the first scheduled expansion; legal found +5 and debit500 exactly once; legal found on expanded world +5; failed insufficient funds/backfill and forged command remain atomic 409. Verify no legitimate unrelated operation fails due to old object reference checking. Preserve all current official code / 5 actual modules / bindings except approved minimal logic. Coordinator owns any integration or formal deployment; do not deploy this draft as validated production.
 
Actual validation in tool V8 while cloud computer offline: 7 saved unit cases / 113 assertions, exact Git R498 original recruit and life-policy code evaluated (no fake behavior), all passed. Tests demonstrate old null-ID reorder omission and fixed rejection, positive 5/315 appends, knockout/injury preservation, mismatch/replay/identity/terminal rejection. Separate actual patch hunk application to exact original source in V8 verified two model + three Worker hunks and parse checks. Node SQLite/HTTP and compiled Worker integration remain UNRUN in this agent due to offline environment. No production data, deployment or source mutation.
