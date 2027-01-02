# XL-MAP-02: unsigned measured four-arm signal facility input contract

#29 / #32, owner: civilian map/traffic planning, independent source only.
Baseline: `ae421b86922f15e75f7e2a04a0e807207effca62` (`integrate/reconcile-map-1651`).
Current observed formal R1263 modern entry SHA 966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d,
map revision xl-map-02-05f56dbbb7a3b6f9ac5af2f9 / manifest 306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27.
The 296 district IDs in the checker exactly match the currently pinned signed directory's district order (directory SHA a1b4c3f20c7db8ea4c0f5ca9523a349791af9be25c7e887693cec1447ed3e117).

## Actual source boundary

- `city2d-grid.js` cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e / nation-data f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604.
- `city2d-rebuild-streets.js` 54b6235c99c39441d9fa30b391c3ddfdc7118abf917a15fe79cc20f9bd3c41e2; block ce9859d03e184c14ef476388121920d4ed425512f16ade3659f4c334899f8bb4; map-contract 0821aae9c125a36a2cdcf5625e158f5d28e6d90f6062fb78ef2357add1239d14.
- Original segment contract is id/from/to/points/lengthM/lanes/sidewalks/crossings/turns/restrictions. It doesn't establish a signal or a stop line. Original measured world tile advertises empty streetLights; retained original installation(tile) correctly rejects measured rebuild tiles. Actual existing signalAt, live retained node geometry checks, road signals/traffic queue and original first-person rendering (#1891/#2061) stay unchanged.
- Original 24u/m, existing lane 72u, walkway width 48u, walk line 156u, zebra 48u; fixed original stable national grid and nonuniform core row. Only a narrow unambiguous four-arm straight same-surface plan can use this contract. No ranking by invented vehicle flow or design assumption, no automatic population of intersections.

## Deliverable and stop condition

`unsigned-measured-signal-facility-plan.mjs` validates a map owner's explicitly selected site proposal against four original-shaped segment inputs. It requires canonical junction identifiers and actual grid coordinate relation, both real traffic directions, a near original zebra and both original sidewalk bands, exactly the already permitted three incoming turn movements per arm, no direction restrictions/closures, and declared same-surface/no-existing-facility review evidence references. A curb or bridge is not a signal. A candidate stop line spans only the incoming lane one metre before the original zebra (24u upstream), staying inside the existing segment. This is a new marking proposal, *not* evidence of original paint, original stopping authority or safe clearance.

The supplied evidence fields are declarations, not authenticated map-owner receipts. This module intentionally cannot prove that the supplied segment bytes, district ownership, surface/layers or absence of existing poles are authentic. The candidate has sourceAuthenticated:false, officialSignal:false, stopRuleEnabled:false, maySign:false, mayDeploy:false and no phase plan or pole positions. It doesn't add any signed map data, traffic order, physical fixture, collision or player/NPC movement permission. No runtime importer, no write, no network, no publication; original retained facilities are not changed.

Actual complete new-measured signal inventory and certified existing-fixture/grade evidence are missing. **Zero actual installations selected, generated, signed or enabled.** Next step: original map owner identifies and ranks genuine high-demand sites from verifiable source, supplies authenticated complete signed geometry and same-scope no-overlap fixture/underground census, independently reviews proposed stop line and poles/bases, electrical/phase and turn-conflict scheme, and signs a subsequent compatible map revision. Only then can the existing authoritative signalAt/phase/retained guard be adapted under original lawful traffic authority. For now the formal regional closures-signals producer remains unverified.

Precheck: two complete Node syntax-only checks, 3/3 pure geometry contract groups (4-arm proposed markings, original nonuniform 560/720u row arithmetic, 21 malformed/stale/layer/turn/zebra negatives) using **explicit synthetic mathematical fixture inputs**, not actual intersections, signals, game simulation, official gameplay or proof of safe traffic. No official QA performed. Rollback: remove these three independent source files only. Existing formal source bytes and authority untouched.
