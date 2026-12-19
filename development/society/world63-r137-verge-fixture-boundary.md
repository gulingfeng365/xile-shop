# R137 ordinary driving: road surface is not solid clearance

Git source baseline 3ed47fb (release origin R137). Run with `CITY_NATIONAL=1 node --test development/society/world63-r137-verge-fixture-boundary.test.mjs`.
This is an offline replay of the existing car-update and clearance functions, using authored map tiles and a synthetic eligible sedan title. No online session, real vehicle, data write or site acceptance.

- Tile 297, x=7891107: y 8348612→8348608 crosses paved→sidewalk in one 4-unit step; y 8348800→8348804 crosses sidewalk→green in one step. Existing surface-specific speed caps are untouched.
- 杏花商街 tile 241489994: x=7893627, y 8347172→8347168. A clear sidewalk material at the target does **not** mean no building. The original building-prop rectangle [34,12,300,153] touches the target hull, so the original advance stops safely at y=8347169 without crossing it.
- Real grade split tile 241281712: an unchanged longitudinal lower-plane pose is allowed; rotation into the upper road at the same coordinates is not.
- In a separate bounded neighborhood scan, no stock assisted-vs-raw difference produced a new false stop outside the already known 杏林大道 taper. The 3 frozen tests do not claim every city was checked or that the previously identified taper is fixed. Keep the independent 378db99 candidate on its own QA gate.
