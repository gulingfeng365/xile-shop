# Canonical native amendment source replay — actual national preflight, not a map

This is the existing original map owner's **source replay preflight**, not an alternative publisher, game runtime, migration, route permission or formal signature. It is deliberately independent of the future explicit indoor geometry sidecar and never writes a map pin or game-readable manifest. No deployment, formal state or rights change.

## Exact source

- Original signed parent `xl-map-02-05f56dbbb7a3b6f9ac5af2f9` / manifest `306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27`, all 296 original districts.
- Actual reviewed #2547/old #2449 native review chain and #2585 materialized raw sources: base inventory SHA `53278610b6835e4f11baf17dac7d458520d32084d5c0d5e002f1305869aecb48`; compact inventory `a53eab9caac3b94c5e83107f31fd537658ab8c16722c1bac17d804a9eab1e188`. Original directory SHA `a1b4c3f20c7db8ea4c0f5ca9523a349791af9be25c7e887693cec1447ed3e117`. Each district's independently pinned original native review must be provided by its exact SHA.
- Exact source checkout at `2ee823912e114c67c91294bf5dbee12d2ea968e2`; actual original map native readBlock/auditBlock, existing-reblock-impact measured digest, landIndex, nationalIndex, original public source input bytes verified against the embedded 170-file source roster. Current map owner rail-amendment and settlement-plan Git blobs `f1976cdc32da56aa5c6a51a1ca8981daa7119415` / `3486e5c1377bc48bf9a851b3414679dd79afdb0b` exactly match these historical original sources. The later district index iterator is not required for native readBlock geometry.
- Original #2753 canonical native geometry/area spec proof is retained separately, not rerun as a game.

## Actual static result

All 296 raw reviewed source pairs reproduced byte for byte from typed operations: 377 append-only native catalogue rows, 22 original legacy spec index changes, 274 original settlement allocation sequences. Every changed allocation uses the actual old native review's measured before/after geometry SHA and ordered split ranges. Actual 535 old / 564 new blocks independently use native readBlock + auditBlock. All 564 candidate land placements passed original administrative boundary, original settlement/construction envelope, water/transport constraints through the original landIndex. All 664,626 candidate block reservations had no duplicate occupied cells or over-budget expansion; 664,597 original blocks. Original 4,936,772 buildings, 79,582 legacy doors, 4,857,190 generated serials remain, with 536 same-use/floor/capacity programme changes. 14,007 original encoded station-host records retained exact row bytes and no changed station-host record. This number is **not a new station count**. Old 10,581,662 -> 10,587,088 geometry parking bays, not assigned cars/rights. Original road/metro/shopping/passage raw sections are unchanged, not recertified. All 137 source-only masks (638 targets) remain DRAFT-v1, sourceOnly=true, mayActivate=false.

For each district, compact references are independently summed into original/new physical building, housing, bed/unit, service capacity and five area fields; original measures match original signed summaries. Actual changed block native audited quantities update only the original native **block** stats (parking, blocks, footprint/land, extras, facing). The output intentionally does **not** copy untouched historical route/rail stats or claim a complete publisher summary. Full replay proof 1,612,650 bytes, SHA `5c5bc49461d5f300937f0aee80397520ea9170dae2e40a3823e32b4b932a266e`. The compressed 296-row measured summary decodes to 507,228 raw UTF8 bytes, SHA `130a70a0f825dc4fef82237ce1b9984dd977665c3db4f39be1754c7f308b33a8`. Recover by concatenating the four listed base64 pieces in order, base64 decode, gunzip; see evidence manifest. This is not a deployed map report.

## Exact current publisher blockers

The actual original `reviewedRailDistricts()` explicitly rejects any `topologyDigest` difference ("street boundaries changed") and changed allocated block count. Existing settlement audit also locks its independently surveyed original native topology. The actual native `topologyDigest` produced **263 changed districts, including 173 with retained original footway sources**, row proof SHA `7ffe76646659d4be035c86a57d595cee28ae2c870a980fc171ebdcc02d48829a`. The 29 added allocation blocks also cannot pass the original same-count gate. This is not an instruction to relax either guard. A new exact typed owner-approved rail/street/settlement replay, including the full national route/parking/position continuation evidence, must precede any actual seal. A raw DRAFT mask cannot satisfy the `reviewedCompactMask` approved descriptor. The actual native route atomic fence and reviewed map gate remain false/null; actual map authority, title, parking assignments, rights, migrations, formal approval and official website acceptance remain null. No source changes to those gates.

## Reproduce (static source only)

Use actual exact original source checkout and actual materialized directories, with the externally constructed native review SHA -> exact file path index (no private data):
```js
import {readFileSync} from 'node:fs';
import {inspectCanonicalNationalSource,inspectOriginalRailTopologyVeto} from '../../canonical-native-amendment-source-replay.mjs';
const reviewIndex=JSON.parse(readFileSync(REVIEW_INDEX));
const result=await inspectCanonicalNationalSource({sourceRoot:SOURCE,originalRoot:SIGNED,baseRoot:BASE,compactRoot:COMPACT,readNativeReview:d=>readFileSync(reviewIndex[d])});
const veto=await inspectOriginalRailTopologyVeto({sourceRoot:SOURCE,originalRoot:SIGNED,baseRoot:BASE});
```
Use `CITY_NATIONAL=1`. The source inspector returns in-memory source-only evidence, cannot issue a candidate manifest. The actual full national positive preflight and actual source topology digest inspection both executed successfully. The repository test file adds re-run checks for exact sample, changed-review rejection and original rail veto; the executor disconnected before the final negative/test-file rerun, which is pending. No game was launched.
