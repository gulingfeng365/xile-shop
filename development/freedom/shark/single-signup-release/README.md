# One account signup (released)

Live Worker version `8d7fdcc8-2f16-42cd-8403-eb465c1d5fd9`, deployment `943c83b0-80e7-4a85-8283-59bcd3483d69`, old version `e099cc18-7243-4035-b40d-4ea87d765431` for rollback. The served candidate fingerprint was confirmed `a8002570c530fc8c90ccd96ee8fa26952e14e446106d258740736960e216871d`. The account worker retains the same four bindings, original origin and registration validation, signup hashing, civic allocation and wallet policy. The new same-batch row is one rev-0 blank canonical `people` entity linked to the new UID. No map click or second account, time advance, old-account lookup/backfill/deletion, bank credit, ticket action, or gameplay write. Initial map world head must preserve already registered blank profiles as described in its own tested bootstrap candidate.

`node development/freedom/shark/single-signup-release/test.mjs` runs exact before-and-after Worker code in synthetic SQLite with isolated civic authority stubs. Tests actual signup, per-UID profile, 409 duplicates/concurrency, unchanged credential guards/session or welcome benefit, and entire account/civic/wallet/profile batch rollback if profile insert fails. No public synthetic signup. This archive has no secret values. Full 63-city route is not implied by this deployment.

## Development checkpoint: native role identity for new formal V2 signups

The archive's released worker hash above refers to the old, blank-profile version.
This development change is not deployed. Rebase the narrow registration hunk
onto the independently verified current production **account** Worker before
any release; this is not built into the Open World page Worker.

During a correctly initialized formal V2 epoch the registration batch inserts
generation 1 and a freshly minted role UUID distinct from the account ID and
civic identity number. The request cannot select either role field. This is a
new native role only: no existing users, versions, receipts, credits, roles,
or shop access are migrated. Before the formal V2 receipt and head agree, the
same canonical pre-world signup profile remains compatible with bootstrap and
the historical V1→V2 reset; this fallback does not confer a resumable role ID.

Run `node development/freedom/shark/single-signup-release/test.mjs` with Node 24. It verifies the SQLite
registration batch, retry/concurrency, rollback after profile insert, distinct
identity, and preserved legacy signup before V2. These are not website tests.
