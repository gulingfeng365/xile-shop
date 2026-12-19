# R137 railway native role binding read-side contract

Test-only continuation of `912ba72` and its isolated original POST/atomic storage check. It deliberately does not wire the tentative binder to production. The selected `readWorldView` and `playerView` functions are byte identical between `912ba72` and accepted R137 mirror `11de610`.

```sh
node --test tools/rail-native-role-readback-contract.test.mjs
```

In isolated V8 source-entry replay, existing new-ride guard produces native CID/world binding. A read-only projected GET from synthetic stored state returns it unchanged for G102 and K102. Original old unbound records stay visible for existing flows but never satisfy the strict scoped recovery check exercised by this fixture. Wrong world, CID or role generation refuses recovery. This is an authority/storage/clock boundary double around actual relevant GET and player-projection code, not full HTTP, Cloudflare D1, produced ticket, native test runner, account, deployment or official acceptance. No user asset or history is changed; no mount to real GET or board source here.
