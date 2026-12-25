# Private near-shore QA start (not birth or recorded travel)

Only the two explicitly approved, *dedicated* isolated databases are involved.
Archive both and verify restoration before rebuilding either. Retain the
previous Worker revision/configuration and its named DO and storage. No schema
or state change belongs in the official player database. Do not deploy or log
login grants or keys into source control. This design has no HTTP provisioning
route. Never generate a position for an existing player.

1. Use the approved true world-time seed + revision, not arbitrary future time:
   `CITY_NATIONAL=1 node tools/build-world63-isolated-bootstrap.mjs CONFIG.json NEW_DIRECTORY`.
   Pin domain `qa-isolated-lake-20261225-scene`, uid
   `qa-isolated-lake-20261225-user`, cid `qa-isolated-lake-20261225-life`.
   Keep original home registration. Verify backup scope and fresh imports; load
   simulation.sql and registry.sql only into the approved matching DBs. Apply
   prior pilot feature migrations as before, including the independent clock,
   and **last** apply development/society/world63-isolated-shore-scene.sql
   to the simulation DB **only**. No login grants, sessions, assets or foot at
   this stage. Never seed coordinates through an administrator save.
2. Build via `ESBUILD_BIN=/path/to/pinned/esbuild sh tools/build-world63-isolated-owner.sh independent-clock /tmp/isolated-shore-owner.mjs`.
   Deploy only the private independent owner (no public routes). Preserve its
   namespace and select the *new* named object via
   `WORLD63_ISOLATED_SHORE_SCENE=lake-20261225-v1`; preserve exact matching
   domain, original private binding gates, both isolated D1s, existing scope
   signing key, read-only reference clock binding. No production data binding.
3. Check that the reference clock revision is current and ready. Set
   `WORLD63_ISOLATED_CLOCK_BOOTSTRAP=owner-approved-once-v1`,
   `WORLD63_ISOLATED_SHORE_ONCE=owner-approved-shore-v1` and
   `WORLD63_ISOLATED_SHORE_START_UTC` to a fresh, *fully specified UTC minute*
   such as YYYY-MM-DDTHH:MM:00.000Z. For the scheduled event use exactly
   `MM HH DD M *`, integer fields without leading zeroes, with no other cron.
   Publish schedule at least 15 minutes in advance for trigger propagation. Delivery
   must carry an event timestamp in the exact configured UTC minute and a matching
   canonical cron (numeric leading zeroes/whitespace normalized); delivery must
   be no earlier than the event and no later than 5 min after configured :00 UTC.
   Missing prerequisites fail closed. An armed but rejected scheduled event
   surfaces a fixed non-sensitive error code in Worker invocation metrics/logs,
   rather than a misleading successful no-op. Never relax the 100 ms writer guard.
   Cron dispatches through a signed internal native RPC method to the fixed
   new lake DO, not directly to D1 from the cron runner. Both scheduled and
   fetch dispatch use `locationHint: "apac"` for this new named instance
   only. Cloudflare's [location hint](https://developers.cloudflare.com/durable-objects/reference/data-location/#provide-a-location-hint)
   is best effort and first-creation-only; this change cannot move an already
   instantiated DO. The old transit object is not relocated. A compatibility
   date of 2024-04-03 or later is needed for native DO RPC; do not change
   unrelated production Worker metadata. Verify current private owner settings.
   If the 100 ms fence cannot pass, capture the actual error, do not weaken it.
4. Verify exactly one immutable isolated_qa_shore_start row with
   provenance QA_SHORE_START_NOT_BIRTH_NOT_TRAVEL, a 0–100 ms D1 interval,
   and matching initial seq 0 cursor, dry (7844340,8347984). The separately
   registered home remains (7948180,8328836). Remove cron and both
   SHORE_ONCE/SHORE_START_UTC plus CLOCK_BOOTSTRAP; retain SHORE_SCENE and the
   scoped new domain. Verify missing/wrong scopes cannot operate, then issue
   the existing **isolated** login grant and sign in. The signed gateway lake
   response must label this a scenario start. Navigate north into shallow/deep
   water using actual inputs, request help, verify rescue, nonfatal health and
   retained foot on reload before reporting online acceptance.
5. Rollback: disable/remove the cron and new grant/isolated gateway path, revert
   the private owner and config to recorded versions. Restore verified, paired
   isolated DB backups in the approved manner and restore the original domain
   before resuming the old gateway. Never overwrite/clear the old DO, or delete
   its storage. No public-player write or clock rollback is involved. Merely
   reverting Worker code after an isolated DB rebuild is not a data rollback.
