# R139: NPC native birth evidence boundary

**HOLD:** no authoritative NPC birth registration stream is present. Worker version
`f6a3cf84-fa07-47d4-9ea2-262317dae559` / deployment `cc250991-f117-4db0-bb67-1172a7e136c1`,
content digest `f35abb64860adbf3fb76734ce65de8728174b59441fdbdf8020db89676c6aec9`,
contains the private relay and confirmed lineage history but not an NPC birth
event/receipt/cursor contract. No player records were read.

- Source of truth must be the actual NPC registrar/population subsystem at the
  event that creates the immutable native CID and custody entry. Age origin,
  registered names, demographics, role signup, and already completed succession
  are not births. The current `world-events.mjs` payload registry rejects birth
  events; its participant reads cannot prove a global contiguous birth ledger.
- The registrar must supply world/epoch, monotonic global birth sequence, event
  and receipt IDs, native CID, actual occurrence timestamp, kind, city metadata
  and authoritative custody/availability. A terminal decision requires the
  actual event's captured cursor, not a simulation clock-derived count.
- Commit the native birth, its source receipt and closed watermark/version with
  the existing society compare-and-set boundary before exposing reads. The
  existing anchor is `development/society/worker.mjs:173-185` (receipt plus
  `writeState` in D1 batch) and `development/society/storage.mjs:1-35`.
  This needs an approved registrar producer and schema, not a new public event,
  not the actor-filtered `readParticipantEvents`, and not adding a simulated
  transfer to the production route. Keep current mortality/continuation gate.
- Native Node regression verifies current isolated `life.succeeded` projection,
  genuine participant sequence holes caused by filtering, and rejection of an
  apparent birth by the original internal relay. No new birth is synthesized
  for that test. The previously checked SQLite birth-storage prototype is
  separate and was not rerun.

`node --test tools/lineage/world63-original-npc-world-event-boundary.test.mjs`
