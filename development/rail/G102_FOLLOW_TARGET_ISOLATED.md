# G102 exterior follow target after reload (opt-in isolated WIP)

On R136, native `resumeRail` restores the train but resets the external
`focusCar` index to zero. The existing “看车尾 / 看车头” and car-cycle controls
are the only writes to an optional tab-local display setting. Native resume
may use it only when a read-only authoritative packet verifies the same
active G102 ID, CID/generation, world, visual-return scope, direction and
clock interval, with no corresponding arrival receipt. At a dead clock,
after arrival or on mismatch the original default car is used. No seats,
location, control of the train, timing, gates, tickets or balances change.
The app call site does not opt in, and the feature is unusable outside
a loopback document. It is not a production behavior change.

```
CITY_NATIONAL=1 node --test tools/g102-follow-target-isolated.test.mjs
```

Native Node exercises the actual resume function excerpt, existing button
handler and consist renderer/pose helper with a DOM double and synthetic
same-ride packet/storage. Head → tail and reload → same tail works in both
directions and the train continues moving along the original route. This is
not a true browser reload, a saved seat, or deployment. A genuine native
production packet containing the original CID plus authoritative world
binding remains the prerequisite before any production opt-in.
