# Fictional NPC dynamic-party election scoring

This module consumes a **private, independently authorized frozen choice package**. It does not register parties, open polls, alter previous results, derive eligibility, issue proofs, call an AI, write ballots or allocate seats. It supports future parliamentary party slates and independent nominations, plus presidential nominees including unaffiliated nominees. Integrate the verified party directory as of the authorized freeze; the three founding parties may be represented as already founded at world time 0. Use explicit verified party/evidence rows and mapped political effects. Do not pass an HTTP/client-produced verification flag; the caller must verify the canonical wire's exact signature and role under the signed runtime.

Five separate inputs are cultural reach, trusted public record, readiness, organizational capacity, and programme evidence. Each is a measured basis-point value with evidence digest and observation time, or explicitly missing; missing is not evidence of zero ability. Attach optional owner-approved questionnaire classification using `{kind,approvalDigest,evidenceDigest,observedWorldMs,expiresWorldMs}`. With no established program or credible readiness/organization, verified satire and entertainment classifications apply a small, time-decaying credibility prior (maximum 90 game days). It expires, is neutralized by actual evidence, and does not derive from names. Renaming without changing the approved evidence leaves results untouched.

For each verified fictional profile, the scoring path uses policy stances, individual salience, cross-pressure, role-specific candidate/party memory, and existing affinity. Exposure is a modest term and has limited formal influence without capacity: popularity does not fix vote share. Weighted contest-local seeded choice is distinct from turnout propensity. The selected valid choice is only a preference candidate; the attendance function, eligibility proof and signed cast window still decide if a ballot may actually be cast. The calling runtime must use exact publication-ready v1 packages only and keep old frozen policy readers untouched. No provider or model name determines an NPC's politics.

## Verification in an isolated runtime

`node development/v47/live-tally/npc-party-election-scoring.test.mjs`

Synthetic cohort of 6,000 fictional profiles with 4 choices, comparing only changes in evidence. Simulated preference draws (not live votes, poll turnout, guaranteed shares or production observations):

| Scenario | Serious new party | Independent | Viral entertainment | Viral satire |
|---|---:|---:|---:|---:|
| Little governing evidence from humorous/entertainment organizations | 3,225 | 2,037 | 458 | 280 |
| Same satirical party has verified programme, governing and organization track record | 1,714 | 1,176 | 254 | 2,856 |

The fixture also checks reproducibility, renaming neutrality, different seeds, individualized memory and policy effects, approved prior expiry, readiness override, freeze, unaffiliated candidates, and rejection of unverified packets. The model is a candidate module only, not enabled against production. Rollback is to retain the separate previous policy model for old contests and omit the optional new scorer on future contests. Never recalculate a signed historical election with this scorer.
