# Handoff: authoritative lake action publishing, with safe withdrawal

Status: isolated implementation only. Main site still has a visual presence upsert and stamina stride; neither can provide a footstep. Keep the live feature OFF until there is an actual authenticated movement owner, atomic storage and an independently accepted rollout. No owner selection, HTTP route, D1 migration or live account is provided by this work.

## One connection to implement

Use the simulation's private **live action commit callback**. At input admission take only the legal game intent from the native authenticated actor (no requested XY, clocks, frame index, blocker data, or claim of arrived/returned). The private issuer tags the exact accepted intent with `actionId, actionSequence` under the active actor/session and current owner fence. A browser/tab ending, resuming, refreshing or merely painting is not an action; the server must not enqueue a synthetic step or fill a gap from those events.

Use the existing scoped scene reader (15fb/0d5) for exact on-foot x/y, common server scene/control/blocker revisions, complete local bounds, and independent `worldMs / motionMs`. If native coverage is missing or contains a surface vehicle with no trusted hull, HOLD. The stable game map sweeps the actual private cursor. Hand off at most one exact action/frame: `authorityId, entityId, uid, cid, generation, epoch, topologyVersion, sessionBinding, version, ownerFence, controlRevision, frameRevision, blockerRevision, clock` plus established `actionId, actionSequence, commitId`, old/new endpoint and the original approved swept span.

The durable write must be **one native conditional DB operation** or proven supported atomic batch: recheck live native identity, control/coverage version, old owner fence and expected previous entity revision; write the endpoint, action provenance and frame receipt in the same transaction, or write nothing. Browser disconnect is not evidence; no stale row, blank action id, out-of-order sequence or half-written receipt may become visible. Active d0's endpoint shape is deliberately not sufficient: it has no atomic action/frame receipt. A missed or ambiguous write leaves the observer inert; reconcile only through the exact committed receipt, never send the same action blindly.

The private reader should expose an immutable scoped row for that exact committed action+frame together, satisfying `readAtomicActionFrame(owner,pin)`; the attached read-only probe rechecks current ownership after this read. The returned `ready:true` is only current visibility, not movement permission, danger, restore/death/health authority, or a substitute for official gameplay acceptance.

## Disable, revoke, and recover

1. Disable consumption and the dispatch hook; default off calls neither native authority nor atomic receipt read. Revoke/fence the producer in the trusted owner store before allowing another owner to advance. Close admission and increment the monotonic fence in the same scope; the old owner cannot commit using the previous fence.
2. Keep previously committed state unchanged for audit. Drop pending in-memory producer/preview observations; do not turn “not known” into “on shore,” “has swum,” “rescued,” or an extra movement. Revocation does not use a fake disconnection step.
3. A new process must reauthorize on the actual same entity/version with explicit old-owner fencing and a fresh covered current foot; the 933 one-time resync is only for its acknowledged temporary scene loss. No replay across an interval. If data is missing or native actor scope is no longer known, remain pending. Keep the old visible-only behavior until native producer and repair path are accepted.
 
The accompanying targeted regression uses a fake D1 reader atop in-memory SQLite: unmounted/unknown caller invokes zero data reads; revoked/changed fence cannot publish; legacy endpoint-only receipt cannot pass; the matching atomically read fixture passes without consequence. It does not exercise a real D1 migration or user/website flow.
