# Retained core walls: original physical envelope only
Baseline R1113 and signed map 306a19c7… . The retained original core tile at 7843080,8346960 is unchanged and not a measured replacement. Its four former/* landmarks remain lookup markers, not rights or new doors.

The collision footprint versus old rendered plan (world-unit rectangle relative to core; 24 units per metre):
- Home: [54,27,202,152] vs [56,41,200,129].
- Supermarket: [502,27,276,157] vs [502,39,276,136].
- School: [43,359,294,138] vs [43,359,294,132].
- Bank: [508,359,264,138] vs [508,359,264,132].

The old mismatch hid actual walls. Use the pre-existing collision envelope exclusively for the four original facade render instances in both camera modes; no change to physical blockers, old doorway search point, map version, map ownership, saves or traffic. Original artwork texture crop, lateral door/plaque coordinates, floors, story elevation, bus shelter and other surveyed buildings retained. Footprints are not per-home usable interior areas or property rights; no new floor data is represented.

Preflight: baseline source fails all three new tests. Candidate source 3/3, exact active packed asset 3/3, exact legacy packed asset 3/3, active with actual packed native/world/ground and geometry 3/3, existing affected facade/rotation/large measured geometry regressions 16/16. Rotated renderer produces actual physical wall polygons in four cardinal directions and original texture source coordinates. First-person walls drawn from clear real ground viewpoints. Exact original signed map sealed read fixture; no production records, login or deployment. Official acceptance and independent review remain pending.

To integrate, both packed paths must contain each literal once and match after-decoded hashes in the adjacent manifest. Keep all other module bytes and current entry/main version, under release queue, with compatible cache revision. Never paste the old entire main or entry across intervening releases.
