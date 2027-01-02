# Formal current map: Stage A empty metadata approval scope

This is a source-only approval packet, not a migration or a real map authority. Actual immutable R1278 metadata confirms the existing single original XILE_DB binding; only selected structural SQLite metadata/PRAGMAs were read. No player/session/receipt/world rows were read. The original required 11 schema records are pinned in the evidence. No candidate table or trigger existed at the read. Neither a new DB nor a new binding is needed for this narrow schema proposal.

## Exact scope (separate approval required)
Reuse the reviewed exact #2434 V5 SQL at ref `ef2bb912fcb14c05a2330ddb22901572ee55c852` and accepted dormant #2795 V2 source at `5ac126711856f24887dba812d909be0ccb276215`. The latter's four inert strings, not its source factory, are the only additional statements. The eight statements together, in the documented order, are byte-pinned by `edd7f8b4b588dddc2b2ee672ac0d49110e9f0a0aab0eae3d3f656962f30f64d5`.

Only two empty tables and six own-table guard triggers:
- `world63_official_release_gate_v1`
- `world63_original_station_map_grant_events_v1`
- `world63_official_release_gate_insert_once_v1`
- `world63_official_release_gate_no_delete_v1`
- `world63_official_release_gate_transition_v1`
- `world63_original_station_map_grant_events_v1_chain`
- `world63_original_station_map_grant_events_v1_immutable_delete`
- `world63_original_station_map_grant_events_v1_immutable_update`
SQLite also creates one internal autoindex `sqlite_autoindex_world63_original_station_map_grant_events_v1_1` by the existing event-hash UNIQUE constraint; there is no ninth authored statement. The append-only table's composite primary key is intrinsic to WITHOUT ROWID. No existing tables/indexes/triggers/permissions/data/clock/map changes. No seed rows, no fake idle lock, no root enrolment/grant, no signed receipt, no new endpoint, no broker or signer installed, no production deployment.

## Required exact approval and later checks
- Authorize **only** the above eight statements on the one verified original formal database, not additional schemas or migration/seed. Reconfirm actual latest official binding, old structural digest, zero exact candidate collisions, exclusive migration window, restorable database checkpoint and intact original player/account/financial data before any execution.
- If anything has changed or a name already exists, stop; do not silently reuse or overwrite it. Apply via the existing authorized migration mechanism under one atomic boundary. Read back all eight authored objects, one intrinsic index, both tables empty, no unrelated schema difference. Record exact migration/backup/readback evidence; no claim of authority or operation enabled.
- Before any later initialization, independently approve a true exclusive release broker, a secure externally authorized original signing root and scoped grant, activation of the native same-transaction provider, actual formal map format/rights/publisher acceptance, real deployment and separately authorized one-row gate initialization. These are not part of Stage A.
- Rollback only after a separately authorized confirmation that both new tables are still empty and no owner has ever initialized/mounted them: remove only the six own-table guards and two unused metadata tables; confirm the original structural digest and all unrelated schema remain unchanged (the intrinsic autoindex disappears with its own table). Preserve the checkpoint. Never clear an initialized gate, pending external operation, registered root/grant, or formal receipt to force rollback. If not empty, stop and obtain specific recovery approval.

## Actual static evidence
The fixture is only a SQLite in-memory structural compilation on an empty schema constructed from actual required table/index definitions. SQLite 3.55.0; old 11 records unchanged, 8 authored objects + 1 intrinsic index, both new tables empty, FK check empty, unused-empty rollback and transaction rollback restore the exact original structure, duplicate schema application rejects while the existing structure remains unchanged. This is not official D1 execution or a game simulation. For replay, supply the exact two source files above:
`python tools/fixtures/original-map-stage-a-empty-metadata.static.py development/evidence/r1278-original-map-stage-a-empty-metadata-preflight.json EXACT_GATE.sql EXACT_GRANT.mjs`.

The exact old #2434 review source remains prospective and cannot create real exclusivity merely by DDL. Current source evidence is not permission. No SQL was issued to mutate formal D1, no actual DDL, seed, provider, key or deployment.
