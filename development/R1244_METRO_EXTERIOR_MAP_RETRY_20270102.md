# R1244 authorized metro exterior map retry (source candidate)

## Actual defect
The already-mounted modern reviewed metro/passage owner reaches its authentic
`outside` pose. The current session's `transition('landing')` sets its hold,
then awaits `world.ensure(...end.point)` **before the original ACK**. A current
map transport error (the actual reader sets `mapTransport:true` for offline
fetch/body failures and 30 second deadline, or returns HTTP status errors)
escapes to the generic permanent reconnect fault. This is not an uncertain
owner write: the ACK never ran. The current auto-advance would otherwise
call the original transition, but stops when this fault is set. An ordinary
temporary connection loss therefore prevents the next lawful exit after
connectivity returns.

The new source retains the exact original outside owner and immutable endpoint,
using the existing foreground advance and original verify/restore path after
signed map reads succeed. Failed known map transport errors schedule an
exponential 500 ms–8 s backoff for only that same owner object, saved actor
identity, sequence, point, line, station, exit, start and duration. No new
owner action happens before a valid signed map. After a successful read the
same witness and foreground callback are rechecked; only then does the
original ACK run. No additional receipt, fare, seat, journey or new
position source is created. Genuine map corruption, revision changes, 401/403
or changed owner remain fail-closed. The current post-ACK metro paired CAS
read-only recovery, fiscal and transfer semantics stay unchanged.

The corresponding rebuild-game render branch no longer leaves stale platform
controls on an exterior loading frame; it preserves the same original scene
and shows an accurate automatic map loading status, without a reconnect
button or claiming receipt completion.

## Exact composition
This source-only composer operates on verified public UTF-8 assets. It imports
the prior pinned ordinary-link candidate (#2355) and provides a combined
`withLink:true` option that combines both independent session changes and
converges their shared cache edges in one transformation from the actual
R1244 original. It does not sequentially relax a whole-module original hash.
The root must integrate the shared host/HTML edges with its other exact
source branches. Do not reapply to a changed official version or silently
use a different legacy duplicate path.

| asset | exact original SHA-256 | this metro candidate | combined with #2355 |
| --- | --- | --- | --- |
| city2d-rebuild-session.js | bd3e269049b283e5870a2c5be116ecf204f206037d3eb7571c81280eb81b3570 | 43a68960b1ce95f0cd256ebdd7bb7343c26c9dae78b64af0c90a94634429551a | f60586aac77d11054d4b0c5f4ba3155f037297dcc412953df913427db1691eda |
| city2d-rebuild-game.js | 07c0121fde8f7c678bcf2b5a7e4e04c82b50dc9ab8e0dc9d40363a3e634c1a55 | 650dbfa84957dd08d0a642c02fdbd6d9fe693d0a376ba99f82239949fe4186ec | 19dc6c4d7f260b4b1ba011c04084132f6ecff0686b7e18f9f0b90e8307515723 |
| city2d.js | a7a371ce762ce2be44243d7f904cf58786dcda70ed63fe89fae4fd2108477c4a | f069cb130a0a83fd9741ae855330bd07b904027268ca8ee8f213fa604e0a4840 | f6f8a7bc66cfc50eff8d039d5e318b3b17da50e15ffe32cdc2f5497d32f183b6 |
| open-world.html | ef305087cd81fe45158516669f07e5d2ec8fbd72b5efdc245a8d7f94f6917ff4 | 67b658c8efdc6663b9031a7a3685aa21411f929db206bc86ba38b6d9b0946008 | 8d5493faa0fc0c0b7db87108ec4592ad5096fd960ab1380c4064fe4baa93aacf |

All four originals and both sets of four candidate inverses were checked
from the actual official packed R1244 public asset bytes in a read-only
Cloudflare request. Node ESM syntax checks passed for composer, standalone
session and rebuild-game, and both combined session and rebuild-game.
No game was executed.

## Official acceptance remains required
Use an authorized regular test account and the actual released reviewed map:
1. Ordinary metro exit and pedestrian underpass exit, including valid
   original entrance/trip and map-coordinate continuity.
2. While the authentic exterior is ready, interrupt only the destination
   immutable map GET before original acknowledgement. Verify no ACK request
   or fare occurred for the failure and the original exit record was retained.
3. Restore connectivity; verify one original ACK and exact authoritative
   ground and journey/outside receipt. Confirm the old platform controls
   disappear; no manual reconnect, guessed point, duplicate fee or lost role.
4. Verify pending non-transient map digest/revision/foreign owner failure is
   not converted to a successful arrival or new ACK; moving the foreground
   identity while the read is pending must not trigger the old ACK.
5. Recheck normal alight/exit and the earlier #2355 original ordinary-link
   recovery if combined.

Record exact official version, browser/viewport, timestamp, actual steps and
first failed step. Static source precheck is not gameplay QA. All game runtime
acceptance must use the official website under AGENTS.md and PROJECT_RULES.md.

No deploy, production/data writes, credentials, alternative game runtime or
isolated game execution were performed by this candidate.
