# Original national life day2 local mobility continuity

Verified exact original production model day2, separately from current formal vehicle rights. Reused the already verified day1 replay (no duplicate original day1 simulation). The original core continued locally for 297 steps: 196,322ms, 296/296 checkpoint SHA-256 individually match the immutable actual production day2 closure, 134,243,506 source checkpoint bytes, 296/296 original inputs match original catalogue. Day2 report hash and closure hash exactly match actual production owner readback.

The model projection and all-person child-roster comparison took 269,503ms including verification. Original first-month stock is determined by stable opening income groups, source household size/ordinal, dwelling and settlement, plus the fixed source seed; no daily random resampling. All 25,000,000 original people retained the original child bit, therefore the pre-month car ownership assumptions remain continuous. In addition, the whole national stock, all six income groups, all housing and settlement category stock counts and original assumed capital are equal between days. No formal car titles, purchases, sales, leases, licences or payments are generated.

| metric | day1 | day2 | difference |
|---|---:|---:|---:|
| Scenario car stock | 7,475,851 | 7,475,851 | 0 |
| Can afford scenario daily operation | 6,182,126 | 6,779,215 | +597,089 |
| Cannot afford scenario upkeep | 1,293,725 | 696,636 | -597,089 |
| Scenario car commute legs | 607,396 | 584,156 | -23,240 |
| Original all commute legs | 20,212,392 | 21,335,266 | +1,122,874 |
| Original cumulative period income | 237,267,782 | 446,347,870 | +209,080,088 |
| Scenario day transport budget allocation | 6,789,522 | 7,363,371 | +573,849 |
| Original household closing cash | 2,531,442,326 | 2,478,804,455 | -52,637,871 |

The modeled operating allocation is calculated separately, and its conserved sum with protected and hypothetical unallocated cash equals original closing cash for each day. It is not an additional deduction from the existing original or formal ledger. All monetary amounts are original legacy-model-unit, not real 联邦币. More households can afford upkeep on day2, while fewer scenario car commute legs arise from changed actual-day work and transport assumptions. This does not establish a causal real vehicle ownership or traffic outcome. No actual road movement or formal title is inferred. First month not complete; do not daily regenerate/assign/sell cars; any future monthly stock changes require an explicit model stock transition and rights path, not a fresh daily lottery.

Root `a3bdaddd5a666f73c5cdba4efb56d01e1c54ac7963c0fdddf28e76d4882221e5`. Day2 original seal `3d0c472f6c42fd2a69e8eb0d84c16bb26fc8b8ae0d651cf00264f69805aa2820`, actual report `9912ee6c982c1a6e065117d303d3d5dcf1018df94de57d31d8103cfa2d3bda2f`, independently replayed overlay `405f818935c41a1e26d5506f229e0ab101697d3ab15a0884114f07761377459c` matches earlier #1538 original-simulation day2 proof. Stable original roster manifest `2849429b24e6612af00483144401822b72689cf5d3537e8f41af93d2c36e132b`. Correct report pin is actual production day2 report, not the differently timed prior isolated report. The unsigned aggregate is not production authorization or HMAC cache.

This adds evidence and executable local replay/comparison tools only. Do not disclose raw checkpoint bodies or use a production queue/worker to regenerate this already-verified result. Existing R878 owner history remains historical day1 only; no formal page or deployment changes in this branch.

Reproduction: in exact original #1565 branch/source checkout, with original authorized day1 replay fixture and immutable day2 production report/closure fixture from the owner, run `world63-national-life-mobility-replay-original-day2.mjs BASE OUT ACTUAL_DAY2_FIXTURE`; it creates a separate local archive, leaves existing day1 bytes intact, and checks all hashes. Then run `world63-national-life-mobility-local-day2.mjs BASE/inputs OUT/objects OUT/index.json OUTPUT_JSON BASE/day1 DAY1_PROOF_JSON`. Output is a compact 46,452-byte anonymous aggregate proof. No account, wallet or production worker secrets are needed.
