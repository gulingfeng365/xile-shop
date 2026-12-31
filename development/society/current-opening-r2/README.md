# Current anonymous national-opening R2 owner reader (v6590)

Independent server-only source candidate; no worker entry, deployed route,
production binding, public domain, R2 mutation, identity, asset, clock or
financial writes. Do not turn the initial baseline into formal activity.

## Exact local producer seal

Authoritative source handoff: national current baseline expansion's completed
local 296-object manifest, SHA256 (canonical JSON excluding manifestHash)
14a52b8fcea05c90ed7c5f77304d81d873c48381b4f79e1aab7601a84435dcfd.
Immutable source root a3bdaddd5a666f73c5cdba4efb56d01e1c54ac7963c0fdddf28e76d4882221e5,
kernel 163849c9ec42f9432bee7b2a3bc369534042f2f59d55a0e83743c4453eb02f2e,
planner 4b8ec7471a44e92c4c6f91190741bf0742082e4bddd9fa7b0aee98f045aae831.
Anchor epoch `national-initial-world.formal.v2`, epochAt 1802479753842,
committed world version 6590 / cursor 1805043030409. Static opening; not
runtime or post-baseline events. The completed manifest reports:

- 25,000,000 modeled people; 13,227,834 modeled households; 296 districts.
- 11,791,445 model assigned job posts, not formal hires or attendance.
- Opening model cash 2,614,527,483, business funds 10,376,471,600 and
  inventory 44,176,433; model quantities, not actual wallet/supply balances.
- 24,992,618 home and 7,382 planned return, all modeled opening phase counts,
  not observed street activity.
- 49,291 partitions and 49,893,129 compressed bytes, 213,107,580 raw bytes.
- Actual attendance/wages/assets/visible population unknown; zero formal
  writes/events, no historical replay, activationReady false.

## Integration contract

The sole existing authorized owner integration can optionally attach this
object to the existing national-statistics economy response. No new route
or selector here. Read failures return null; keep unrelated original stats.
The caller must set `confirmedRemoteSeal` to {manifestHash,closureHash} **only after**
the separate authorized uploader verifies every one of the 296 content
objects remotely and writes final model manifest and storage-closure.json last. Local complete files
do not constitute a remote seal. Proposed binding name:
`XILE_CURRENT_LIFE_R2` (dedicated private bucket, no public endpoint). It is
not created or configured by this PR. Configure only the verified existing
private R2 bucket, no account credentials or write authority in this module.

```js
const opening = createNationalOpeningOwnerReader({
  authorize: authorizeWorld63,
  readProcessedHead: env => readFormalProcessedClockContract(env,{readClock}),
  confirmedRemoteSeal: {manifestHash: trustedManifestHash,closureHash: trustedClosureHash}
}, nationalOpeningReadAuthority);
// existing authorized station-owner's exact GET economy section:
const v = await opening.forStatistics({request,env,actor:user,report});
// optional server-selected district only; not a public query/route expansion:
const d = await opening.forStatistics({request,env,actor:user,report,selectedDistrict});
if(v) report.anonymousCurrentOpeningModel=v;
```

National read issues two GETs for the exact manifest (<100 KB) and final physical storage closure (<200 KB), validates
canonical sealed SHA, pin/anchor, complete/anonymous/no-formal-writes flags,
all 296 unique district entries and hashes, and conserved sums. Pin is
immutable; advancing the actual head does not change this static baseline.
The result separately displays anchor elapsed and current committed elapsed
and the baseline lag. If epoch, current authorization, current head
version/time/revision or existing report's asOf changes during read, omit
attachment. Never return a different stale or partial seal.

Optional district read issues one more GET (two for split largest object), max 5 MB logical compressed. The physical closure must have exactly 296 logical entries/297 distinct parts, every exact manifest district/hash/size mapped to one content-addressed gzip object or the two content-addressed parts. Every part hash and total logical hash are verified.
Verify compressed object byte count and SHA first, then stream-decompress
only the 4-byte little-endian header length + at most 8192 bytes of JSON.
Cancel stream immediately. Match header district/anchor/planner and
partition phase digest to the sealed manifest. Explicitly return only
district/counts/model opening cash/funds/inventory/phase counts. Never return
raw model data, ordinal, identity, member, partition layout or internal
proof fields. No full-archive download or enumeration. No actual/formal
assessment inferred from the static model.

Owner-only, already authorized, same-origin existing national-statistics
GET exact economy selector; map mode, owner session twice, report head,
clock maintained. Ordinary players and alternative routes cannot read it.
This module does not extend existing household/self exposure or shared
route definitions.

## Actual isolation evidence

```sh
XILE_OPENING_FIXTURE_DIR=/path/to/operator-authorized-local-sealed-fixture \
  node --test development/society/current-opening-r2/national-opening-r2-reader.test.mjs
```

Three tests passed against the actual producer local v6590 final manifest
and actual first/largest requested district compressed bytes via in-memory
R2 get shim. Largest selected compressed district 4,677,978 bytes, raw
20,050,784 bytes; read only aggregate header. National read used two GETs;
requested district used three/four GETs including both seals. The physical closure and parts were built locally from the real producer files to match the announced split-object schema; final remote physical closure hash is supplied separately only when verified. Wrong/incomplete manifest, changed
head, unknown district, corrupted district, unconfirmed remote seal and
ordinary player fail closed. Actual anonymous archive not included in repo;
without authorized local fixture those two tests are skipped, and gate test
still runs. Remote R2 receipt verification/deployment/website acceptance
are separate responsibilities and are not claimed here.

## Exact R898 composer

`compose-r898-opening-reader.mjs` accepts only the exact live worker main SHA
3544d0f03cf2b0ac4893cd3374ddc04e44084584cced3dcd25bb2fac9155a4db and existing
statistics module SHA 84efdbf0cb5ddd99cf8e8f5e665147ede89627d449ae135de6252ee9d2f86abf.
It replaces exactly one existing lazy statistics dispatch, preserves its original
response, and only augments the successful protected owner economy GET after
repeat original A2 authorization and existing XileFormalWorldCatchup().inspect.
No shared module changes except this proposed main fragment. Uses explicit
final closureHash only after remote verification. It returns one candidate
private R2 binding and one auxiliary module; all current modules, assets,
bindings including temporary catchup bindings and cron must be preserved by
the actual sole integrator; no deployment occurs here. The candidate does not
register a new district route or change existing selectors.

Read-only Cloudflare GET supplied actual R898 main and actual stats module;
exact SHA matches above. Running the composer in memory with a clearly
synthetic closure pin demonstrated one unique reversible change: main text
5,749,758 to 5,751,034 characters, no change to stats bytes. The synthetic
preflight SHA 10962e4b540cc9443e716bbad7c9ebb3d1cd3e718368b16f29f6e99d7145308f
is not a deployment artefact and must not be uploaded. Final closure still
requires independently confirmed remote receipts. Actual Workerd HTTP/website
acceptance has not happened.


## Current official resource preflight, 29 December 2026 (16:33 resumption)

The original R898 release-envelope comment about bindings/cron is **superseded**
by the actual active version, not a deployment instruction. R896 was restored
at the original 15:11 deadline with 85 bindings, zero temporary controls and
zero schedules. The owner independently approved a new one-hour scope at
16:33; actual main Worker version `617be15f-44e8-4465-9c13-e5114ea6d943`
has 88 bindings and one existing scope-limited timer expiring at 17:33:17.
The original main/statistics bytes still match the pinned source. The
integration must preserve **only** the actual active resource set and any
later valid scope (never restore expired old R898 bindings). At this deadline
the scope/timer may be retired without rolling back the model reader. Select
the active version for bindings, not last uploaded settings. Do not create
new timers. This reader has no independent scheduled work.

The original packed clock adapter
`pop-formal-world-catchup-runtime.mjs` SHA
`fd4ab91bf8a3f81c55f2e4f12382a40e3ab9706b5f7043967de3f4f72b76b775`
has a separate `inspect` function: it performs readClock plus a D1 SELECT
of the committed head/epoch without checking the temporary catchup mode,
scope, or writing business/clock state. Static opening inspection remains
valid even if the actual lag exceeds the threshold for new formal activities.

`compose-current-opening-release.mjs` accepts the original verified main
and statistics bytes and the actual current versions of both. It builds the
existing protected statistics dispatch addition and the independent #1627
factory change from the same original main. Both composition orders generate
byte-identical dual-source output; inverse replacements recover the original.
The exact original and independently amended main variants are the only
permitted inputs. Never select populationEnabled=true without independent
authorization, scope verification and runtime deployment requirements
specified by #1627. A false choice cannot disable an already-active
population change. The additional renderer inserts one owner economy panel,
zero new fetches or routes. Existing `w4` UI previously ignored the new
response field. Stats source SHA after the exact panel addition:
`7b64dcde4eb6979aa91ac4494ffd6c35f9c5bb346dbb8e1ed7f90f88f88dd5f1`.
The main SHA depends on the actual remote storage closure. Never use the
isolated synthetic seal hash as a production pin.

The sole integrator can compose the opening reader only with
`populationEnabled:false`, or combine it with the independently verified
#1627 runtime with `populationEnabled:true`; re-read actual live version
before staging and before activation. Preserve all other original modules and
assets and apply the one proposed private R2 binding (not a public endpoint).
A formal dual scope contains private data and must not enter GitHub.
Keep the matching non-temporary version ready for exact timer retirement;
retiring the expiring catchup scope must not discard either accepted source
change.

### Actual isolated Workerd evidence

`current-opening-workerd.test.mjs` (run with explicit original fixture,
Miniflare module and exact packed clock module; no access to production):
```sh
XILE_OPENING_FIXTURE_DIR=/authorized/local/original/opening \
R896_PACKED_CLOCK_MODULE=/authorized/local/packed/pop-formal-world-catchup-runtime.mjs \
MINIFLARE_MODULE=/local/miniflare/dist/src/index.js \
node development/society/current-opening-r2/current-opening-workerd.test.mjs
```
17 HTTP positive and negative cases passed with actual Workerd R2/D1, the
exact original packed clock inspector, all 296 logical anonymous fixture
hashes, all 297 physical objects inserted into the **isolated** emulator,
and simulated manifest/closure inserted last. Largest object exact #1631
physical part lengths 2,337,000 and 2,340,978. National GETs=2, ordinary
district=3, split district=4. No scope and invalid synthetic scope both
read successfully despite 7,200,000ms authoritative lag. Repeat authorization,
changed head, tampered payload, unconfirmed seal, wrong closure and request
gates fail closed; the original report remains intact. D1 synthetic fixture
head version and receipt count unchanged. Node actual original fixture 3/3
also passed. No production writes, server tokens or raw individual model
objects used.

Note that the Workerd test wrapper exercises the exact reader/clock module,
not the entire official main worker. Production deployment and acceptance
remain the sole integrator's separate responsibilities.

### Official browser acceptance (read-only, no extra network replay)

1. Only after the authorized uploader's actual 296 logical/297 physical
   storage closure is complete, verify remote sealed manifest/closure hashes,
   exact complete list, private bucket access, actual active version/resource
   preflight, unique anchor and rollback. The reader independently rechecks
   both JSON seals on each requested owner country report.
2. On the existing signed-in station-owner website tab, navigate to
   `https://喜乐.shop/api/world/world63/society?feed=national-statistics`
   normal browser HTML, click **民生与经济** and wait for actual report. Do
   not use browser hidden APIs, retrieve cookies, or manually inject headers.
3. A verified report visibly presents **全国当前匿名模型基线**, model
   population **25,000,000**, **13,227,834** model households, **296 / 296区**,
   model assigned posts, baseline version and current committed difference;
   actual street/attendance/wages/assets **未核验**. Existing original economy
   records persist and refresh normally. Absence of this panel is not success.
4. If an existing authorized ordinary QA account session is available, open
   the same normal statistics HTML route and verify owner economy is absent;
   no account manipulation or private data reads. The exact API unauthorized
   negative paths are already isolated-tested above, not production claimed.
5. After deadline, verify the exact current deployed source including the
   new reader and renderer remains active, while only the temporary scope
   and its matching schedule are removed. Confirm the same owner panel
   without reactivating scope. No financial settlement, identity admission,
   actual activity, or clock mutation is part of this read.
