# Lake runtime cold recovery: production source audit, no changes to production
 
**Checked deployed source:** Cloudflare deployment `cc250991-f117-4db0-bb67-1172a7e136c1` serves R139 `f6a3cf84-fa07-47d4-9ea2-262317dae559` at 100%. The immutable `worker.mjs` SHA-256 is `f35abb64860adbf3fb76734ce65de8728174b59441fdbdf8020db89676c6aec9`.
 
| Exact R139 source | Can reuse | Cannot infer |
|---|---|---|
| Native session lookup `SELECT user_id FROM sessions WHERE token_hash=? AND expires_at>?` | Current identity, joined to the native actor record | A past login or request is not a current session or a motion-owner lease |
| `n2(db)` reads `society_world` and `society_entities` in one UNION; `T4` emits revisioned world/entity writes | Known role/state revision and DB transaction pattern | Global world revision can change for unrelated features; neither row establishes a continuous water footing |
| `o2(env)` authenticates the bound `WORLD_CLOCK` read; `R3` includes both times in dual mode | Clock protocol/revision and independent motion/world anchors | No stored motion frame, owner epoch, obstruction revision, or path artifact is present |
| `As` upserts `society_presence(actor,room,x,y,vehicle,seen,…)` from request parameters; `stride` invokes the stamina-only `V7` | Ordinary UI and effort remain unaffected | The coordinates/liveness are not authoritative position, geometry, persistent motion or fencing |
 
The only state binding in this package is D1 `XILE_DB`; `WORLD_CLOCK` is the only service binding. The exact worker contains no `frameRevision`, `blockerRevision`, or motion-entity table/route. These are **missing producer/owner prerequisites**, not a permission to derive motion from presence. No table or player record was queried or modified.
 
## Proposed private ports (not routes or a migration)
 
- `loadCommittedEntity(pin)` receives the trusted same-session current actor pin, authority and entity key, world/epoch/topology and version, and the requesting live owner ID. Read the single last authoritative row; include its row/owner generation revisions, the original committed sequence ID, map layer/tile, committed foot, each original clock, and the old-owner fencing state. No raw token, client coordinate, path or elapsed-time input.
- `claimCommittedEntity(pin, rowRevision)` is a **single conditional DB operation** (or a proven atomic supported batch) tied to current native identity/world revision, matching durable entity/last committed frame, old-owner fencing and a single next owner generation. On any concurrent head/row/owner/session change, return no claim. Do not assume an explicit transaction API or automatically override old owner solely because a new process sees an elapsed time.
- `commitEntityFrame(pin, ownerFence, next)` advances the same fenced owner's entity row, endpoint/step, motion-world anchors and obstruction frame atomically from the previously committed revision. Invalidate old process writes or reads after claim. Keep revival observations and game effects outside this port.
 
After claim, re-validate mapped foot and authoritative present local obstruction coverage. A cold restart issues no historical frame; the next actual server step opens a fresh interval. Keep feature off when no native writer or fenced world authority exists. `a6710a9` covers the isolated adapter only; `920a790` covers the two-process test case. SQL-only on-disk smoke passed in two Node subprocesses, but the complete-map standalone smoke could not run in the current readonly environment: no normal repo checkout was found, and the approved terminal rejected the full asset transfer. Do not promote it to website or full-map cross-process acceptance.
