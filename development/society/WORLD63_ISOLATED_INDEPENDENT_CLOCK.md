# Independent isolated simulation clock (walk-only candidate)

The actual live shared clock response serverMs led isolated Worker wall by
377ms. Those are different clock observations; treating the difference
as a failed physical deadline was correctly conservative but prevents
the first step. Do not change or accelerate the formal world clock.

This optional separate isolated time domain records a genuine public
world/motion/revision snapshot exactly once, then establishes its own
immutable anchor at the dedicated simulation D1 writer's SQL wall time.
It never extrapolates public motion from the public wall timestamp.
The anchor and source public revision are recorded in
isolated_clock_anchor, immutable after INSERT. The initial isolated
revision intentionally matches the verified current private cursor
(e.g. existing seq0 revision3); the domain is now independent and does
not claim ongoing parity with the formal simulation. A paused reference,
wrong life/epoch, reference behind any existing committed foot, or active
bus ride prevents activation. No clock reset or historical physical steps.

New dedicated SIMULATION D1 only:
world63-isolated-independent-clock.sql (anchor + current writer sample,
immutable anchor triggers). Keep formal D1 untouched. Entry:
world63-independent-clock-isolated-entry.mjs, same scoped signed owner class.
Explicit inner environment flags:
- WORLD63_ISOLATED_CLOCK_ROLLOUT=independent-d1-wall-v1
- WORLD63_ISOLATED_CLOCK_BOOTSTRAP=owner-approved-once-v1 for first anchor only;
  remove after verifying the anchor. Existing anchor is reused without this
  flag or public reference connectivity.
- WORLD63_EXCLUSIVE_FAST_WALK=latency-fenced-v1
Existing independently approved private simulation/registry bindings,
signed gateway secrets and identity remain required.

The isolated physical sample comes from a single actual D1 write/RETURNING
on the same database writer as the subsequent short-step commit, not a
read replica or a Worker Date.now estimate. The owner reads slow state,
then obtains the current sample, runs real mapped collision checks, and
the existing atomic step receipt checks that exact sample and immutable
anchor together with role/session/head/foot CAS. The SAME SQL writer wall
must be in [sample, sample+100ms]; no negative allowance or wider window.
Unknown sample, clock rollback, different anchor, or cross-region
sample-to-commit latency >100ms fails closed and no foot/physical receipt
changes. The committed foot and observed durable-time floors prevent
backward projection after restart. No synthetic catch-up movement.

Only the signed isolated GET motion readback (own true cursor using the
isolated clock) and existing-foot cardinal steps are supported in this
mode. Responses explicitly label
clockDomain=isolated-independent-d1-wall-v1; not the formal world's
time. Initial place, bus wait/board/alight/advance, lake and associated
alarms are explicitly not available under this independent clock. Old
mode remains unchanged when flag is absent. A live lease prevents
independent activation; no seat or lake settlement is migrated by this
change. The public scene continues to use its own original time.

Local tests: genuine isolated seed→existing actual place→public snapshot
with +377 / -377ms unrelated wall→dedicated writer-clock samples; real
short steps and restart; one public read only; durable anchor immutable;
late SQL140ms refusal, repeat sequence rejection, lake/bus refusal.
No production D1/DO configuration, migration, deployment, login issuance
or actual cloud acceptance performed here. If actual sample-write latency
still exceeds 100ms, keep that block and migrate the isolated simulation
hot path to one authoritative local DO transaction instead of widening
the physical window.
