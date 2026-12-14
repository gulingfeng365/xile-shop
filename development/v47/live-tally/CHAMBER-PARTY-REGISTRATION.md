# Game party registration and separated chamber seats

- Existing initial parties remain seeded. Signed candidate lists include only registered parties that existed strictly before the contest's frozen world time. Ballot seal, nomination proofs, eligibility, count and signed elector roster controls are unchanged. A closed historical contest is never rewritten; older local contests retain their original signed roster conventions.
- An existing authenticated player may register a party at `/assembly` with an optional public manifesto. No approvals, fees, votes, affiliations, candidates, or contests are created automatically. The directory exposes name, stable ID and manifesto, not account IDs. The same exact request can be replayed without duplication.
- Legislative nomination drafting reads the live party directory from the private operations bridge; UI and SQL no longer contain a three-party maximum. Initial IDs keep their legacy sort order for draft request replay.
- The statutory semicircular diagram now uses distinct SVG groups and a visible gap: independent reserved seats at left and party-list seats at right. This is a seat-layout chart, not invented election results; the existing certified allocation data model keeps actual independent and party results distinct.

## Migration and release

Apply `chamber-party-registry.sql` transactionally to World D1 **after** `chamber-national-station.sql`, not the referendum database. Apply `assembly-owner-draft-party-registry.sql` transactionally to the database bound as `CHAMBER_DRAFTS` after its existing list schema. Deploy private operations Worker (including new registry module) before adopting the HTTP bridge/draft worker and updated Pages assets. Party-directory/registration RPCs require the World and verified game principal bindings, not an available signed election. No production binding or deployment has been made from this branch.

The alternate presidential entry is a notice only in the current baseline. A future signed presidential nomination backend can call `listRegisteredParties(db,{frozenWorldMs})` with its independently authorized freeze, storing a party affiliation or independent flag on its immutable nomination. No presidential contest, rules, ballot routes or majority outcome are fabricated here.

## Verification and rollback

`node development/v47/live-tally/chamber-party-registry.test.mjs` covers input sanitation, request replay, real HTTP bridge logic and four chart layouts. Isolated SQLite verified first three parties; dynamic registration; duplicate/replace/backdate rejection; same-time, prior and later nomination/ballot freeze; unchanged history; independent lane; dynamic draft guard. Verify in an isolated browser before deploy; do not create a production party/contest for testing. If reverting the UI, retain the append-only registry and use a previous Pages/Worker bundle; never delete party rows or restore the original three-only database guards if signed ballots already contain newly registered parties.
