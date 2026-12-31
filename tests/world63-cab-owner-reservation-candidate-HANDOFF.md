# #627 taxi operator owner reservation prerequisite (candidate, NOT production)

Base R850 integration df9f7d64ef055fa51ee71226381734b749f8b79e and #1439 read-only source boundary. #1435 remains the original isolated actual sedan whole-hull, side-door and fare test proof; its code/pilot remains separate. Preserve every existing formal title, private/household vehicle, enterprise accounting, public route and role owner.

## Source authority contract

All observations are obtained only from designated protected backend readers, not client payload or generated NPC/vehicle catalog. The candidate can open only an explicitly synthetic isolated owner scope on a distinct DB; a separate SQL world marker fences all writes. No actual formal activation mode exists.

At exact common epoch, world version, world clock and motion clock:
- passenger owner returns active authenticated UID/CID/generation and no current journey;
- business registration owner returns existing approved active taxi/ridehail-specific operator permit ID/reference/revision, city, mode and validity window (no new permit issued, never infer from transport firm, paint, or generic employment);
- original vehicle-title owner returns existing enterprise-owned real instance UUID, enterprise identity, active operational title revision, city, seat capacity and unambiguous title; reject household/private/rental/unregistered synthetic traffic and duplicate title; no second ownership register;
- workforce/attendance owner returns exact current qualified driver and actual active assignment to that operator and instance, shift window, CID/generation and reference; not mere roster;
- parking owner returns actual available legal bay with current map revision and reference, dynamic motion owner returns independently current same-space/same-vehicle actual presence and occupancy, matching map, actual unoccupied capacity and sample motion clock (not predicted ETA);
- current route owner returns the #1435 existing actual road/hull and both legal side-door geometry proof references, matching map version and city; no transport animation treated as a server receipt.

Every owner mutation MUST advance the common owner head before visibility. Until the real source owners can commit with a single formal CAS fence (not independently updated cross-DB snapshots), no formal opening. The synthetic test proof types are not an implementation of real licences. No new formal vehicle, licence, role, title, parking, motion or finance entry is created.

## Minimal additive candidate

One reference-only reservation table, three partial UNIQUE indexes on active vehicle, actor life and actor UID. The latter quarantines a stale active reservation across generation changes rather than making it disappear. No replicated ownership registry, driver roster, account balance, fare posting or enterprise licence source. Terminal rows remain for idempotency/history. SQL is under database/candidates, not production migration. All writes are guarded with existing normalized world head plus synthetic-only scope/epoch marker. Source stale/invalid/ref mismatch fails closed.

Lifecycle uses the original #627 waiting/boarding boundary: reserve only same verified physical ready vehicle; identical replays are idempotent, different actor/vehicle/mode/gen cannot reuse an ID; active claim is exclusive. Expired waiting is never automatically reclaimed on timer alone: current same title and same safe verified bay are required to release; changed owner/life or unavailable/moving vehicle stays quarantined for original owner reconciliation. No arrival autopromotion. Original #1435 physical approach/boarding/arrival evidence and isolated fare logic remain undisturbed; formal board explicitly refuses until actual charge and seat transition are atomic in original society_receipts/bank CAS. No independent post-debit transition, no new bank ledger, no pretend arrival. Future approved owner must atomically establish actual door/seat/receipt/destination semantics with original fare, including cancellation and recovery, using #1435 tests. The current candidate does not implement formal boarding or settlement.

## Current source review

The candidate now compares all booking references, including the movement and parking records, at the point of replay or release. The candidate world marker includes cabOwnerCandidateMotionMs and the JSON boolean cabOwnerCandidatePaused. The driver and passenger must have different account IDs. A changed assignment requires reconciliation. No migration, runtime import, production binding or operational entitlement is added.

The added cases cover cancellation during replay, a different motion clock, pause, reassigned resources, and the passenger account under another generation. These changes have static review only. The following results predate them and do not grant release approval.

## Historical regression

Actual Node v24.24.0 native SQLite using existing city2d-society.sql plus candidate additive DDL (15 VM modules). 9/9 callbacks passed. Claims: actual isolated source fixture, no account/receipt writes, exact repeat/concurrent identical idempotency; same car/two passengers, same passenger/two cars, same UID new life mutual exclusion; expired authorization, personal/household/rental title, duplicate title, forged licence, wrong driver, stale movement, wrong bay/map and missing route door closed; waiting expiry requires checked home bay and title; head changes before and during insert are denied; injected SQL abort rolls back candidate reservation; independent untouched formal sentinel. No Workerd/Wrangler/miniflare executable/package installed; no actual Worker run, no browser/official acceptance. No production read or deployment. Source revert only, no production table created. 

## Dependencies
The actual formal source owner gaps recorded in #1439 remain prerequisites. Existing formal enterprise, identity, title, parking/motion and finance owners must wire approved source readers; this candidate never fabricates them. Coordinate with #614 rail, household/private vehicle owners and #1435 map owner only through references; do not duplicate their ledgers or claim their tasks. No shared gateway edits.
