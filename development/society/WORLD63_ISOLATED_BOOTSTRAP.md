# Offline fresh isolated-world provisioning

Use dedicated new simulation D1 and distinct new registry D1, never
the public database and never a copy/export of it. The operator must
independently approve this exact new role and scope. No password, token,
real account credential, session or one-time login grant is established
by this initializer. Its username is an explicit isolated-only identifier
with an inert non-password sentinel. No ordinary login route may point to
this database. Use #365 after separately approved operational setup.

Example fixture-shaped configuration (replace the three isolated-only
IDs, timestamp and seed clock with reviewed values; no secrets):

```json
{"domain":"qa-isolated-approved-domain","uid":"qa-isolated-approved-user","cid":"qa-isolated-approved-life","worldMs":1802480205842,"revision":1,"createdAt":"2026-12-23T00:00:00Z"}
```

The seed world time/revision must be independently sampled from the actual
shared authoritative clock, not guessed or set on it. The local paused
clock used by the initializer is a fixture for the existing canonical
empty-world bootstrap only. Do not pause, reset or write the shared clock.
Verify its current world time >= initialized seed time before enabling.
Use the actual new isolated account creation wall time at provisioning.

From the pinned repo tree:

```sh
CITY_NATIONAL=1 node tools/build-world63-isolated-bootstrap.mjs config.json NEW_LOCAL_DIRECTORY
CITY_NATIONAL=1 node --test tools/build-world63-isolated-bootstrap.test.mjs
```

The tool reads only the existing repo DDL and original procedural model.
It builds fresh SQLite databases, invokes the actual empty-world and
birth registrar at R348 pinned ward 5, sets the initial approved CID and
ordinary nonfatal character vitals (100/30), no wallet funds or admin,
and derives the complete isolated 7-line owner roster from the real
survey. It exports simulation.sql, registry.sql and manifest.json,
then validates re-import into two independent fresh SQLite databases.
The expected birth foot (7948180,8328836) exists as an original
world63_birth_motion_origin, but no server motion cursor yet. The existing
approved isolated client must perform the real place action. Roster is
five owner-managed vehicles/180 seats/one ordinary role, not public
traffic coverage. The manifest gives precise digests for the generated
imports; a birth registration UUID is produced by the existing registrar,
so separately generated bundles need not have the same digest.

Before applying either SQL bundle, separately run a READ-ONLY destination
inventory and confirm no application table exists. The SQL also starts
with a fail-fast empty-destination query, before modifying any table.
Exported seed rows are inserted before triggers (avoids replaying past
transaction side effects); triggers and indexes restored after data.
No database connection or SQL application to D1 is made by this tool.
If an import fails halfway, keep rollout closed; do not repurpose or
repair formal D1. Remove/recreate ONLY the separately approved empty QA
database via the authorized operational process. Any actual D1 import
and migration compatibility still needs Cloudflare evidence; SQLite
success alone is not a claim of production success.
