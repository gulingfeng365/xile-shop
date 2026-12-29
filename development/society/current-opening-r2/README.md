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
