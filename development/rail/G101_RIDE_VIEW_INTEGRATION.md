# G101: in-flight reload display preference (WIP, not connected)

This adapter does not save or restore any player coordinates, cabin seat, yaw,
window side, account data, or train state. It can only call the existing
camera's inside/outside toggle for the same active official ride.

## Release prerequisite

R132 source checkpoint `1b54df3a0ebcc25b6db93db4358449836e037fb1`,
`development/society/rail-life.mjs:129–131`: modern board records have
journey ID, generation and exact motion interval, but no native journey CID.
A current `me.cid` or current world scope alone is insufficient; both must also be bound in the new journey. Never synthesize the missing
journey CID from an account, old ride, or browser state. With this version
the adapter returns false and does not touch storage or the camera.
Wire the separately prepared native role/world binding at the authoritative
write point before wiring this adapter. See [binding handoff](../society/RAIL_NATIVE_ROLE_BINDING.md). Do not migrate or infer legacy records here.

## Proposed integration

- Give the adapter a same-tab `sessionStorage` instance and
  `liveContext()` that returns the exact active authenticated read-only GET
  snapshot, server-proven `visualReturnScope`, and ready official traffic
  motion (not calendar time). If the session, scope, clock or identity is
  unavailable or has changed, return null. Never substitute a command reply
  or a value from browser storage for current authoritative evidence.
- `site/city2d-transit.js:1237–1243` stays the only existing resume path:
  it already verifies and supplies the leg through `ride({resumed:true})`.
  Do not add a new boarding, retry, clock or settlement path.
- At `site/city2d-transit.js:748–785`, leave the initial exterior reset
  and existing HUD labels intact. Only pass actual player camera mode
  switches to `remember(leg, inside)`; not the initial frame, resize, or
  updates from the adapter. When controls are ready, call
  `apply(leg, {resumed,reloaded,setInside})` once. Derive `reloaded`
  from `performance.getEntriesByType('navigation')[0]?.type === 'reload'`,
  not from storage or a query string. `setInside` should be restricted to
  the exact active ride and delegate to `restore.view` then repaint. It
  must not save a new preference as a side effect of applying an old one.
  Closed, rotated-exterior, and unconfirmed journeys must continue through
  their existing paths; a reload yields the existing default when no
  verified preference is applicable.
- Session storage is not same-tab proof (duplicate pages can copy it);
  it is safe only as a cosmetic preference behind all the authoritative
  checks above. No application to navigation, room entry, or movement.
- No shared files changed in this WIP: hand off to the transit and
  authority owners before integration. R132 formal QA4 was ~2.09 km from
  the exterior station; no walk, station entry, verified ride or payment.

## Independent check

`node --test tools/g101-ride-view-preference.test.mjs` (route catalogue,
fake snapshots and in-memory storage; no launch, browser, or account).
The two catalogue directions are covered; exact current R132 authority
records are modeled by removing the nested CID and must remain rejected.
