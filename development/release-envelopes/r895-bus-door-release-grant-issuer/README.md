# Normal-door release grant issuer
Source-only, explicit isolated fixture. No official DDL, operation or authorization. Complements board issuer #1638 and original atomic consumer #1624. Requires independently vetted scene and actual exclusive seat owner. Every release issuance atomically checks the original active ride and board evidence, leased motion cursor, active exact formal handoff, original canonical arrival receipt/intent within its own time window, exact current open safe destination frame and surface, valid same world/epoch/role, precise external seat evidence, geometry and all six region frame/watermarks. Rejects missing/mismatched/expired arrival intent, closed door, invalid watermark, duplicate grant. Only the normal-door path; missed dwell recovery separately requires original actual landing-window source and is not included.

Native full original chain uses original #1641 integrated test at 53473818cb4d8a3359776d198be2bb0efd2f773f, optional FENCE_SOURCE #1643 and this RELEASE_ISSUER_SOURCE. Its prior manual fixture release grant is replaced with a conditional actual native INSERT SELECT. Prior #1638 issue, exact #1624 atomic consume plus original #1524 board/release and original bus/handoff trigger subset complete the same native round trip.

```sh
RELEASE_ISSUER_SOURCE="$(pwd)/development/release-envelopes/r895-bus-door-release-grant-issuer/issuer.mjs" FENCE_SOURCE="$(pwd)/development/release-envelopes/r895-bus-line2-seat-writer-fence/seat-fence.mjs" node --test development/release-envelopes/r895-bus-own-recovery/test.mjs
```

Latest SQLite 1/1 352ms, actual board/release native chain plus five grant reject conditions and duplicate. Explicit synthetic upstream data and actual original source/arrival fixture, not official QA or real public seat coverage. No fare. Current official DB lacks bus seat/issuer tables and region frames/watermarks are empty; production requires real owners and approved migration/integration, not fixture promotion.
