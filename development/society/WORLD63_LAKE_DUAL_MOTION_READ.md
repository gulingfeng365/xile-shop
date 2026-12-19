# 4f39 isolated lake motion read at 1.5× (no settlement)

This is a deliberately separate adapter on the archived 4f39 / c310 + 506 boundary.
It does not modify the dormant legacy settlement, any hazard/vitals reducer, any DB,
or any public endpoint. It is enabled only with the sandbox dual-phase flag and an
owner-controlled caller. The proposed movement service must still own a real committed
sequence; there is no fallback to visual presence or submitted elapsed time.

Read the established clock service once to pin the complete running dual-phase packet
(1.5 or 50; retain `worldMs`, `motionMs`, revision and rate). Join it to the private
session-bound UID/CID/generation and epoch/topology/world-version/processed-world values
from the authorized head. Make one private commit lookup; its proof must independently
match the full pinned binding and include the committed motion sequence with its
frame/blocker revisions. A later clock/life check is a fence only, never a source of
additional observed exposure or a replacement motion anchor. The unchanged existing
`readWorld63LakeSafetyFooting` detector reads the returned pinned motion interval and
real lake geometry. The result is only `observed`, region and completeDeep:
`maySettle:false` even on success. No renderer, position, asset, balances, or external calls
are enabled by this projection.

`CITY_NATIONAL=1 node --experimental-default-type=module development/society/world63-lake-dual-motion-read.test.mjs /path/to/b662-worktree/development/society/world63-lake-exposure-candidate.mjs`.
The detector resides in the separate existing Sol worktree so it cannot be silently
duplicated or loosened here. Tests use one genuine map's inner ellipse/verified clear rim
and synthetic authoritative clock/role/foot commits, never a production player.
Current R139 does not have that private continuous producer; formal injury remains blocked.
