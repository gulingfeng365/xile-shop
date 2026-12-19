# Lake transport: read-only service boundary (4f39 / c310bb3 backup)

No production writes, engine, damage policy, UI or route is introduced by this work.
It deliberately does not repeat the existing true-map shore, evidence geometry, or death/health tests.

**Live code anchor:** R139 `f6a3cf84-fa07-47d4-9ea2-262317dae559`, immutable Worker
SHA-256 `f35abb64860adbf3fb76734ce65de8728174b59441fdbdf8020db89676c6aec9`.
The Worker’s `R3()` can project `{worldMs,motionMs,paused,protocol,revision,rate}`
as one dual-phase sample. Its only identified position path is current visual presence
(overwrites a room/x/y row). There are no committed water sequences, frame/blocker revisions,
or old isolated scene registry in the deployed source.

**4f39 / c310bb3, first blocked call:** `worker.mjs readClock` only permits legacy
0/50, so `readAuthority` rejects genuine 1.5× before invoking the motion producer.
Even if the dual-phase packet is set to 50×, that parser drops protocol/motionMs
and `world63-scene-authority.mjs` reconstructs a legacy clock. World DB processed time
can legitimately lag world time; mismatch is not evidence of elapsed underwater time.
The current read-only consumer safely fails rather than promoting browser coordinates.

**Minimum future internal wire:** use a private, authenticated server-owned read of a committed
surface-foot sequence by an opaque engine-generated event ID. One published reading must bind,
in the same state: UID/CID/generation/session, initialization epoch, map topology/world version,
clock revision, both motion/world timestamps, and the committed frame and blocker revisions.
The engine's actual swept segments and both committed ends belong to that exact immutable sequence.
A single current XY from the private foot cursor or the scoped 15fb local scene is insufficient.
Have the authoritative event producer retain the sequence, not two consumer snapshots joined in
memory. Reject absent fields, pause, revision/epoch/life mismatch, missing coverage, stale topology,
and uncommitted/newer states; do not fall back to a viewport value or compute motion elapsed from
world/DB time. A client y, a longer wall-time gap, a drawn endpoint, or marker presence is never proof.
This is a read-only evidence contract; any damage or persistence authorization remains with the
separate existing Sol/state owner and must recheck its own transaction gates.

`node development/society/world63-lake-motion-clock-boundary.test.mjs`
replays archived source with synthetic DB/session/clock, does not cross the network, and spies on
the old reducer’s input only. No particular R139 player's swim or effect is claimed.
