# #994 formal single-renter source gate (read-only; owner bundle unavailable)

This is the source inspection/closure boundary for the existing #1255 family reducer and #1258 single-renter typed-lease verifier. It is **not** another household simulator, legal tenure ledger, lease writer, population registry, real move-in or release. No new binding, production route, DB migration, permissions, write or deployment. The existing #1258 consumer only accepts an isolated synthetic epoch; this module **never** relabels a formal epoch to satisfy that consumer.

## Actual existing owner facts and absence

At the authorized read of the active `XILE_DB`, a **single** aggregate SELECT against world version **6543** (canonical format 2) returned:

| Source | Count |
|---|---:|
| Current-epoch initial household receipts | 2 |
| Of those, original multi-person households | 0 |
| Registered public residential family assignments | 2 |
| Of those, multi-person assignments | 0 |
| Committed household events / matching consumed authority proof | 2 / 2 |
| Committed residence events / matching consumed authority proof | 2 / 2 |
| Typed economic principals | 1 |
| Active typed lease records | 0 |
| Typed rent authorizations / matching committed original journal | 0 / 0 |

Read 83 rows, wrote 0; output contains only world version/counts. No individual CID, UID, house address, receipt ID, asset, or amount returned. These are **current formal owner records only**, not the model population or a national housing estimate. This is a sampled world version, not a permanent tally. No live scoped person lookup executed.

- `world63-pop-formal-durable-candidate.sql` and `world63-pop-formal-durable.mjs`: verified member receipts are per-member `household` or `residence` events with precise payload/state hash, revision, current epoch, authority proof and consumed request. Neither event type is a legal collective departure, personal consent or verified retained-household grant.
- `world63-c38-initial-household-candidate.sql`: an immutable initial household receipt, containing the original roster, is not the current survivor roster.
- `world63-residential-unit-registration-candidate.sql`: original public allocation is immutable, with the actual original members and occupancy evidence. A person moving out does not itself reissue evidence to the remaining household. The current address guard prevents unauthorized competing occupation; it does not supply a lawful release/retained-occupancy receipt. Never edit or remove either immutable original record to make a split succeed.
- `world63-formal-npc-economy-principal.mjs`: typed lease original authority row persists immutable proof digest, exact member revision and state hash, actor/firm prior/post JSON and native journal request. `world63-formal-npc-tenancy-atomic-owner.mjs` and `world63-typed-npc-tenancy-proof.mjs` validate the original proposed proof, actual receipt and existing legal/financial guards, but the current persisted schema does not provide the full historical pre-lease vacant-rights/landlord-consent/typed precommit proof package for later verification. A committed typed rent receipt itself never grants a move. Do not reconstruct a missing proof by using current quote, generated income, a fabricated expiry or current owner-looking booleans.
- `world63-initialized-household-housing-link.mjs` keeps the original current complete occupancy, verified size and granted legal rights distinct from modeled match candidates/physical homes. A matching lease and current formal address still are not a separate actual occupancy/arrival receipt.

## Internal integration boundary

`readFormalSingleRenterReadiness(db, formalSingleRenterSourceAuthority)` executes the bounded same-epoch/same-world aggregate above and returns **counts only**, read-only, blocked with precise missing sources. It requires the internal permit; not attached to an unauthenticated UI.

`createFormalSingleRenterSourceGate({db, readVerifiedScopedLookup}, formalSingleRenterSourceAuthority)` offers `inspectionAvailable` only when a trusted owner-scoped lookup resolver exists. `inspect(eventRef)` accepts an immutable event reference, not a browser-submitted CID. The injected trusted resolver must independently authenticate legal authority and authorize the exact selected life/event/source closure; its flag isn't a signature. No such formal complete resolver/route is installed. Unknown/stale/absent scope or permit returns blocked without selecting another private subject. Scope fields are validated (epoch, same actual world version/time/tick, exact generated canonical CID/generation/ordinal, source/target addresses and IDs, exact immutable owner event refs + typed receipt digest, predecessor/current state hash). Only a parameterized read is permitted. Output contains booleans/counts, not the selected IDs. Never expose targeted inspection to ordinary actors or generic OOB request inputs.

The selected evidence check confirms structural consistency in canonical rows: original multi-person roster and original public assignment/bed capacity; **remaining roster's current old address references** (not newly granted rights); exact predecessor and sequential household/residence event & consumed domain proofs, payload scopes, canonical member revision/current JSON/hash and source; original typed rent authorization/ledger request/proof digest and member hash/revision, version order, actor/firm conservation and current same unexpired lease (actual `until` integer from stored lease, not caller-submitted expiry); current singleton formal household/lease address and no recognized competing native/typed/POP/public floor reference. Structural consistency is not cryptographic reauthentication of all historic source bytes or actual physical arrival. It cannot generate consent, an ownership/tenure release, new canonical member linkage, or a completed prelease proof. It is not a legal proof of a current vacant or occupied home.

**Even all seven true source facts are blocked**, because current authoritative owner input is incomplete. `available:false` refers to the complete source reader; `readCommittedRenterSeparation()` (the exact #1258 dependency name) returns null and never constructs synthetic proof or persists a formal event. Future legal owner must first provide authentic immutable adult consent and source departure, retained household revised occupancy, original complete typed pre-commit inputs + actual committed receipt verification, separate current renter occupancy receipt and cross-domain legal same-world/CID closure. Continue reusing existing original typed verifiers, not a parallel lease/household model. Formal host activation needs its own authorization and safe canonical write contract. Only once these owners provide actual evidence may the closed dependency be implemented to return an authorized bundle.

## Acceptance evidence

Actual Native Node24 `node:test` and real SQLite, current source **4/4 passed**, read-only data adapter. Hypothetical synthetic fixture with the exact existing table/column source shapes and illustrative multi-person historical assignment -> individual event/receipt chain -> same unexpired typed lease/recorded destination. It shows all seven structural facts can be true and still must block without original real owner consent and legal retention/move-in. Sixteen negative fixture mutations cover missing original roster/assignment/remaining person, absent consumed predecessor/household proof, mismatched event scope/generation/hash/current JSON, absent original journal/wrong digest/wrong member revision, missing or expired actual lease, and competing floor address references; all fail the relevant facts and yield no local writes. Unverified resolver or no permit makes zero scoped reads, and stale head fails closed. The fixture is not a real DB migration or production data and does not claim authentic signatures or an actual formal tenancy. No targeted lookup in real production.

Run `node --test development/society/world63-formal-single-renter-source-read.test.mjs`. Keep #994 outstanding; no production integration/publish. Source-only rollback is removal/revert of this independent module/test/doc.
