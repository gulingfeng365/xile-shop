# Metro 2 → Silver Ginkgo Bus 1 browser acceptance (development only)

Run this only against a loopback Worker and a newly created isolated role. The
development branch's `r134MetroSilverTransferPilot` stays **false** in Git; the
local build adapter may flip only this exact declaration, once, before bundling.
Never aim the runner or its account/session at an official domain.

`tools/r134-metro2-silver-chromium-scenarios.mjs` exports a scenario function for
the existing CDP app driver used by PR #37. Use its existing `call`, `tap`,
`evalIn`, and `until` implementations (mobile 412×915 is sufficient). In a local
copy of the driver, after it creates the CDP connection, import the scenario and
call it with those four functions, `origin`, and the adapters below. This is not
a standalone binary because the existing browser driver, local bundled Worker,
synthetic clock and test role are prerequisites.

- `openFixture(case)`: load the unmodified game entry `/open-world` on the
  same loopback origin with a new isolated role at the case's exact exterior
  entrance. Establish its initial position through the existing authorized
  local fixture setup *before* Finder starts; never change the role's position,
  enable shortcuts, assign `autoTrip`, or set canvas attributes after that.
  Ensure the actual Silver bus geometry has been loaded and that no other
  validated direct bus replaces this scenario. Use the existing temporary local
  session; not an official test account. The receipt write path is allowed only
  in the isolated database, or read-only observation from an existing local
  genuine receipt fixture.
- `advance(case, {phase, point})`: adjust the local **motion** clock to the
  appropriate cycle, not the calendar. First phase is an actual `metro2Sample`
  open-door interval. The second phase passes that exact Metro service's
  arrival but keeps Silver 1 out of the origin stop. When a sandbox uses
  absolute elapsed time, add a compatible cycle offset and record which one
  was chosen. No absolute timestamps, public time, or service clocks are changed.
- `readReceipt(case, name)`: return the fixture's original server-issued
  `metro2Journey` (onboard) or `metro2History` (arrival) from the same local
  role. Inspect the genuine API/isolated storage. Do not make up a browser
  field for this. The runner checks the IDs and original endpoints.

The forward acceptance is **expected to stop early on acd8859**. Exact live
Finder identity is `bus:大学路`, but the real row is labelled and supplied as
`大学路站牌`. The closed-flag product branch only matches `大学路`. A full browser
test must expose the difference rather than select another shortcut, fake a
transfer, or change the visible label in the harness. The narrow next product
fix may accept the existing station-plate label only when the chosen point
also matches the actual University Road curb. After that, rerun the same
browser scenario and require the first usable bus-wait state at the known
Silver right curb with no visible/usable boarding button while the bus is away.
The reverse check is the same legitimate Metro in its other direction with
only the Metro filter, returning to the original City Hall exterior exit with
no bus HUD; it is not a fabricated reverse transfer.

## Overlay boundaries

- 81d7388 exact hunk still matches once with and without acd8859. It adjusts
  the walking connector's pocket policy, not the Metro-to-bus selection or
  receipt handoff. Shared dependency: if the user opens the backpack, the
  actual approach should resume according to that patch, not bypass a boarding
  gate.
- 0976c8e handles registered-car locator visibility and an active title. It has
  no shared statement with acd8859, but its old Finder/opening context predates
  the newer indoor-look-up and map-pick logic, so it cannot be applied wholesale
  to R134. Re-anchor its title check in `syncOfficialVehicleAction`, the current
  `locateVehicle` handler, and the current `openDestinationFinder` without
  replacing indoor or map-pick code. No overlay has been written by this check.

A Node syntax check is not Chromium acceptance. Report the first failing
selector, state and isolated build identifier; do not record any actual
boarding, checkout or site-publication result.
