# Original missed-dwell landing grant issuer

Independent isolated source-only candidate. This is not teleporting after elapsed schedule time. Actual original seat remains held until original recorded safe door-open arrival window exists and an independent original current landing surface/arrival intent is present, within explicit current time and role/epoch scope. It rechecks the original active ride, board evidence, motion ownership, formal handoff, historical arrival window, exact current landing surface and canonical arrival receipt, six region source watermarks and geometry, and original current world. Landing-only key has no vehicle; the actual held vehicle ID and route remain bound separately. Landing-only seat payload must be empty because the operation does not allocate a seat, **not** a claim that external transit occupancy is empty.

Native complete chain with #1638 board issuer, original #1624 atomic consumer, #1643 unique same-DB writer fence, #1641 source recovery and exact original #1524 recover SQL (SHA256 ba91bc98…d928), passed 1/1 354ms. In fixture: board, refresh same lease/seat, true historical arrival window, passed dwell, current landing source, real conditional recovery grant, actual original release trigger/canonical handoff, refreshed walking without snapback. Missing current intent, deleted old window, wrong arrival receipt, stale landing source, invalid watermark and duplicate denied.

Run exact #1641 fixture at head 7209155107d8d338aa2e73b644a1b2637ed37ded:

```sh
RECOVER_ISSUER_SOURCE="$(pwd)/development/release-envelopes/r895-bus-recovery-grant-issuer/issuer.mjs" FENCE_SOURCE="$(pwd)/development/release-envelopes/r895-bus-line2-seat-writer-fence/seat-fence.mjs" node --test development/release-envelopes/r895-bus-own-recovery/test.mjs
```

Explicit synthetic upstream frame/watermark/arrival owner fixture, original native SQL transaction; no formal data writes or official seat/fare claims. Current official DB no ordinary bus tables or live region frames; must establish actual source writers/owners and approved migration, integration and official browser acceptance. No new production mount.
