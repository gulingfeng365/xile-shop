# Formal occupation assessment candidate (source only)

This independently tested server-only module does not create or assign jobs, authorize pay, activate population, or deploy a Worker. It returns aggregate assessment categories and stores isolated monotonic checkpoint receipts. Candidate SQL is not a production migration.

Production integration requires the canonical national private identity batch provider, verified current immutable epoch/range scope and actual observed version/time, and the employment owner’s actual vacancy, budget, physical workstation and role-specific qualifications. Historical source occupation is not qualification, and physical capacity is not a vacancy. Missing proofs remain unknown. Public API, signing, binding, deployment, and production schema are outside this candidate.

Observed isolated tests:
- Native SQLite: 2/2; 2,000,000 synthetic residents; seed 1.510 s; evaluation + transactional checkpoint 13.004 s; 3,936 batches, 32 partitions; no production traffic.
- Actual Workerd/Miniflare D1: 1/1; 65,536 synthetic residents; 128 batches, 32 partitions; evaluation + checkpoint 34.096 s (1,922.09 residents/s); mathematically extrapolated 6,919,518/hour, **not official remote throughput**.
- Zero actual verified vacancies and zero eligible-to-apply in Workerd fixture; zero appointments, wages, or production writes.
- Negative tests include wrong manifest, stale/replayed receipt, conflicting digest, wrong observed version, duplicate identity row, overlapping partition, unauthorized invocation. Natural version progress is accepted only with identical immutable scope and the actual observed time/receipt.

Official remote C38 latency, actual qualification/offer proof throughput, and formal production throughput remain unknown. The target of 2 million assessment rows/hour is not a hiring target and is not yet verified in production. No isolated evidence is represented as official website acceptance.
