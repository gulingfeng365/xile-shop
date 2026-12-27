# Physical regional storage sharding — source-only draft experiment

**Do not deploy or merge as a finished production feature.** This architecture experiment does not change the active national initializer, shared entry, bindings, source identities, game clock, player or NPC rights/assets, or any production database. Its measured final secure variant did not demonstrate throughput improvement. There is no claim that 25 million inhabitants are initialized or that this prototype reaches 2 million/hour.

## Data and authority boundaries

The local native Workerd setup has three actual distinct D1 bindings/storage IDs: one synthetic canonical qualification authority, and two regional storage databases. Their physical binding markers differ and the test proves the canonical qualified-actor table is absent from region storage, and the region staging table is absent from the canonical store. Region writes are independent native database requests, not merely concurrent promises targeting the same database.

The synthetic canonical fixture is the only qualification authority. Its public key is pinned inside the immutable scope digest alongside the exact non-overlapping region intervals and ordered receipt metadata. The canonical authority exposes only SELECT-backed methods to regional code; the private synthetic Ed25519 signing key stays inside the authority closure, never in either region DB, a repository, or a report. Qualification validates the exact 512-or-tail actor list, ordinal and region assignment, deterministic synthetic CID, source digest and adult bitmap. The canonical source SQL independently prevents overlapping regions/receipts and duplicate CIDs. Region stores receive no copied authority or roster.

Each region has its own immutable job, lease, staged state receipt and outcome journals, pinned to the exact approved scope and physical region marker. A source receipt is reserved only once; same-region duplicate/unknown reservation never resubmits source. Local staging stores the canonical source attestation (not the private key); a forged local lease/stage/outcome cannot establish an aggregate proof merely by copying public metadata. After a committed stage or outcome write with a lost response, only an exact immutable persisted row can be accepted, with no second write or source replay. A surviving unresolved reservation is not automatically abandoned, retried or granted rights.

The aggregate reads exact regional journals, verifies every canonical source signature and job/lease/receipt/region/count/interval proof, vetoes duplicate or overlapping receipt intervals and rechecks the canonical scope/revocation at the end. It is a **staging evidence projection only**, not a canonical activation, rights grant, account, lifecycle, residence, job or asset write. No service route is introduced.

Cross-DB canonical revocation and a local physical write cannot be made atomic by this prototype. Revocation may leave a previously or concurrently written staged row, but no authoritative activation is exposed; fresh scope checks fail before outcome/aggregate and future aggregate reads deny even a previously successful signed proof. A final canonical read establishes authority as of its observed snapshot, not irrevocable future authorization. Future formal activation requires a separately reviewed design and explicit approval, including real C38 epoch, time, overlay, qualification, proof provenance and revocation/version consistency.

## Native test evidence

All results below are actual local Workerd D1 with fabricated source identities, not Cloudflare production observations. Artificial delays are deliberately added to the local test only and are not a benchmark of real service latency. Counts and hashes are exact for this reduced synthetic staging workload; it does not include R643 real private C38 source or canonical overlay proof work and its absolute throughput cannot be substituted for that production workload.

Final secure (durable signed source proof) suite: **4/4 PASS**, 202.356 seconds total.

| Mode (identical 6,144 actors, 12 source receipts, 38 regional native writes) | Serial wall | Two-region parallel wall | Throughput/hour | Relative change |
|---|---:|---:|---:|---:|
| No injected latency | 12.7070s | 15.4486s | 1,740,646 → 1,431,745 | −17.75% |
| 250ms injected before each source read, 120ms before each regional write | 24.5526s | 25.6206s | 900,859 → 863,307 | −4.17% |

Both secure benchmark pairs had byte-identical complete proof/lease/stage/outcome objects, one canonical store unchanged, identical 12 source reads/38 native regional writes and actual native write request overlap of 1→2. This overlap counts outstanding native D1 requests across distinct physical regional bindings, not simultaneous physical disk commits. Reported wall includes the aggregate proof read; fixture seeding and subsequent replay checks are not counted. The separate source runtime wall also did not improve in the secure pairs (12.0910→13.7243s and 24.0008→24.7441s).

An earlier unsigned, ordinary-path-only version passed its initial suite, measured +20.61% no-delay (16.7973→13.9274s) and +69.12% under synthetic delays (24.7771→14.6502s). Those earlier positive figures cannot justify deployment: its durable post-restart proof lacked canonical cryptographic attestation, so it was strengthened before final verification. The final signed workload is the actual draft, and both final throughput comparisons are negative. Short local samples and shared canonical SQLite/Workerd compute contention can vary; there is no demonstrated secure throughput gain.

Native safety evidence:
- Physical region attribution, duplicated/forged shard object and canonical interval overlap rejected.
- Removed second-region ordinal 513 is genuinely free; inserting first region's CID into it separately fails native UNIQUE(cid), and incomplete source cannot stage.
- Directly fabricated otherwise valid local lease/stage/outcome using a fake canonical signature rejected at aggregate; no automatic source resubmit.
- Actual canonical revocation after a stage write prevents outcome/proof, retains immutable staging evidence, and causes further calls to fail closed; later canonical region revoke invalidates a previously completed signed aggregate.
- Lost response after a committed reservation caused zero source calls for that shard and no resubmit; independent other shard could proceed; full aggregate denied incomplete exact scope.
- Four lost stage/outcome responses after actual native commits recovered by reading exact existing rows, with two source calls and no second state writes.
- Concurrent same-region duplicate receipt denied before source; exactly one lease, stage and outcome.
- Canonical source data unchanged for both benchmark pairs, except explicit synthetic revocations within the adversarial safety fixtures; production writes zero.

## Next research/approval boundary

A physically sharded layout has a useful correctness boundary, but simply making parallel cross-region operations does not prove faster deployment. The shared read-only authority and same local Workerd process may dominate these tests. An independent non-production performance experiment would need separate real execution isolates and controlled measurements of canonical query/RPC, regional batch writes, CPU, memory and end-to-end aggregate wall, without duplicating or weakening authority. Do not run that experiment against the current production job. New DB/binding creation or any actual formal data operation requires explicit separate authorization.

The prototype limits one scope to 16 regions and 4,096 compact receipt records (512 actors each); this fixture is not a 25M manifest. A real nationwide design needs independently approved bounded regional scopes, a canonical global disjoint range/identity commitment, partitioned per-region queues and hierarchical aggregate receipt roots with global proof verification. Do not populate a second complete canonical identity roster merely to adopt sharding; existing C38 qualification source should remain sole authority. Production integration must preserve existing active-world/overlay semantics and exact state bytes; this prototype intentionally does not implement those.

## Reproducibility

Use installed Miniflare on a local development computer, no external traffic required:
```
cd development/society
node --test --test-concurrency=1 --test-reporter=tap world63-pop-region-storage-native.test.mjs
```
If Miniflare is installed outside the repository, set MINIFLARE_MODULE to its local miniflare/dist/src/index.js. The tests create disposable local native stores and ephemeral synthetic keys, use only isolated fabricated source data, disable telemetry, and remove the fixture stores on completion. The two draft SQL files are **fixture schemas**, not approved production migrations; no current databases, live job or official source were accessed.
