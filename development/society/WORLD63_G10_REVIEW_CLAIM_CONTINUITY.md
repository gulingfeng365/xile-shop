# G10: durable active review status across temporary desk absence

## Reproduced defect

An existing genuine same-city review claim kept its 180000 world-ms exclusive lease after its officer's fresh station presence was temporarily unavailable or showed the street. Both another on-duty officer's claim and caller's renewed request were correctly denied by the original owner while that lease still held. However, `caseDesk` told the caller the case was unclaimed / awaiting review. The old exact native owner reproduces that contradiction.

## Small fix

Use the existing `activeReview` predicate for the caller's assigned receipt, instead of making the existence of the claim depend on the separate fresh desk presence check. A new optional `reviewDeskConfirmed:false` flag is exposed only on the authenticated own review-assigned receipt, with the original assigned timestamp. It discloses no identity, location, trajectory, or presence reason. The new phone states "已有接手，值班台暂未确认可继续核实" while still showing assigned/not dispatched. The old cached phone accepts the same existing status and timestamp and ignores the optional field; no client reload is required for a truthful old status. Existing review lease, original caller cooldown, claim/finish authority, cases, role generation, field assignment, dispatch and actual movement are untouched. This is an additive read-only projection change; no persistence fields, receipts, schema, role, asset, permissions or formal records are created.

## Actual isolated results

Node24.24.0 native SQLite exact original named owner:
- old assigned -> losing fresh presence shows awaiting even though second same-city duty officer cannot claim.
- candidate retains the same actual assignment and old assignedAt; correct unconfirmed flag; ordinary and other city do not get caller data. Current position isn't disclosed.
- repeated caller after the original cooldown but before genuine later claim expiry is refused, and second officer also refused. Real same-station presence restores confirmation without new claim or write.
- at the actual unchanged lease expiration second eligible officer can take same number; role generation mismatch properly invalidates old claim. Existing field dispatch status takes precedence over review.
- read incurs no synthetic state/receipt writes; original cached phone accepts the additive flag; invalid flag/status combinations rejected by new phone.
Real Chromium158.0.8127.0 at 390x844, exact patched public phone + localhost HTTP + same exact SQLite-backed named owner using three isolated synthetic contexts: caller call, officer takes, caller refresh retains assigned while officer presence absent, other officer has no claim, return confirms same claim, genuine expiration exposes same number and next officer takes it. Three synthetic operations; no JS errors. No actual website/production API, data or deployment.

## Exact release proof

```json
{
  "sha": "13ef1dd1e9bc19dd7a3da2e1f8ac86bae1539bd1b442891cfa5962bb1188326b",
  "assets": {
    "pocket": "3a2cccf0c94ee4eaa81a0a80cd1b1626dc5c5e853f5281025c413cc89188aba4",
    "city": "f75c1959e516b9b0fe22be9325df73d0b0d0129757be232076a85629da8c7f7c",
    "shell": "2f29d499d72657daa5e841cb0afad5fb840fef1d1e532b99857a6cdc40c5d83c"
  },
  "owner": "2d8ffa74fc33cfe19705f650732539a1caadac667c697d63e3647b439683dc4c",
  "inverse": true,
  "serverChanges": 2,
  "phoneChanges": 3,
  "bindingsChanged": 0,
  "staticMapChanged": 0,
  "fixtureProof": {
    "legalSha": "fcf310ac7883a54061c31f13c40b2f241f254cbcd1491f06bf7ec7e364f7c58a",
    "pocketSha": "0ed40cfc4bc7be31a7e137c59a66a512bce2f1c36bccc826d86eb3627d10c54a"
  },
  "deployment": "6091cf53-673b-4a1b-af87-7585aac29a79"
}
```

Independent two owner and three public phone anchors, two existing exact cache reference suffixes; proven anchor composition with unrelated #1343 station intake in either order at source level. Neither candidate requires the other. Current deployed baseline exact version 88c6ee35-0f3c-400b-9b9f-979779014c27, main 1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d. Only exact parent accepted by tool. All bytes reverse to original. No bindings/static-map changes. For future authorized release: recompute pins following other deployed candidates. Do not upload/deploy while paused.

Use `extractHeldReviewFixture(main,exactParent)` from `tools/world63-g10-review-held-packed.mjs` on the authorized exact existing Worker in trusted release tooling. This extracts only needed code and public phone slice, not production records or whole Worker. Native and optional scoped localhost browser:
```sh
node tools/test-world63-g10-review-held.mjs /path/to/fixture.json
CHROMIUM_PATH=/path/to/authorized/chromium node tools/test-world63-g10-review-held.mjs /path/to/fixture.json
```
Source candidate only; user paused production publishing. Official live verification remains pending authorized dedicated test accounts.
