# Original healthcare catalogue / allocation provenance — source only

The current official signed original national map is unchanged. This review uses only fictional map source records and deterministic original source geometry, never personal records, an alternate game, a formal business owner or a new plot allocation.

## Actual nationwide evidence

The exact original public Git archive `c8fab364ad3578ce7b1b39015c719ab1da1a7d11` was independently read in full: 296/296 district raw payloads, 90,074,354 bytes, each matching the exact current parent manifest `306a19c7…`, zero missing/mismatched records. We then replayed the original retained static source for all 1,515 original healthcare legacy doors; all 1,515 exact old ID, name, use, lotId, variant, original district at both marker and wall centre, original city/sector/branch/office metadata. Current signed allocated settlement for every original door is explicitly bound. All 233 original source-bound settlements agree with the actual signed assigned settlement, not guessed.

| Evidence category | Count |
| --- | ---: |
| Public name contains 医院, current signed hospital design | 64 |
| Public name contains 医院, current signed clinic design | 1002 |
| Of 1002: exact original hospital catalogue, only candidate re-review | 995 |
| Of 1002: no exact original catalogue, remains clinic / programme unknown | 7 |
| Other public names, exact original hospital catalogue but current clinic design | 164 |
| Public clinic names (诊所/门诊部/卫生室/卫生所), all current clinic, unchanged | 17 |
| All original healthcare legacy entries reclassified only for future candidate | 1159 |
| All other legacy healthcare types unchanged | 356 |

The 995 named cases are 27 original Ginkgo catalogue, 908 original atlas slot-0 trade-5 and 60 original atlas slot-3. The 164 other names are separately listed; a name such as a 科创中心 or 商务广场 is not grounds to rename, grant rights, or assume actual medical operation. It is the original typed healthcare use and verified exact original catalogue that establishes a **future programme candidate**, not its displayed name. All seven unmatched old hospital names retain their actual signed clinic design. The 233 originally bound clinic records, 17 clinic-named records, 35 pharmacy/laboratory, 64 already-hospital records and any remaining unverified records remain unchanged.

Actual current signed design stock is 479 hospital models (64 old, 415 added, 80,388 *design* beds), 9,377 clinic models (1,416 old, 7,961 added, 562,620 *design* visits/day). These are **not** actual people, staffed beds, occupancy, contracts or operating capacity. The 1,159 candidates do not add a single real hospital or bed to the current map.

## Concrete source root cause and narrow fix

`placement.mjs` originally assigned a genuine closest settlement to each unbound service *before* `planServices`. `services.mjs: catalogueType` deliberately refuses a source that was originally bound to a settlement, but the mutated allocation appeared bound. Thus the exact original Ginkgo and atlas healthcare catalogue path was never reached for those unbound records; the original generic healthcare fallback is `clinic`. Original archive and today's unmodified classifier/placement assignment source spans are byte-identical.

V2 removes the V1 exported binder and its object marker entirely. The original classifier `serviceType` is byte-identical to the old source. The existing closest-polygon assignment moves unchanged in ordering and distance selection into the same private `planServices` call chain; the old source and newly selected allocated row are kept only in that call. Before any special catalogue classification, the existing district and real settlement-list validation succeeds. Only original unbound healthcare rows may retain the original source for classification, and only after the existing collector's exact `building(tile,lot)` re-reads the real retained original deterministic source map, without accepting a caller-supplied map or source declaration. ALL collector field keys and values must match, original marker/centre district and original identity are revalidated, and already bound rows retain the old branch. The selected allocated record remains exactly the old record and is the one serialized into the future plan. No new serialized marker, source/target binder, name, ID, original settlement, door, land or formal capacity change exists.

The build's actual `readInput/distribute` sends structured clones across Node worker threads. Therefore this is a trusted existing **static compiler call chain with exact original semantic source re-read**, not a cryptographic capability or JS object-identity claim. A field-identical worker clone is expected and authenticated only by the complete original record match; a copied allocated source cannot regain eligibility, and no public function accepts an arbitrary target to mint provenance. The original `planServices` direct non-placement caller behavior and original registry priorities remain unchanged. The original site is not changed.

V2 actual Node source tests re-read all 1,515 original lots with the exact old collector's `building` shape and final inline classifier span, 1,219 complete native unbound source records matched, 1,159 candidate changes and 356 unchanged. All 6,954 negative cases (six per changed record: false district, marker, caller flag, name, copied allocated source through plain old classifier and allocated-source re-read) passed. 1,159 exact semantic worker-copy positives also matched. An additional genuine original source record exercised the actual same-district input guard, direct false-target copy rejection and the original polygon-distance selector with two deterministic competing polygon fixtures. The all-national sealed assigned targets are preserved; this is not a new national polygon/location search (the original complete footprint archive was unavailable from the connector). Actual four-source Node syntax checks passed. No formal permissions, assets, capacity or geometry activated.

## Existing area proposals do not solve this

#2747 `typeOf` only includes already-signed hospital/mall/lodging/telecom/legacy shop types, not clinics. #2764's 252 measured floor handoff is a separate original subset, and #2769's 536 original programme geometry changes replay the prior hospital/mall source. None can count these old clinic classifications as already corrected. Their signed map activation, geometry/route gates and evidence remain independent.

## Reproduction and release boundary

This folder contains 12 exact sorted state proof parts and a manifest with all 296 original raw hashes, 1,515 locator SHA and actual classification batch hashes. The 1,159 proposed records preserve original ID, name, existing assigned settlement and signed original geometry metrics. The original native source core modules and registry were normalized only for import cache tags and checked against exact archive sources; archived module code and immutable R1263 dependency source were used for static census geometry. The full local-archive reproducibility driver is syntax checked; the actual national and native/old/new tests ran as equivalent pinned source-only operations without launching a game.

```sh
node --experimental-vm-modules development/map-versioning/rebuild/review/audit-original-healthcare-catalogue.mjs ARCHIVE_ROOT R1263_ENTRY R1263_WORKER
```

**Do not rerun the original first-map builder to replace the live signed map.** The future physical work must begin with the sealed parent, prove land/real room programme/entry/parking/routing constraints and all original rights and door identities, then use the legal original publisher, signed map process and actual official acceptance. If a plot cannot fit the intended programme, retain the original and separately document the unapproved alternative or unresolved gap. No hypothetical capacity or new land is counted here; no publication or production write occurred.
