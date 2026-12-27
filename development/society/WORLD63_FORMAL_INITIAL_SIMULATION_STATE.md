# Formal initialization of nationwide synthetic game population state

Independent prospective source candidate for the approved-population work stream. This is not a production migration or public API. It imports the existing national population index and C38/compact identity review contracts. No new identities, real rights, money, jobs, materialization, or canonical life events are minted.

## Two counts, deliberately distinct

* An eligibility receipt is a prior proof, not simulation.
* A separately authorized initialized simulation record commits exact eligible immutable ordinal coverage, with actual adult qualification at source observation and baseline lifecycle `simulated-active`. This is an abstract synthetic game actor baseline, not formal residency, legal lifecycle, actual presence, duty, tenure, or a canonical household event. A canonical overlay takes precedence: existing members are reserved, and later overlays are dynamically excluded from baseline activity.
* No generation change, canonical member insert or update, housing title/lease, bank asset, actual income, actual employment, or actual coordinates occur. Numeric birth/age is unavailable from the verified batch contract: return null; adulthood is verified only according to source observation and processed cursor. Household identity, model size/position, single/family type are deterministic modeled projections from existing national index; sample group from the C38 income-model distribution by household reference. All actual income/wealth, home, household, occupation, and presence remain null. Do not claim that household or income model constitutes verified legal records.

## Adapter

`createFormalPopulationStateInitializer({c38,readApprovedInitializationScope})` exports internal `initialize`, `readInitializedPartition`, `readState`. All require the exact imported `formalPopulationStateAuthority` token. The independently verified scope callback must attest exact approval ID, receipt ID, policy, target, bitmap, count, and approval hash; no route or issuer is supplied. The source C38 adapter must be the existing real verified authority, never a caller-provided C38 facade.

The migration has approval, revocation and immutable initialization records. One partition is at most 512 contiguous ordinals, indexed by the already-existing admission receipt. Source C38 opaque read receipt and exact Merkle identity commitment must match the durable reviewed receipt, and approval revocations, active canonical source pins, and processed world cursor are checked again at commit. The SQL trigger rejects concurrent canonical-overlay creation. Snapshot reads include the dynamic overlay set. The bitmap encoding is little-endian bit per ordinal offset; activity bitmap equals initialized bitmap minus current overlays. The scheduler must gate activity writes independently, pin current processed cursor and current overlay set at its own atomic commit. Neither state initialization nor scheduler may create actual transactions or permissions.

An optional pure canonical initial-600k structural plan preserves ranges rather than assuming ordinals 1..600000 (39,328 ranges, 296 districts, 63 cities, 39,972 model single-person households and 160,035 model family households in the no-legacy planning fixture). This is not a production count. The general explicit-approved-national-range scope can initialize any exact eligible approved receipt across the national districts; canonical-first-600k additionally verifies real source admission classification on every selected row.

## Evidence and next gate

Pure structural plan tested for all 600k allocations. The native fixture creates only a synthetic local D1 with source proof adapter, routes zero gameplay writes, and checks 30,720 distinct admitted identities through actual bounded initialization. See the independent fixture result before claiming runtime verification. No production migration, source access, real data writes, deployment, or official site acceptance; those require independently scoped authorization, latest integrated version, release coordination, and owner verification.
