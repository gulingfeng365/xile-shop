# NPC birth registrar: default-off integration acceptance

Pinned review: R139 archive `afc5a7d085476981b0533808cbe2d21cdc81a632`; source-only read boundary `7ff1b5db92e05c52d6e3aa5671b2fa35f2d86b49`.

## Existing sources that must not be promoted

| Source anchor at the pinned revision | What it can prove | What it does not prove |
|---|---|---|
| `database/migrations/city2d-society.sql:2–17`, `development/society/worker.mjs:169–182` | Existing world state, sequential transaction guard and action receipt; the approved place to share an actual transaction if a registrar is ever wired. | A committed game birth, original population sequence, or a closed birth interval. A generic action version does not enumerate births. |
| `development/v40/kernel/proof.sql:1,15–25` | Offline append-only proof for day close and move/collect/deliver. | Schema admits no birth event. |
| `development/v44/npc-server/schema.sql:1–17` | NPC conversation turn keyed by caller/NPC/request. | Turn is not global birth sequence or a registry receipt. |
| `development/v44/core/clock-worker.js:27–41,52–59` | Monotonic day/time floor and shared clock read. | Time running does not prove a birth or a closed birth ledger. |
| `development/society/fresh-national-world.mjs:44–63`; `site/city2d-routine.js:173–191`; `tools/world/ledger.py:51–75` | A world initialization marker, deterministic routine scene identities, and aggregated population counts. | No per-birth original receipt, roster CID and custody proof of a newly enrolled life. |
| `development/freedom/shark/world-events.mjs:202–207` | Prior isolated legacy `life.succeeded` audit. | Not a terminal life proof, not an NPC birth, and not source authorization. |

No scoped production birth-event writer/reader was found on these current connected paths. A tool fixture, a synthesized roster, a receipt ID with no recorded original event, or a calendar projection does not qualify.

## Proposed private interface (not installed)

- A trusted server-injected registrar client, not a URL/environment scope inferred from a caller, reads `readCurrentClosure(worldId)` and `readClosedBirthWindow({worldId, epochId, after, through, commitReceipt})`. Absence is distinguishable from a valid empty window. The caller may not select a different person or old epoch. Verify independently committed current watermark in a persistence domain not rewound with the population snapshot.
- Source transaction must bind a real accepted occurrence to a native NPC role CID, world/epoch, canonical globally ordered `sourceSequence`, occurrence time, explicit custody, and immutable original event/receipt key. Advance closed cursor and commit/version evidence in that same registrar transaction. Replay returns the identical receipt and sequence. Validate every ordered row and its original receipt; do not skip an unproven earlier entry. A verified old NPC terminal event with its captured birth cursor is a distinct, required input.
- Use two _independent_ owner-controlled switches: the existing `WORLD63_CONTINUATION_READ_SCOPE` and an explicitly composed provider. Neither is currently composed in the `world63-owner-entry.mjs:35` factory. No course/swim switch opens the NPC reader, and the `world63-life-policy.mjs` mortality setting remains `disabled`. Even with a valid private source, the current public projection can only present development-paused/read-only; no candidate IDs, receipts, account data, session values, writes, or new route.
- Rollback: remove the provider binding and leave/unset the continuation gate. Keep readability of unrelated R139 GET and data unchanged. Leave committed registrar rows/watermark intact, remove no account or game data, and do not use a flag flip to make an old snapshot current. Provider outage, absent epoch or uncovered cursor must omit the optional projection and leave the candidate service waiting. Do not fall back to the population lab, the clock, old event logs, nor a second newborn.

## First executable next step (still required)

Prepare a test-only adapter at the **real registrar's acknowledged transaction interface**, using one approved non-production occurrence and staging D1/SQLite or the same release adapter. Observe a real correctly scoped original commit through the production-shaped private reader before comparing the new optional field; run controls for no binding, epoch/watermark mismatch, and a repeated source receipt via the same workflow. Against the exact package, both switches off must preserve R139 read output; one gate alone must not call the registrar. Detach the binding to confirm affected projection disappears without database, policy, or unrelated route changes. Until an actual producer/receipt-interface owner is identified and verified, this test is blocked, and the switches stay off. Nothing in this checkpoint executes continuation or changes live infrastructure.
