# Formal occupation assessment candidate (source only)

This independently tested server-only module does not create or assign jobs, authorize pay, activate population, or deploy a Worker. It returns aggregate assessment categories and stores isolated monotonic checkpoint receipts. Candidate SQL is not a production migration.

Production integration requires the canonical national private identity batch provider, verified current immutable epoch/range scope and actual observed version/time, and the employment owner’s actual vacancy, budget, physical workstation and role-specific qualifications. Historical source occupation is not qualification, and physical capacity is not a vacancy. Missing proofs remain unknown. Public API, signing, binding, deployment, and production schema are outside this candidate.

Observed isolated tests:
- Native SQLite: 2/2; 2,000,000 synthetic residents; seed 1.510 s; evaluation + transactional checkpoint 13.004 s; 3,936 batches, 32 partitions; no production traffic.
- Actual Workerd/Miniflare D1: 1/1; 65,536 synthetic residents; 128 batches, 32 partitions; evaluation + checkpoint 34.096 s (1,922.09 residents/s); mathematically extrapolated 6,919,518/hour, **not official remote throughput**.
- Zero actual verified vacancies and zero eligible-to-apply in Workerd fixture; zero appointments, wages, or production writes.
- Negative tests include wrong manifest, stale/replayed receipt, conflicting digest, wrong observed version, duplicate identity row, overlapping partition, unauthorized invocation. Natural version progress is accepted only with identical immutable scope and the actual observed time/receipt.

Official remote C38 latency, actual qualification/offer proof throughput, and formal production throughput remain unknown. The target of 2 million assessment rows/hour is not a hiring target and is not yet verified in production. No isolated evidence is represented as official website acceptance.

## Joint actual source + assessment benchmark

Dependent canonical reader candidate #850 (exact source and verified district ranges; private catalog inputs supplied at runtime from authorized local copy, **not included in Git**). The joint test is relocated to the common source directory for integration, without changes to logic. Its source fixture is an isolated D1, not production.
- Before checkpoint optimization: actual C38 private source in-process + actual Workerd D1 identity resolver + assessment/checkpoint: 30,000 identities in 19 districts/67 batches, 55.236s (1,955,255/hour extrapolated).
- After optimization: same sample, 21.507s (5,021,724/hour mathematically extrapolated; 1,394.9/s), 2.57× reduction in elapsed time; actual replay/cursor check, natural world tick, 67 immutable checkpoint receipts, 23,029 adult source-age verified, all such life states unknown, eligible=0, no formal appointment or pay.
- Single INSERT RETURNING with AFTER INSERT atomic checkpoint advancement. Before-insert trigger verifies every immutable scope key with NULL-safe comparison, actual origin district/city, monotonic time and version, exact next ordinal; receipt digest additionally binds actual opportunity count. Failure/replay reads existing receipt, no double writes. Native focused negative test passed after edits. Canonical injured/recovering states remain known non-active and never eligible.
- No official remote calls, no production records, no actual vacancy proof provided. Independent fixture uses explicitly empty verified-offer source. Real owner role/budget/worksite/qualification evidence and remote private batch activation still required. Extrapolation is **not production throughput**.
